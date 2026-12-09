import { AppIcon, IconTile } from "./app-icon";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ReactNode } from "react";
import { mobileTheme } from "./ui";

export function DashboardAction({ title, hint, emoji, onPress, disabled, dark = false, centered = false }: { title: string; hint?: string; emoji?: string; onPress: () => void; disabled?: boolean; dark?: boolean; centered?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [dashboardStyles.action, centered && { justifyContent: "center" }, dark && dashboardStyles.actionDark, (pressed || disabled) && dashboardStyles.pressed]}>
    {emoji ? <AppIcon badge={emoji} size={22} color={dark ? mobileTheme.color.onBrand : mobileTheme.color.buttonSecondaryInk} /> : null}
    <Text style={[dashboardStyles.actionText, centered && { textAlign: "center" }, dark && dashboardStyles.white]}>{title}</Text><Text accessible={false} style={[dashboardStyles.arrow, dark && dashboardStyles.white]}>→</Text>
  </Pressable>;
}
export function DashboardSection({ title, description, emoji, children }: { title: string; description?: string; emoji?: string; children: ReactNode }) {
  return <View style={dashboardStyles.section}><View style={dashboardStyles.sectionHeading}><View style={dashboardStyles.sectionTitleRow}>{emoji ? <IconTile badge={emoji} size={18} /> : null}<Text accessibilityRole="header" style={[dashboardStyles.sectionTitle, dashboardStyles.flex]}>{title}</Text></View>{description ? <Text style={dashboardStyles.body}>{description}</Text> : null}</View>{children}</View>;
}
export const dashboardStyles = StyleSheet.create({
  searchInput: { minHeight: 50, backgroundColor: mobileTheme.color.surface, color: mobileTheme.color.ink, borderColor: mobileTheme.color.border, borderWidth: 1, borderRadius: mobileTheme.radius.control, paddingHorizontal: 16 },
  root: { gap: 28 }, flex: { flex: 1, minWidth: 0 },
  hero: { backgroundColor: mobileTheme.color.surface, borderWidth: 1, borderColor: mobileTheme.color.border, borderRadius: mobileTheme.radius.panel, padding: 24, gap: 18, overflow: "hidden" },
  heroTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, justifyContent: "space-between" },
  eyebrow: { color: mobileTheme.color.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  portalBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: mobileTheme.color.soft }, portalBadgeText: { fontSize: 9, letterSpacing: 1, fontWeight: "700", color: mobileTheme.color.ink },
  heroTitle: { fontSize: 32, lineHeight: 39, fontWeight: "700", color: mobileTheme.color.ink, letterSpacing: -0.8 },
  heroBody: { color: mobileTheme.color.text, fontSize: 15, lineHeight: 23 },
  organization: { flexDirection: "row", alignItems: "center", gap: 8 }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: mobileTheme.color.muted }, organizationText: { color: mobileTheme.color.text, fontSize: 13, flex: 1 },
  actionEmoji: { fontSize: 20, lineHeight: 28 }, sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 }, sectionEmoji: { fontSize: 22, lineHeight: 30 },
  metricHeading: { flexDirection: "row", alignItems: "center", gap: 8 }, metricEmoji: { fontSize: 20, lineHeight: 28 },
  section: { gap: 14 }, sectionHeading: { gap: 5 }, sectionTitle: { color: mobileTheme.color.ink, fontSize: 21, fontWeight: "700", letterSpacing: -0.4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, half: { width: "48%", flexGrow: 1, flexBasis: "45%", minWidth: 0 }, full: { width: "100%" },
  metric: { backgroundColor: mobileTheme.color.surface, borderRadius: mobileTheme.radius.card, borderWidth: 1, borderColor: mobileTheme.color.border, padding: 16, gap: 10 },
  metricLabel: { color: mobileTheme.color.text, fontSize: 12, fontWeight: "600" }, metricValue: { color: mobileTheme.color.ink, fontSize: 22, fontWeight: "700", letterSpacing: -0.5 },
  caption: { color: mobileTheme.color.muted, fontSize: 11, lineHeight: 17 }, body: { color: mobileTheme.color.text, fontSize: 14, lineHeight: 21 },
  panel: { backgroundColor: mobileTheme.color.surface, padding: 20, borderWidth: 1, borderColor: mobileTheme.color.border, borderRadius: mobileTheme.radius.panel, gap: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }, divider: { height: 1, backgroundColor: mobileTheme.color.border },
  homeMark: { width: 52, height: 52, borderRadius: 15, backgroundColor: mobileTheme.color.soft, alignItems: "center", justifyContent: "center" }, homeEmoji: { fontSize: 28, lineHeight: 36 },
  cardTitle: { fontSize: 16, lineHeight: 23, fontWeight: "700", color: mobileTheme.color.ink }, status: { fontSize: 14, color: mobileTheme.color.text, fontWeight: "600", marginTop: 4 }, detail: { fontSize: 14, color: mobileTheme.color.ink, marginTop: 4 },
  action: { borderRadius: 12, borderWidth: 1, borderColor: mobileTheme.color.border, backgroundColor: mobileTheme.color.buttonSecondary, minHeight: 50, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  actionDark: { backgroundColor: mobileTheme.color.brand, borderColor: mobileTheme.color.brand }, actionText: { flex: 1, color: mobileTheme.color.brand, fontSize: 14, fontWeight: "600", lineHeight: 20 }, arrow: { color: mobileTheme.color.brand, fontSize: 18 }, white: { color: "#ffffff" },
  activity: { gap: 6, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: mobileTheme.color.border },
  featureCard: { borderWidth: 1, borderColor: mobileTheme.color.border, backgroundColor: mobileTheme.color.surface, borderRadius: 18, padding: 18, gap: 12, minHeight: 180, justifyContent: "space-between" },
  iconBadge: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" }, featureEmoji: { fontSize: 25, lineHeight: 34 }, featureArrow: { marginLeft: "auto", color: mobileTheme.color.muted, fontSize: 19 },
  notice: { backgroundColor: "#fff4df", borderRadius: 12, padding: 14, color: "#75551c", fontSize: 13, lineHeight: 20 },
  footer: { gap: 12, paddingTop: 4 }, pressed: { opacity: 0.55 },
});
