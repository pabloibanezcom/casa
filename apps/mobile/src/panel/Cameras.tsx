import { useEffect, useMemo, useState } from "react";
import { AppState, Image, Modal, Pressable, Text, View, useWindowDimensions } from "react-native";
import { WebView } from "react-native-webview";
import { cameraName, cameraSnapshotUrl, cameraStreamUrl, domainOf, isSd, type HassEntity } from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { CameraIcon, CloseIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";
import { RoundButton } from "./ui";

const SNAPSHOT_EVERY = 8_000;

export function useCameras(): HassEntity[] {
  const entities = useEntities();
  return useMemo(
    () => Object.values(entities)
      .filter((e) => domainOf(e.entity_id) === "camera" && !isSd(e))
      .sort((a, b) => cameraName(a).localeCompare(cameraName(b), "es")),
    [entities],
  );
}

const useHassUrl = () => useHA().session?.auth.data.hassUrl ?? "";

/** Refresh while the app is in the foreground only. */
function useTick(ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => { if (AppState.currentState === "active") setTick((t) => t + 1); }, ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
}

/** `.cameras`: snapshot tiles (one column on phones); tapping opens the live view. */
export function Cameras() {
  const cameras = useCameras();
  const [openId, setOpenId] = useState<string | null>(null);
  const tick = useTick(SNAPSHOT_EVERY);
  const opened = cameras.find((c) => c.entity_id === openId);
  return (
    <View style={{ gap: 10 }} accessibilityLabel="Cámaras">
      {cameras.map((c) => <CameraTile key={c.entity_id} camera={c} tick={tick} onOpen={() => setOpenId(c.entity_id)} />)}
      {opened && <CameraDialog camera={opened} onClose={() => setOpenId(null)} />}
    </View>
  );
}

function CameraTile({ camera, tick, onOpen }: { camera: HassEntity; tick: number; onOpen: () => void }) {
  const { c } = useTheme();
  const hassUrl = useHassUrl();
  const [failed, setFailed] = useState(false);
  const offline = camera.state === "unavailable";
  const src = cameraSnapshotUrl(camera, hassUrl, tick);
  useEffect(() => setFailed(false), [tick]);
  const showImage = src && !failed;

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${cameraName(camera)}: ver en directo`} disabled={offline} onPress={onOpen}
      style={{ borderRadius: RADIUS, overflow: "hidden", backgroundColor: c.inset, aspectRatio: 16 / 9 }}>
      {showImage ? (
        <Image source={{ uri: src }} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} resizeMode="cover" onError={() => setFailed(true)} fadeDuration={0} />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6 }}>
          <CameraIcon size={28} color={c.muted} />
          <Text style={[font("400"), { fontSize: 13, color: c.muted }]}>{offline ? "Sin conexión" : "Sin imagen"}</Text>
        </View>
      )}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: showImage ? "rgba(0,0,0,0.55)" : "transparent" }}>
        <Text style={[font("600"), { fontSize: 14, color: showImage ? "#fff" : c.text }]}>{cameraName(camera)}</Text>
        {camera.state === "recording" && (
          <Text style={[font("400"), { fontSize: 11, letterSpacing: 0.66, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 4, overflow: "hidden", backgroundColor: c.warn, color: "#fff" }]}>REC</Text>
        )}
      </View>
    </Pressable>
  );
}

/** Live view: the MJPEG stream (shown in a web view, which plays MJPEG) only exists while the dialog is open. */
export function CameraDialog({ camera, onClose }: { camera: HassEntity; onClose: () => void }) {
  const { c } = useTheme();
  const hassUrl = useHassUrl();
  const { width, height } = useWindowDimensions();
  const [failed, setFailed] = useState(false);
  // Fixed when the dialog opens: HA rotates the token, but a running stream keeps going.
  const [streamSrc] = useState(() => cameraStreamUrl(camera, hassUrl));
  const viewW = Math.min(width * 0.94, 960) - 28;
  const viewH = Math.min((viewW * 9) / 16, height - 140);
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}img{width:100%;height:100%;object-fit:contain;display:block}</style></head><body><img src="${streamSrc.replace(/"/g, "&quot;")}" onerror="window.ReactNativeWebView.postMessage('error')"></body></html>`;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }} onPress={onClose} accessibilityLabel="Cerrar">
        <Pressable onPress={() => {}} accessible={false}
          style={{ width: Math.min(width * 0.94, 960), backgroundColor: c.surface, borderRadius: RADIUS, padding: 14, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={[font("600"), { fontSize: 18, color: c.text }]}>{cameraName(camera)}</Text>
            <RoundButton label="Cerrar" onPress={onClose}><CloseIcon color={c.text} /></RoundButton>
          </View>
          {failed ? (
            <Text style={[font("400"), { paddingVertical: 32, textAlign: "center", color: c.muted }]}>No se pudo abrir la imagen en directo.</Text>
          ) : (
            <View style={{ height: viewH, borderRadius: RADIUS - 2, overflow: "hidden", backgroundColor: "#000" }}>
              <WebView source={{ html, baseUrl: hassUrl }} originWhitelist={["*"]} scrollEnabled={false} style={{ backgroundColor: "#000" }}
                onMessage={(e) => e.nativeEvent.data === "error" && setFailed(true)} accessibilityLabel={`Imagen en directo de ${cameraName(camera)}`} />
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
