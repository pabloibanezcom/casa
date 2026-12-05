import * as SecureStore from "expo-secure-store";

/**
 * The alarm PIN, kept in the Keychain behind Face ID so disconnecting is one
 * glance. Only saved when the owner says yes after typing it once; a wrong PIN
 * (changed in the integration) forgets it.
 */
const KEY = "casa.alarm.pin";
/** Non-secret flag, so the app knows a PIN is saved without asking for Face ID. */
const FLAG = "casa.alarm.pin.saved";
const PROTECTED: SecureStore.SecureStoreOptions = {
  requireAuthentication: true,
  authenticationPrompt: "Desconectar la alarma",
  keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
};

export const biometricsAvailable = () => {
  try {
    return SecureStore.canUseBiometricAuthentication();
  } catch {
    return false;
  }
};

export async function hasSavedPin() {
  return (await SecureStore.getItemAsync(FLAG).catch(() => null)) === "1";
}

/** Asks for Face ID. Null when cancelled, failed, or the key was invalidated (new face enrolled). */
export async function readSavedPin(): Promise<string | null> {
  try {
    const pin = await SecureStore.getItemAsync(KEY, PROTECTED);
    if (!pin) await forgetPin();
    return pin;
  } catch {
    return null;
  }
}

export async function savePin(pin: string) {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
  await SecureStore.setItemAsync(KEY, pin, PROTECTED);
  await SecureStore.setItemAsync(FLAG, "1");
}

export async function forgetPin() {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
  await SecureStore.deleteItemAsync(FLAG).catch(() => {});
}
