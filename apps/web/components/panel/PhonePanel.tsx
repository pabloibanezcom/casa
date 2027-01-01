"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { isHeating } from "@casa/core";
import { useEntities } from "@casa/core/react";
import { AgendaNext } from "./Agenda";
import { Cameras, useCameras } from "./Cameras";
import { Climate, useClimateSystem } from "./Climate";
import { Clock } from "./Clock";
import { House } from "./House";
import { HouseMode, ModeButton } from "./HouseMode";
import { CameraIcon, FloorIcon, HomeIcon, MusicIcon, ThermostatIcon } from "./icons";
import { Music, useActivePlayers, useMusicAssistant } from "./Music";
import { FloorRooms, TAB_KEY, useFloors } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { WeatherLine } from "./WeatherCard";

type Section = "home" | "rooms" | "climate" | "music" | "cameras";

const RoomsIcon = ({ size }: { size?: number }) => <FloorIcon storey={0} size={size} />;

/** The phone layout (below 600px): one section at a time, switched from a bar at the bottom. */
export function PhonePanel({ error }: { error: string | null }) {
  const entities = useEntities();
  const floors = useFloors();
  const climate = useClimateSystem();
  const hasMusic = !!useMusicAssistant();
  const hasCameras = useCameras().length > 0;
  const playing = useActivePlayers().some((p) => p.state === "playing");
  const heating = climate?.zones.some((z) => isHeating(z, entities)) ?? false;

  // Always opens on Inicio; the floor is remembered, like on the wall panel.
  const [selected, setSelected] = useState<Section>("home");
  const [floorId, setFloorId] = useState<string | null>(() => {
    try { return localStorage.getItem(TAB_KEY); } catch { return null; }
  });
  const floor = floors.find((f) => f.id === floorId) ?? floors[0];

  const sections: { id: Section; label: string; icon: ComponentType<{ size?: number }>; live?: "heat" | "play" }[] = [
    { id: "home", label: "Inicio", icon: HomeIcon },
    ...(floor ? [{ id: "rooms" as const, label: "Estancias", icon: RoomsIcon }] : []),
    ...(climate?.zones.length ? [{ id: "climate" as const, label: "Clima", icon: ThermostatIcon, live: heating ? ("heat" as const) : undefined }] : []),
    ...(hasMusic ? [{ id: "music" as const, label: "Música", icon: MusicIcon, live: playing ? ("play" as const) : undefined }] : []),
    ...(hasCameras ? [{ id: "cameras" as const, label: "Cámaras", icon: CameraIcon }] : []),
  ];
  const current = sections.find((s) => s.id === selected) ?? sections[0]!;

  const go = (section: Section) => {
    setSelected(section);
    window.scrollTo(0, 0);
  };
  const openFloor = (id: string) => {
    setFloorId(id);
    try { localStorage.setItem(TAB_KEY, id); } catch {}
    go("rooms");
  };

  return (
    <>
      <main className="phone">
        {error && <p className="warn" style={{ margin: 0 }}>{error}</p>}
        {current.id === "home" ? (
          <div key="home" className="phone__home">
            <Clock />
            <WeatherLine />
            <AgendaNext />
            <House floors={floors} onOpen={openFloor} />
            <HouseMode />
            <StatusStrip />
          </div>
        ) : (
          <>
            <header className="phone__head">
              <h1 className="phone__title">{current.label}</h1>
              <ModeButton />
            </header>
            {current.id === "rooms" && floor && (
              <>
                {floors.length > 1 && <FloorTabs floors={floors} selected={floor.id} onSelect={openFloor} />}
                <FloorRooms key={floor.id} floor={floor} />
              </>
            )}
            {current.id === "climate" && <Climate />}
            {current.id === "music" && <Music />}
            {current.id === "cameras" && <Cameras />}
          </>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Secciones">
        {sections.map(({ id, label, icon: Icon, live }) => {
          const active = id === current.id;
          return (
            <button key={id} type="button" className="bottom-nav__item" aria-current={active ? "page" : undefined} onClick={() => go(id)}>
              <span className="bottom-nav__icon">
                <Icon size={22} />
                {live && !active && <span className={`bottom-nav__dot bottom-nav__dot--${live}`} />}
              </span>
              <span>{label}</span>
              {live && <span className="sr-only">{live === "heat" ? ", calentando" : ", sonando"}</span>}
            </button>
          );
        })}
      </nav>
    </>
  );
}

/** The floors as one segmented control, pinned while the rooms scroll. */
function FloorTabs({ floors, selected, onSelect }: { floors: { id: string; name: string }[]; selected: string; onSelect: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Only matters with many or long floor names: keep the selected one in view.
  useEffect(() => {
    const list = ref.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [selected]);
  return (
    <div className="tabs-wrap">
      <div role="tablist" aria-label="Plantas" className="tabs" ref={ref}>
        {floors.map((f) => (
          <button key={f.id} role="tab" type="button" className="tab" aria-selected={f.id === selected} onClick={() => onSelect(f.id)}>{f.name}</button>
        ))}
      </div>
    </div>
  );
}
