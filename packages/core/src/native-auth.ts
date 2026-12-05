import { Auth, createConnection, ERR_INVALID_AUTH, type AuthData, type Connection } from "home-assistant-js-websocket";
import type { TokenStore } from "./connection";

/**
 * HA OAuth for native apps (Expo), where `getAuth` can't redirect the page.
 *
 * The app opens HA's login in the system browser and hands back the
 * authorization code; this module redeems it and keeps the tokens in the
 * app's TokenStore (SecureStore on iOS). HA requires `clientId` to be a URL:
 * the web app's origin, whose page declares the app's redirect URI with
 * `<link rel="redirect_uri">`.
 */
export interface NativeConnectOptions {
  hassUrl: string;
  clientId: string;
  redirectUri: string;
  tokenStore: TokenStore;
  /** Opens `authorizeUrl` and resolves with the `code` HA sends back to `redirectUri`. */
  login(authorizeUrl: string): Promise<string>;
}

export function authorizeUrl({ hassUrl, clientId, redirectUri }: Pick<NativeConnectOptions, "hassUrl" | "clientId" | "redirectUri">) {
  const params = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri });
  return `${hassUrl}/auth/authorize?${params.toString()}`;
}

async function redeemCode(hassUrl: string, clientId: string, code: string): Promise<AuthData> {
  const body = new FormData();
  body.append("client_id", clientId);
  body.append("grant_type", "authorization_code");
  body.append("code", code);
  const res = await fetch(`${hassUrl}/auth/token`, { method: "POST", body });
  if (!res.ok) throw res.status === 400 || res.status === 403 ? ERR_INVALID_AUTH : new Error(`HA token exchange failed (${res.status})`);
  const tokens = (await res.json()) as Omit<AuthData, "hassUrl" | "clientId" | "expires">;
  return { ...tokens, hassUrl, clientId, expires: tokens.expires_in * 1000 + Date.now() };
}

export async function connectToHANative(opts: NativeConnectOptions): Promise<{ auth: Auth; connection: Connection }> {
  let data = await opts.tokenStore.load();
  // Tokens from another HA instance or client id are of no use here.
  if (data && (data.hassUrl !== opts.hassUrl || data.clientId !== opts.clientId)) data = null;

  if (!data) {
    const code = await opts.login(authorizeUrl(opts));
    data = await redeemCode(opts.hassUrl, opts.clientId, code);
    opts.tokenStore.save(data);
  }

  const auth = new Auth(data, (d) => opts.tokenStore.save(d));
  if (auth.expired) await auth.refreshAccessToken();
  const connection = await createConnection({ auth });
  return { auth, connection };
}
