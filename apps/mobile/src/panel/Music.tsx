import { useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import {
  findMusicAssistant, getLibrary, mediaControl, playOn, searchMusic, setVolume,
  type HassEntity, type MediaItem, type SearchResults,
} from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { MusicIcon, NextIcon, PauseIcon, PlayIcon, RadioIcon, SearchIcon, SpeakerIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";
import { Eyebrow } from "./ui";

type Source = "radio" | "spotify";
const SPEAKERS_KEY = "casa.music.speakers";
const SOURCE_KEY = "casa.music.source";
const RADIO_SUGGESTIONS = ["Cadena SER", "Los 40", "COPE", "Radio Nacional", "Cadena 100", "Europa FM", "Kiss FM", "Rock FM"];

export function useMusicAssistant() {
  const { session } = useHA();
  return useMemo(() => (session ? findMusicAssistant(session.registries) : null), [session]);
}

function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    AsyncStorage.getItem(key).then((raw) => raw && setValue(JSON.parse(raw) as T)).catch(() => {});
  }, [key]);
  const set = (v: T) => { setValue(v); void AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {}); };
  return [value, set] as const;
}

const name = (p: HassEntity) => String(p.attributes.friendly_name ?? p.entity_id).replace(/^\[LG\]\s*/, "LG ");
function speakerState(p: HassEntity) {
  if (p.state === "unavailable") return "No disponible";
  if (p.state === "playing") return String(p.attributes.media_title ?? "Reproduciendo");
  if (p.state === "paused") return "En pausa";
  return "Libre";
}

