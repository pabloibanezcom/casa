import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { connectToHANative, type AuthData, type TokenStore } from "@casa/core";
import type { HAConnector } from "@casa/core/react";
import { CLIENT_ID, REDIRECT_URI } from "./config";

const KEY = "casa.ha.tokens";

/** HA tokens live in the iOS Keychain. */
export const secureTokenStore: TokenStore = {
  async load() {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      return raw ? (JSON.parse(raw) as AuthData) : null;
    } catch {
      return null;
    }
  },
  save(data) {
    void (data ? SecureStore.setItemAsync(KEY, JSON.stringify(data)) : SecureStore.deleteItemAsync(KEY)).catch(() => {});
  },
};

/** Shows HA's login page in an in-app browser sheet and returns the OAuth code. */
async function login(authorizeUrl: string): Promise<string> {
  const result = await WebBrowser.openAuthSessionAsync(authorizeUrl, REDIRECT_URI);
  if (result.type !== "success") throw new Error("Inicio de sesión cancelado");
  const code = /[?&]code=([^&#]+)/.exec(result.url)?.[1];
  if (!code) throw new Error("Home Assistant no devolvió el código de acceso");
  return decodeURIComponent(code);
}

export const nativeConnector: HAConnector = (hassUrl, tokenStore) =>
  connectToHANative({ hassUrl, clientId: CLIENT_ID, redirectUri: REDIRECT_URI, tokenStore, login });
