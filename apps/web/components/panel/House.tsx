"use client";

import { degrees, lightsText, summarizeFloor } from "@casa/core";
import { useEntities } from "@casa/core/react";
import { isOutdoorIcon, type PanelFloor } from "./Rooms";

/**
 * Phones, Inicio: the house as a menu. One storey per floor (top one first), a window per room
 * that glows while its lights are on, and the garden to its right, with a lamp that does the same.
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
      <button key={f.id} type="button" className={outside ? "garden" : "storey"} onClick={() => onOpen(f.id)}>
        {outside && (
          <svg className="garden__scene" viewBox="0 0 84 80" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <path className="garden__trunk" d="M30 44v36" />
            <ellipse className="garden__tree" cx="30" cy="34" rx="18" ry="24" />
            <path className="garden__trunk" d="M62 46v34" />
            <circle className="garden__lamp" data-lit={lights > 0} cx="62" cy="42" r="7" />
          </svg>
        )}
        <span className={outside ? "garden__ground" : "storey__text"}>
          <span className="storey__name">{f.name}</span>
          <span className="storey__detail num">{detail}</span>
        </span>
        {!outside && (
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
        <div className="house__building">
          <div className="house__roof" aria-hidden="true" />
          <div className="house__body">{indoor.map((f) => storey(f, false))}</div>
        </div>
      )}
      {outdoor.length > 0 && <div className="house__garden">{outdoor.map((f) => storey(f, true))}</div>}
    </nav>
  );
}
