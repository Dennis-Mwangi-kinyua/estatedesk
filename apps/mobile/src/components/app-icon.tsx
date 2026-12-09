import type Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { View, type ColorValue } from "react-native";

import { mobileTheme } from "../design-tokens";

type IconName = ComponentProps<typeof Feather>["name"];
export type AppIconName = IconName;
// Resolve API display badges locally so both platforms use the same vector artwork.
const icons: Record<string, IconName> = {
  "🏡": "home", "🏠": "home", "🏘️": "home", "🏢": "briefcase", "💳": "credit-card",
  "🧾": "file-text", "💧": "droplet", "📊": "bar-chart-2", "🎁": "gift", "📁": "folder",
  "🛠️": "tool", "🔧": "tool", "📋": "clipboard", "📬": "inbox", "📣": "volume-2",
  "👋": "users", "👤": "user", "👥": "users", "🔐": "lock", "🛡️": "shield",
  "🕘": "clock", "💬": "message-circle", "🔔": "bell", "🔄": "refresh-cw",
  "🗂️": "grid", "✨": "external-link", "🌐": "globe", "⚡": "zap", "💡": "sun",
  "⚙️": "settings", "📝": "edit-3", "💰": "dollar-sign", "📈": "trending-up",
  "💻": "code", "🔌": "cpu", "🚩": "flag", "⏱️": "activity", "🗄️": "database",
  "💾": "hard-drive", "🩺": "activity", "🔑": "key", "🎛️": "sliders", "🔎": "search",
  "✉️": "mail", "📢": "volume-2", "🚀": "send", "🎧": "headphones", "🚧": "shield",
  "🚪": "home", "👔": "users", "📒": "book-open", "🏛️": "briefcase", "📦": "package",
  "🧰": "tool", "🪪": "user-check", "🤝": "users", "📥": "download", "📨": "mail", "💼": "briefcase", "🛎️": "bell",
  "→": "arrow-right", "↗": "arrow-up-right",
};
// Bundled outline icons stay sharp on high-density Android and iOS displays.
const artwork: Partial<Record<IconName, ComponentProps<typeof Ionicons>["name"]>> = {
  home: "home-outline", briefcase: "business-outline", "credit-card": "card-outline",
  "file-text": "document-text-outline", droplet: "water-outline", "bar-chart-2": "bar-chart-outline",
  gift: "gift-outline", folder: "folder-open-outline", tool: "construct-outline", clipboard: "clipboard-outline",
  inbox: "file-tray-outline", "volume-2": "megaphone-outline", users: "people-outline", user: "person-outline",
  lock: "lock-closed-outline", shield: "shield-checkmark-outline", clock: "time-outline", "message-circle": "chatbubble-ellipses-outline",
  bell: "notifications-outline", "refresh-cw": "refresh-outline", grid: "grid-outline", "external-link": "open-outline",
  globe: "globe-outline", zap: "flash-outline", sun: "sunny-outline", settings: "settings-outline",
  "edit-3": "create-outline", "dollar-sign": "cash-outline", "trending-up": "trending-up-outline",
  code: "code-slash-outline", cpu: "hardware-chip-outline", flag: "flag-outline", activity: "pulse-outline",
  database: "server-outline", "hard-drive": "save-outline", key: "key-outline", sliders: "options-outline",
  search: "search-outline", mail: "mail-outline", send: "send-outline", headphones: "headset-outline",
  "book-open": "book-outline", package: "cube-outline", "user-check": "person-circle-outline", download: "download-outline",
  "arrow-right": "arrow-forward-outline", "arrow-left": "arrow-back-outline", "arrow-up-right": "arrow-up-outline",
  "chevron-right": "chevron-forward-outline", "chevron-left": "chevron-back-outline", "chevron-down": "chevron-down-outline",
  "check-circle": "checkmark-circle-outline", check: "checkmark-outline", plus: "add-outline", x: "close-outline",
  "wifi-off": "cloud-offline-outline", wifi: "wifi-outline", camera: "camera-outline", image: "image-outline",
  "log-out": "log-out-outline", "more-horizontal": "ellipsis-horizontal-outline", "alert-circle": "alert-circle-outline",
  "trash-2": "trash-outline", "eye": "eye-outline", "eye-off": "eye-off-outline", upload: "cloud-upload-outline",
};
export function AppIcon({ badge, name, size = 22, color }: {
  badge?: string; name?: IconName; size?: number; color?: ColorValue;
}) {
  const resolved = name ?? icons[badge ?? ""] ?? "grid";
  const iconColor = color ?? mobileTheme.color.ink;
  return <Ionicons name={artwork[resolved] ?? "grid-outline"} size={size} color={typeof iconColor === "number" ? undefined : iconColor ?? undefined} accessible={false} />;
}

/** Shared outline icon tile, with consistent artwork on iOS and Android. */
export function IconTile({ badge, name, size = 24 }: { badge?: string; name?: IconName; size?: number }) {
  const resolved = name ?? icons[badge ?? ""] ?? "grid";
  return (
    <View accessible={false} style={{
      width: size + 26,
      height: size + 26,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: mobileTheme.color.surface,
      borderWidth: 1,
      borderColor: mobileTheme.color.border,
      borderBottomWidth: 2,
    }}>
      <AppIcon name={resolved} size={size} />
    </View>
  );
}
