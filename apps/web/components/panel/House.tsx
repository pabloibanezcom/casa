"use client";

import { degrees, lightsText, summarizeFloor } from "@casa/core";
import { useEntities } from "@casa/core/react";
import { BulbIcon } from "./icons";
import { isOutdoorIcon, type PanelFloor } from "./Rooms";

/**
 * Phones, Inicio: the house as a menu. One storey per floor (top one first), a window per room
 * that glows while its lights are on, and the outdoor areas as a strip at the bottom.
 */
export function House({ floors, onOpen }: { floors: PanelFloor[]; onOpen: (floorId: string) => void }) {
  const entities = useEntities();
  if (!floors.length) return null;
  const indoor = floors.filter((f) => !isOutdoorIcon(f.icon)).reverse();
  const outdoor = floors.filter((f) => isOutdoorIcon(f.icon));

  const storey = (f: PanelFloor, outside: boolean) => {
    const { lights, rooms, temperature } = summarizeFloor(f, entities);
    const detail = [temperature !== null && degrees(temperature, 1), lightsText(lights)].filter(Boolean).join(" · ");
    return (
      <button key={f.id} type="button" className={`storey ${outside ? "storey--outdoor" : ""}`} onClick={() => onOpen(f.id)}>
        <span className="storey__text">
          <span className="storey__name">{f.name}</span>
          <span className="storey__detail num">{detail}</span>
        </span>
        {outside ? (
          <span className="storey__bulb" data-lit={lights > 0}><BulbIcon size={24} /></span>
        ) : (
          <span className="storey__windows" aria-hidden="true">
            {rooms.slice(0, 6).map((r) => <span key={r.id} className="storey__window" data-lit={r.lit} />)}
          </span>
        )}
      </button>
    );
  };

  return (
    <nav className="house" aria-label="Plantas">
      {indoor.length > 0 && (
        <>
          <svg className="house__roof" viewBox="0 0 358 48" preserveAspectRatio="none" aria-hidden="true">
            <path d="M262 4h24v34h-24z" />
            <path d="M179 3 350 44H8z" strokeWidth="6" strokeLinejoin="round" />
          </svg>
          <div className="house__body">{indoor.map((f) => storey(f, false))}</div>
        </>
      )}
      {outdoor.map((f) => storey(f, true))}
    </nav>
  );
}
