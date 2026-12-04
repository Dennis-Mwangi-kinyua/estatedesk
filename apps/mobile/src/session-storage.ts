import * as SecureStore from "expo-secure-store";

const sessionKey = "estatedesk.session";
const protectedKey = "estatedesk.biometric-session";
const enabledKey = "estatedesk.biometric-enabled";
const deviceOnly = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const biometricOptions = {
  ...deviceOnly,
  requireAuthentication: true,
  authenticationPrompt: "Unlock your EstateDesk workspace",
};

let unlockedSession: string | null = null;

export function canUseBiometrics() {
  return SecureStore.canUseBiometricAuthentication();
}

export async function biometricsEnabled() {
  return (await SecureStore.getItemAsync(enabledKey)) === "1";
}

export async function readSessionCookie() {
  return await biometricsEnabled() ? unlockedSession : SecureStore.getItemAsync(sessionKey);
}

export async function unlockSavedSession() {
  unlockedSession = await SecureStore.getItemAsync(protectedKey, biometricOptions);
  return Boolean(unlockedSession);
}

export async function setBiometricsEnabled(enabled: boolean) {
  if (enabled === await biometricsEnabled()) return;
  const cookie = await readSessionCookie();
  if (!cookie) throw new Error("Sign in again to change biometric unlock.");
  if (enabled) {
    if (!canUseBiometrics()) throw new Error("Set up biometrics in your device settings first.");
    await SecureStore.setItemAsync(protectedKey, cookie, biometricOptions);
    if (await SecureStore.getItemAsync(protectedKey, biometricOptions) !== cookie) {
      throw new Error("Could not verify biometric unlock. Please try again.");
    }
    await SecureStore.setItemAsync(enabledKey, "1", deviceOnly);
    try {
      await SecureStore.deleteItemAsync(sessionKey);
    } catch (error) {
      await SecureStore.deleteItemAsync(enabledKey);
      throw error;
    }
    unlockedSession = cookie;
  } else {
    // Keep the protected credential usable until the replacement is saved.
    await SecureStore.setItemAsync(sessionKey, cookie, deviceOnly);
    try {
      await SecureStore.deleteItemAsync(enabledKey);
    } catch (error) {
      await SecureStore.deleteItemAsync(sessionKey);
      throw error;
    }
    unlockedSession = null;
    await SecureStore.deleteItemAsync(protectedKey, biometricOptions);
  }
}

export async function saveSessionCookie(cookie: string) {
  if (await biometricsEnabled()) {
    await SecureStore.setItemAsync(protectedKey, cookie, biometricOptions);
    unlockedSession = cookie;
  } else {
    await SecureStore.setItemAsync(sessionKey, cookie, deviceOnly);
  }
}

export async function clearSessionCookie() {
  unlockedSession = null;
  await SecureStore.deleteItemAsync(sessionKey);
  await SecureStore.deleteItemAsync(protectedKey, biometricOptions);
  await SecureStore.deleteItemAsync(enabledKey);
}
