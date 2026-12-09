import designTokens from "../../packages/design-tokens/tokens.json";
import manifest from "./package.json";
import type { ExpoConfig } from "expo/config";

const projectId = process.env.EXPO_PROJECT_ID;
const androidColors = Object.fromEntries(
  (["light", "dark"] as const).map(mode => [
    mode,
    Object.fromEntries(Object.entries(designTokens[mode]).filter(([key]) => designTokens.adaptiveColors.includes(key))),
  ]),
);

const config: ExpoConfig = {
  name: "EstateDesk",
  slug: "estatedesk",
  version: manifest.version,
  platforms: ["ios", "android"],
  scheme: "estatedesk",
  orientation: "default",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: "ke.co.estatedesk.mobile",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: { allowBackup: false, package: "ke.co.estatedesk.mobile" },
  plugins: ["expo-status-bar", "expo-dev-client", ["expo-secure-store", { faceIDPermission: "Allow EstateDesk to unlock your workspace with Face ID." }], "expo-notifications", "expo-sharing",
    "./plugins/with-release-signing.cjs", ["./plugins/with-android-theme.cjs", androidColors],
    ["expo-splash-screen", { image: "./assets/splash.png", imageWidth: 200, resizeMode: "contain", backgroundColor: designTokens.light.canvas, dark: { backgroundColor: designTokens.dark.canvas } }],
    ["expo-camera", { cameraPermission: "Allow EstateDesk to take report photos and scan visitor QR passes.", microphonePermission: false, recordAudioAndroid: false }],
    ["expo-image-picker", { photosPermission: "Choose a profile photo or evidence photos for EstateDesk reports.", cameraPermission: "Allow EstateDesk to take report photos and scan visitor QR passes.", microphonePermission: false }]],
  updates: {
    enabled: Boolean(projectId),
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
    ...(projectId && { url: `https://u.expo.dev/${projectId}` }),
  },
  ...(projectId && {
    runtimeVersion: { policy: "fingerprint" },
    extra: { eas: { projectId } },
  }),
};
export default config;
