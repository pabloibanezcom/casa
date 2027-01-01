# casa — notes for Claude Code

Home control app on top of Home Assistant (HA). See `README.md` for architecture and setup; this file is the working agreement.

## Hard rules

- **This repo is public. No house data**: no HA URL, entity IDs, IPs, room names, device census or credentials in code, docs or commits. Instance-specific config goes in env vars or Mongo. Private context lives outside the repo (the owner's Claude project docs).
- **Prefer changing Home Assistant over hardcoding in the app.** Names, icons, areas, floors, helpers and automations belong in HA; the app derives everything from the registries. If something needs a tweak, first ask whether an HA entity/area/icon change does it.
- **Never type passwords, API keys or tokens into any field.** The owner enters secrets himself.
- **Commits**: author `Pablo Ibanez <me@pabloibanez.com>`. No `Co-Authored-By` or `Claude-Session` trailers, no "Generated with" lines in PRs.
- Jira (if used): the owner moves ticket statuses himself.
- Replies: friendly and brief.

## Workflow

- One request at a time: branch off `main`, push the branch to `preview` (`git push -f origin <branch>:preview`). The preview site follows the `preview` branch (about 1 min to build; hard refresh). The owner checks it and says "merge it".
- Merge via the REST API (GraphQL is blocked): create the PR with `gh api repos/<owner>/casa/pulls`, then `gh api -X PUT repos/<owner>/casa/pulls/<n>/merge -f merge_method=squash`.
- **Web and iOS app stay identical**: the iOS app must look exactly like the PWA on a phone. Every UI change goes into both `apps/web` and `apps/mobile` unless it is specific to one (e.g. Face ID, the wall panel's wide layout).
- Conventional commit messages (`feat(web): …`, `fix(web): …`).
- Dependencies may not be installed locally; `pnpm install` before `typecheck`/`lint`.

## Code map

- `packages/core`: HA connection, registries, entity store, hooks. No DOM APIs (reusable by a future Expo app). House modes live in `src/modes.ts` (mode helper entity), climate discovery in `src/climate.ts`, vacation dates in `src/vacation.ts` (house wall-clock time, not the phone's; HA automations do the work, the app only edits the return date).
- `apps/web/components/panel/`: the wall panel UI (`Rooms`, `Climate`, `Music`, `Cameras`, `StatusStrip`, `LockSheet`, `LightDialog`, `HouseMode`, …). Below 600px `PhonePanel` replaces that layout: sections in a bottom bar, `House` as the menu on Inicio, modes behind `ModeButton`. Icons are custom SVGs in `icons.tsx`; `Rooms.tsx` maps an entity's HA `icon` attribute (e.g. `mdi:car`) to a glyph, so changing an icon in HA changes it in the app.
- `apps/mobile`: Expo (React Native) iOS app over the same core. It mirrors the web panel's phone layout component by component in `src/panel/` (same names as `apps/web/components/panel/`); palettes, `RADIUS`, fonts (Figtree/Sora) and `mix`/`alpha` (CSS `color-mix`) live in `src/theme.ts`. `src/icons.tsx` is GENERATED from the web icons: edit `apps/web/components/panel/icons.tsx`, then run `pnpm --filter @casa/mobile sync:icons`. Shared logic goes in core: rooms (`src/rooms.ts`), lock/alarm (`src/security.ts`), formatting (`src/format.ts`), native login (`src/native-auth.ts`). The alarm PIN can be saved behind Face ID (`src/alarmPin.ts`, iOS only). Expo changes every SDK: check the docs for the installed version before using an API, and add native packages at the version in `expo/bundledNativeModules.json`. `metro.config.js` forces a single React (core has its own dev copy).
- `apps/web/app/globals.css`: all styles. `manifest.ts` + `layout.tsx` make it an installable PWA (no service worker by design); `VERCEL_ENV=preview` swaps to the preview icons and name.

## Conventions

- Target the wall tablet at a 1280×800 viewport (Fully Kiosk, low-end SoC): no blur, no heavy animations. Mobile web and PWA must keep working (safe-area padding, `viewportFit: cover`).
- Rooms and controls are ordered and laid out by build-time env vars, not code: `NEXT_PUBLIC_ROOM_ORDER`, `NEXT_PUBLIC_ROOM_COLUMNS` (`,` rooms, `|` columns, `;` floors; accents ignored), `NEXT_PUBLIC_CONTROL_ORDER`. They are documented in `apps/web/.env.example`. Changing them needs a redeploy.
- Dimmable lights: tap toggles, drag sets level, long-press (500 ms) opens the brightness popup.
- State is read live from HA over WebSocket with the user's own HA OAuth session; there is no long-lived token in the app.

## Working with Home Assistant

- Registry and automation edits are done from the HA frontend page in a browser, through `hass.callWS(...)` / `hass.callApi(...)` (e.g. `config/entity_registry/update`, `config/automation/config/<id>`, `config_entries/*`). A local HA MCP server or a long-lived token kept in a local, untracked `.env` also works for the agent; never commit it.
- Tuya and Sonoff entities occasionally go unavailable after a power cut; reloading the integration or re-pairing the device usually fixes it, and a re-paired device comes back as a new device (restore its name, icon and area).
- Before deleting an entity, check no automation, script or scene references it.