/** `.music`: pick the speakers, then a radio station or a Spotify playlist. */
export function Music() {
  const { c } = useTheme();
  const { session } = useHA();
  const entities = useEntities();
  const ma = useMusicAssistant();
  const [source, setSource] = useStored<Source>(SOURCE_KEY, "radio");
  const [selected, setSelected] = useStored<string[]>(SPEAKERS_KEY, []);
  const [error, setError] = useState<string | null>(null);

  const players = useMemo(
    () => (ma?.players ?? []).map((id) => entities[id]).filter((e): e is HassEntity => !!e)
      .sort((a, b) => Number(a.state === "unavailable") - Number(b.state === "unavailable") || name(a).localeCompare(name(b), "es")),
    [ma, entities],
  );
  const available = players.filter((p) => p.state !== "unavailable").map((p) => p.entity_id);
  const chosen = selected.filter((id) => available.includes(id));
  const speakers = chosen.length ? chosen : available.slice(0, 1);
  const toggleSpeaker = (id: string) => setSelected(speakers.includes(id) ? speakers.filter((x) => x !== id) : [...speakers, id]);

  const play = async (item: MediaItem) => {
    if (!session || !speakers.length) return;
    setError(null);
    try {
      await playOn(session.connection, entities, speakers, item);
    } catch (e) {
      setError(`No se pudo reproducir: ${(e as { message?: string }).message ?? "error"}`);
    }
  };

  if (!ma) return <Text style={[font("400"), { color: c.muted, paddingVertical: 8, paddingHorizontal: 4 }]}>Music Assistant no está disponible en Home Assistant.</Text>;

  return (
    <View style={{ gap: 12 }}>
      <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, paddingVertical: 14, paddingHorizontal: 16, gap: 10 }} accessibilityLabel="Altavoces">
        <Eyebrow>Altavoces</Eyebrow>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {players.map((p) => {
            const on = speakers.includes(p.entity_id);
            const unavailable = p.state === "unavailable";
            const ink = on ? c.accentInk : c.muted;
            return (
              <Pressable key={p.entity_id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: unavailable }} disabled={unavailable}
                onPress={() => toggleSpeaker(p.entity_id)}
                style={{ width: "48%", flexGrow: 1, minHeight: 56, paddingVertical: 8, paddingHorizontal: 12, gap: 10, flexDirection: "row", alignItems: "center", borderRadius: RADIUS, borderWidth: 1, borderColor: on ? "transparent" : c.line, backgroundColor: on ? c.accent : c.inset, opacity: unavailable ? 0.45 : 1 }}>
                <View style={{ opacity: on ? 0.8 : 1 }}><SpeakerIcon color={ink} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={[font("600"), { fontSize: 14, color: on ? c.accentInk : c.text2 }]}>{name(p)}</Text>
                  <Text numberOfLines={1} style={[font("400"), { fontSize: 12, color: ink, opacity: on ? 0.8 : 1 }]}>{speakerState(p)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        {speakers.length > 1 && <Text style={[font("400"), { fontSize: 13, color: c.muted }]}>Sonará en {speakers.length} altavoces a la vez, sincronizados.</Text>}
      </View>

      <Browser source={source} onSource={setSource} onPlay={(i) => void play(i)} />
      {error && <Text accessibilityRole="alert" style={[font("400"), { color: c.warn }]}>{error}</Text>}
    </View>
  );
}

/** Speakers in use (playing or paused), group leaders only. Same rule as the web. */
export function useActivePlayers(): HassEntity[] {
  const entities = useEntities();
  const ma = useMusicAssistant();
  return useMemo(() => {
    const list = (ma?.players ?? []).map((id) => entities[id]).filter((e): e is HassEntity => !!e);
    const leaders = list.filter((p) => {
      const members = (p.attributes.group_members as string[] | undefined) ?? [];
      return members.length === 0 || members[0] === p.entity_id;
    });
    const playing = leaders.filter((p) => p.state === "playing");
    return playing.length ? playing : leaders.filter((p) => p.state === "paused");
  }, [ma, entities]);
}

/** `.mini-player` in the status strip: art, title, volume (own row on phones), play/pause and next. */
export function MusicStatusCard({ players }: { players: HassEntity[] }) {
  const { c } = useTheme();
  const player = players.find((p) => p.attributes.media_title) ?? players[0]!;
  const { session } = useHA();
  const entities = useEntities();
  const conn = session!.connection;
  const hassUrl = session!.auth.data.hassUrl;
  const pic = player.attributes.entity_picture as string | undefined;
  const art = pic ? (pic.startsWith("http") ? pic : `${hassUrl}${pic}`) : null;
  const volume = typeof player.attributes.volume_level === "number" ? player.attributes.volume_level : null;
  const [localVolume, setLocalVolume] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setLocalVolume(null), [volume]);

  const ids = [...new Set(players.flatMap((p) => [p.entity_id, ...((p.attributes.group_members as string[] | undefined) ?? [])]))];
  const where = ids.map((id) => entities[id]).filter((e): e is HassEntity => !!e).map(name).join(" + ");
  const isPlaying = players.some((p) => p.state === "playing");
  const togglePlay = () => void Promise.all(players.map((p) => conn.sendMessagePromise({
    type: "call_service", domain: "media_player", service: isPlaying ? "media_pause" : "media_play", service_data: {}, target: { entity_id: p.entity_id },
  }))).catch(() => {});
  const next = () => void Promise.all(players.map((p) => mediaControl(conn, p.entity_id, "media_next_track"))).catch(() => {});
  const onVolume = (v: number) => {
    setLocalVolume(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void Promise.all(players.map((p) => setVolume(conn, p.entity_id, v))).catch(() => {}), 250);
  };

  const btn = (primary: boolean) => ({ width: 36, height: 36, borderRadius: RADIUS, alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: primary ? c.accent : c.surface });
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, paddingVertical: 8, paddingHorizontal: 14, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: RADIUS - 4, overflow: "hidden", backgroundColor: c.inset, alignItems: "center", justifyContent: "center" }}>
          {art ? <Image source={{ uri: art }} style={{ width: 40, height: 40 }} /> : <MusicIcon size={18} color={c.muted} />}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={1} style={[font("600"), { fontSize: 14, color: c.text }]}>{String(player.attributes.media_title ?? "Música")}</Text>
          <Text numberOfLines={1} style={[font("400"), { fontSize: 13, color: c.muted }]}>{[player.attributes.media_artist, where].filter(Boolean).join(" · ")}</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? "Pausar" : "Reproducir"} onPress={togglePlay} style={btn(true)}>
            {isPlaying ? <PauseIcon color={c.accentInk} /> : <PlayIcon color={c.accentInk} />}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" onPress={next} style={btn(false)}>
            <NextIcon color={c.text} />
          </Pressable>
        </View>
      </View>
      {volume !== null && (
        <Slider style={{ width: "100%", height: 28 }} minimumValue={0} maximumValue={1} step={0.02} value={localVolume ?? volume}
          minimumTrackTintColor={c.accent} maximumTrackTintColor={c.line} thumbTintColor="#ffffff" onValueChange={onVolume}
          accessibilityLabel={`Volumen de ${name(player)}`} />
      )}
    </View>
  );
}

