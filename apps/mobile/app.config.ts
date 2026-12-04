import designTokens from "../../packages/design-tokens/tokens.json";
import manifest from "./package.json";
import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "EstateDesk",
  slug: "estatedesk",
  version: manifest.version,
  platforms: ["ios", "android"],
  scheme: "estatedesk",
  orientation: "default",
  userInterfaceStyle: "light",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: "ke.co.estatedesk.mobile",
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  android: { allowBackup: false, package: "ke.co.estatedesk.mobile" },
  plugins: ["expo-status-bar", "expo-dev-client", ["expo-secure-store", { faceIDPermission: "Allow EstateDesk to unlock your workspace with Face ID." }], "expo-notifications", "expo-sharing",
    "./plugins/with-release-signing.cjs",
    ["expo-splash-screen", { image: "./assets/splash.png", imageWidth: 200, resizeMode: "contain", backgroundColor: designTokens.light.brandDark }],
    ["expo-camera", { cameraPermission: "Allow EstateDesk to take report photos and scan visitor QR passes.", microphonePermission: false, recordAudioAndroid: false }],
    ["expo-image-picker", { photosPermission: "Choose a profile photo or evidence photos for EstateDesk reports.", cameraPermission: "Allow EstateDesk to take report photos and scan visitor QR passes.", microphonePermission: false }]],
  extra: process.env.EXPO_PROJECT_ID
    ? { eas: { projectId: process.env.EXPO_PROJECT_ID } }
    : {},
};
export default config;
