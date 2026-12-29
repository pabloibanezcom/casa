import { HOUSE_MODE_ENTITY } from "../modes";
import {
  DAY, HOUR, houseNow, parseWall, startOfWallDay,
  VACATION_ACTIVE_ENTITY, VACATION_LEAD_ENTITY, VACATION_RETURN_ENTITY, wallToHa,
} from "../vacation";
import { useCallService, useEntity } from "./hooks";

const DEFAULT_LEAD = 16;

/** Vacation state from HA and how to change it. `available` is false until HA has the helpers. */
export function useVacation() {
  const flag = useEntity(VACATION_ACTIVE_ENTITY);
  const ret = useEntity(VACATION_RETURN_ENTITY);
  const leadEntity = useEntity(VACATION_LEAD_ENTITY);
  const callService = useCallService();

  const lead = Number.isFinite(Number(leadEntity?.state)) && leadEntity ? Number(leadEntity.state) : DEFAULT_LEAD;
  const maxLead = Number(leadEntity?.attributes.max ?? 48);
  const now = houseNow(ret);
  const stored = parseWall(ret?.state);

  return {
    available: !!flag && !!ret && !!leadEntity,
    active: flag?.state === "on",
    /** House clock now, return and climate-back-to-normal moments, as wall values. */
    now,
    returnAt: stored,
    normalAt: stored === null ? null : stored - lead * HOUR,
    lead,
    maxLead,
    /** What the picker starts with: the stored date if it is still ahead, else a week from now at noon. */
    suggested: stored !== null && stored > now ? stored : startOfWallDay(now) + 7 * DAY + 12 * HOUR,
    /** Save the return; with `option`, also switch the house to that mode. The date goes first so HA never starts a vacation without it. */
    async save(returnAt: number, leadHours: number, option?: string) {
      if (leadHours !== lead) await callService("input_number", "set_value", { value: leadHours }, { entity_id: VACATION_LEAD_ENTITY });
      await callService("input_datetime", "set_datetime", { datetime: wallToHa(returnAt) }, { entity_id: VACATION_RETURN_ENTITY });
      if (option) await callService("input_select", "select_option", { option }, { entity_id: HOUSE_MODE_ENTITY });
    },
  };
}