function Browser({ source, onSource, onPlay }: { source: Source; onSource: (s: Source) => void; onPlay: (i: MediaItem) => void }) {
  const { c } = useTheme();
  const { session } = useHA();
  const ma = useMusicAssistant();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<{ title: string; items: MediaItem[] }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => setQuery(""), [source]);
  useEffect(() => {
    if (!session || !ma) return;
    let active = true;
    const conn = session.connection;
    const run = async () => {
      setLoading(true);
      try {
        const q = query.trim();
        if (source === "radio") {
          if (q) {
            const r = await searchMusic(conn, ma, q, "radio", 24);
            if (active) setItems([{ title: "Emisoras", items: r.radio }]);
          } else {
            const lib = await getLibrary(conn, ma, "radio", { limit: 24, orderBy: "last_played" });
            if (active) setItems(lib.length ? [{ title: "Tus emisoras", items: lib }] : []);
          }
        } else if (q) {
          const r: SearchResults = await searchMusic(conn, ma, q, undefined, 8);
          if (active) setItems([
            { title: "Playlists", items: r.playlists }, { title: "Artistas", items: r.artists },
            { title: "Álbumes", items: r.albums }, { title: "Canciones", items: r.tracks },
          ].filter((s) => s.items.length));
        } else {
          const lib = await getLibrary(conn, ma, "playlist", { limit: 30, orderBy: "name" });
          if (active) setItems([{ title: "Tus playlists", items: lib }]);
        }
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    const id = setTimeout(run, query ? 350 : 0);
    return () => { active = false; clearTimeout(id); };
  }, [session, ma, source, query]);

  const seg = (s: Source, label: string, Icon: typeof RadioIcon) => {
    const on = source === s;
    const col = on ? c.accentInk : c.text2;
    return (
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onSource(s)}
        style={{ minHeight: 36, paddingHorizontal: 12, gap: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: RADIUS - 4, backgroundColor: on ? c.accent : "transparent" }}>
        <Icon color={col} />
        <Text style={[font(on ? "600" : "400"), { fontSize: 14, color: col }]}>{label}</Text>
      </Pressable>
    );
  };
  const muted = [font("400"), { color: c.muted }];

  return (
    <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, paddingVertical: 14, paddingHorizontal: 16, gap: 12 }} accessibilityLabel="Elegir música">
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignSelf: "flex-start", padding: 4, gap: 4, borderRadius: RADIUS, backgroundColor: c.inset, borderWidth: 1, borderColor: c.line }}>
          {seg("radio", "Radio", RadioIcon)}
          {seg("spotify", "Spotify", MusicIcon)}
        </View>
        <View style={{ minHeight: 44, paddingHorizontal: 12, gap: 8, flexDirection: "row", alignItems: "center", borderRadius: RADIUS, borderWidth: 1, borderColor: focused ? c.accent : c.line, backgroundColor: c.inset }}>
          <SearchIcon color={c.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder={source === "radio" ? "Buscar emisora" : "Buscar canción, artista, álbum o playlist"}
            placeholderTextColor={c.muted} accessibilityLabel="Buscar" returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={[font("400"), { flex: 1, fontSize: 16, color: c.text, paddingVertical: 10 }]} />
        </View>
      </View>

      {source === "radio" && !query && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {RADIO_SUGGESTIONS.map((s) => (
            <Pressable key={s} accessibilityRole="button" onPress={() => setQuery(s)}
              style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center" }}>
              <Text style={[font("400"), { fontSize: 14, color: c.text2 }]}>{s}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {loading && !items && <Text style={muted}>Cargando…</Text>}
      {items && items.length === 0 && !loading && (
        <Text style={muted}>{query ? "Sin resultados." : source === "radio" ? "Busca una emisora o elige una de arriba." : "No hay playlists."}</Text>
      )}
      <View style={{ gap: 14, opacity: loading ? 0.5 : 1 }}>
        {items?.map((group) => (
          <View key={group.title} style={{ gap: 8 }}>
            <Eyebrow>{group.title}</Eyebrow>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {group.items.map((item) => (
                <Pressable key={item.uri} accessibilityRole="button" accessibilityLabel={`Reproducir ${item.name}`} onPress={() => onPlay(item)}
                  style={{ width: "31%", flexGrow: 0, gap: 6 }}>
                  <View style={{ aspectRatio: 1, borderRadius: RADIUS, overflow: "hidden", backgroundColor: item.media_type === "radio" && item.image ? "#fff" : c.inset, alignItems: "center", justifyContent: "center" }}>
                    {item.image
                      ? <Image source={{ uri: item.image }} style={item.media_type === "radio" ? { width: "72%", height: "72%" } : { width: "100%", height: "100%" }} resizeMode={item.media_type === "radio" ? "contain" : "cover"} />
                      : item.media_type === "radio" ? <RadioIcon size={26} color={c.muted} /> : <MusicIcon size={26} color={c.muted} />}
                  </View>
                  <Text numberOfLines={2} style={[font("600"), { fontSize: 13, color: c.text }]}>{item.name}</Text>
                  {item.artists?.length ? <Text numberOfLines={1} style={[font("400"), { fontSize: 12, color: c.muted }]}>{item.artists.map((a) => a.name).join(", ")}</Text> : null}
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
