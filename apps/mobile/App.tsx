import { SystemStatusButton } from "./src/components/system-status-button";
import { AppErrorBoundary } from "./src/components/app-error-boundary";
import { AppIcon } from "./src/components/app-icon";
import { mobileTheme } from "./src/components/ui";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator, InputAccessoryView, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable,
  RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { OfflineWorkspace } from "./src/components/offline-workspace";
import { Workflows } from "./src/components/workflows";
import { TenantNavigation, type TenantTab } from "./src/components/tenant-navigation";
import { NativeGuestStay } from "./src/components/native-guest-stay";
import { NativeVacancies } from "./src/components/native-vacancies";
import { NativePasswordRecovery } from "./src/components/native-password-recovery";
import type { MobileSession } from "@estatedesk/contracts/mobile";
import { biometricsEnabled, unlockSavedSession } from "./src/session-storage";
import { ApiError, getSession, getCachedSession, hasSavedSession, signIn, signOut } from "./src/api";

function Button({ label, onPress, disabled = false, secondary = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (disabled || pressed) && { opacity: 0.55 }]}>
    <Text style={[styles.buttonText, secondary && { color: mobileTheme.color.ink }]}>{label}</Text>
  </Pressable>;
}

function Workspace() {
  const [error, setError] = useState("");
  const { width } = useWindowDimensions();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousScreen = useRef("home");
  const [activeScreen, setActiveScreen] = useState("home");
  const [tenantTab, setTenantTab] = useState<TenantTab>("home");
  const chooseTenantTab = useCallback((tab: TenantTab) => {
    Keyboard.dismiss(); setError(""); setTenantTab(tab); scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  const [tenantHome, setTenantHome] = useState({ visible: true, busy: false });
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const onNavigationChange = useCallback((screen: string, working: boolean) => {
    if (working || previousScreen.current !== screen) setError("");
    setActiveScreen(screen);
    setTenantHome({ visible: screen === "home", busy: working });
    if (previousScreen.current !== screen) { scroll.current?.scrollTo({ y: 0, animated: false }); previousScreen.current = screen; }
  }, []);
  useEffect(() => {
    const shown = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardVisible(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  const [offline, setOffline] = useState(false);
  const [session, setSession] = useState<MobileSession | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authenticatorRequired, setAuthenticatorRequired] = useState(false);
  const [authenticatorCode, setAuthenticatorCode] = useState("");
  const [busy, setBusy] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [retrySession, setRetrySession] = useState(false);
  const [accountHelp, setAccountHelp] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [vacancyMode, setVacancyMode] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const canRefreshTenant = session?.role === "TENANT" && tenantHome.visible && !offline && !session.requiresAccountSetup && !tenantHome.busy;

  const handleError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) {
      setSession(null); setRetrySession(false);
    }
    setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
  }, []);

  const restore = useCallback(async (unlock = false) => {
    let saved = false;
    try {
      saved = await hasSavedSession();
      if (!saved && await biometricsEnabled()) {
        setBiometricLocked(true);
        if (!unlock) return;
        if (!await unlockSavedSession()) {
          throw new Error("Biometric unlock is unavailable. Log in with your password to continue.");
        }
        saved = true;
      }
      setBiometricLocked(false);
      setError("");
      if (saved) {
        setSession(await getSession()); setOffline(false); setRetrySession(false);
      }
    } catch (cause) {
      if (!saved) {
        handleError(cause);
        return;
      }
      if (!(cause instanceof ApiError)) {
        try {
          const cached = await getCachedSession();
          if (cached) { setSession(cached); setOffline(true); setRetrySession(false); return; }
        } catch {
          // Keychain failures must remain inside the reconnect flow.
        }
      }
      setRetrySession(!(cause instanceof ApiError && cause.status === 401));
      handleError(cause);
    } finally { setBusy(false); }
  }, [handleError]);
  useEffect(() => {
    // Restore from external keychain/server state once when the app mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void restore();
  }, [restore]);

  async function unlockWorkspace() {
    setBusy(true);
    setError("");
    await restore(true);
  }

  async function login() {
    Keyboard.dismiss();
    setBusy(true); setError("");
    try {
      await signIn(email.trim(), password, authenticatorCode.trim() || undefined);
      setAuthenticatorRequired(false);
      setAuthenticatorCode("");
      setTenantTab("home");
      setBiometricLocked(false);
      setPassword("");
      // If profile loading fails, retry the saved session rather than creating
      // another server session on each retry.
      setRetrySession(true);
      setSession(await getSession()); setOffline(false); setRetrySession(false);
    } catch (cause) {
      if (cause instanceof ApiError && cause.authenticatorRequired) setAuthenticatorRequired(true);
      handleError(cause);
    } finally { setBusy(false); }
  }

  function openRegistration(path: "/register" | "/service-providers/register") {
    setError("");
    void Linking.openURL(`https://estatedesk.co.ke${path}`).catch(() => {
      setError("Could not open registration. Please try again.");
    });
  }

  async function logout() {
    Keyboard.dismiss();
    setBusy(true); setLoggingOut(true); setError("");
    try {
      await signOut(); setTenantTab("home"); setSession(null); setRetrySession(false);
    } catch (cause) { handleError(cause); }
    finally { setBusy(false); setLoggingOut(false); }
  }

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingHorizontal: width < 360 ? 16 : width >= 768 ? 32 : 24 }, session && { maxWidth: ["home", "platform-home", "native-workspace"].includes(activeScreen) ? 1100 : 760 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        // Keep this child mounted: adding/removing RefreshControl changes the
        // native ScrollView tree and remounts Workflows, resetting its screen.
        refreshControl={<RefreshControl refreshing={!!canRefreshTenant && busy} enabled={!!canRefreshTenant && !busy} tintColor={canRefreshTenant ? mobileTheme.color.brand : "transparent"} colors={canRefreshTenant ? [mobileTheme.color.brand] : ["transparent"]} onRefresh={() => { if (canRefreshTenant && !busy) { setBusy(true); void restore(); } }} />}>
        {!session || offline ? <View style={styles.brand}>
          <View style={styles.logo}><AppIcon name="home" size={22} color="#ffffff" /></View>
          <Text style={styles.brandText}>EstateDesk</Text>
        </View> : null}
        {!session ? <Text style={styles.eyebrow}>Your EstateDesk workspace</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {busy ? <ActivityIndicator accessibilityLabel="Loading" color={mobileTheme.color.brand} style={{ marginVertical: 12 }} /> : null}

      {!session && guestMode ? <NativeGuestStay back={() => { setGuestMode(false); setError(""); }} /> : !session && vacancyMode ? <NativeVacancies back={() => { setVacancyMode(false); setError(""); }} /> : !session && passwordRecoveryMode ? <NativePasswordRecovery back={() => { setPasswordRecoveryMode(false); setError(""); }} /> : !session ? <>
          <Text accessibilityRole="header" style={styles.title}>{retrySession ? "Reconnect to your workspace" : "Welcome back"}</Text>
          {biometricLocked ? <Button label="Unlock with biometrics" onPress={() => void unlockWorkspace()} disabled={busy} /> : null}
          {retrySession ? <>
            <Button label="Try again" onPress={() => { setBusy(true); void restore(); }} disabled={busy} />
            <Button label={loggingOut ? "Signing out…" : "Sign out"} onPress={() => void logout()} disabled={busy} secondary />
          </> : <View style={styles.card}>
            <Text style={styles.label}>Email or username</Text>
            <TextInput accessibilityLabel="Email or username" style={styles.input} value={email} onChangeText={value => { setEmail(value); setAuthenticatorRequired(false); setAuthenticatorCode(""); }}
              autoCapitalize="none" autoCorrect={false} textContentType="username" autoComplete="username" editable={!busy} />
            <View style={styles.formRow}>
              <Text style={styles.label}>Password</Text>
              <Text accessibilityRole="link" style={styles.link} onPress={() => {
                setPasswordRecoveryMode(true);
                setError("");
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}>Forgot password?</Text>
            </View>
            <TextInput accessibilityLabel="Password" style={styles.input} value={password} onChangeText={setPassword}
              secureTextEntry textContentType="password" autoComplete="current-password" editable={!busy}
              onSubmitEditing={() => { if (!busy && email.trim() && password && !authenticatorRequired) void login(); }} />
            {authenticatorRequired ? <>
              <Text style={styles.label}>Authenticator or recovery code</Text>
              <TextInput accessibilityLabel="Authenticator or recovery code" style={styles.input} value={authenticatorCode}
                onChangeText={setAuthenticatorCode} maxLength={32} autoCapitalize="none" autoCorrect={false}
                textContentType="oneTimeCode" editable={!busy}
                onSubmitEditing={() => { if (!busy && email.trim() && password && authenticatorCode.trim()) void login(); }} />
            </> : null}
            <Button label={busy ? "Logging in…" : "Log in"} onPress={() => void login()}
              disabled={busy || !email.trim() || !password || (authenticatorRequired && !authenticatorCode.trim())} />
            <View style={styles.formRow}>
              <Text style={styles.caption}>Need an account?{" "}
                <Text accessibilityRole="link" style={styles.link} onPress={() => openRegistration("/register")}>Create one</Text>
              </Text>
              <Text style={styles.caption}>Protected</Text>
            </View>
          </View>}
          <Text style={styles.caption}>New service provider?{" "}
            <Text accessibilityRole="link" style={styles.link} onPress={() => openRegistration("/service-providers/register")}>Create a provider account</Text>
          </Text>
          <Button label={accountHelp ? "Hide account help" : "Account help"} onPress={() => setAccountHelp(value => !value)} secondary />
          {accountHelp ? <View style={styles.card}><Text accessibilityRole="header" style={styles.cardTitle}>Signing in</Text><Text style={styles.subtitle}>Use the email or username and password provided by your organization. Use “Forgot password?” to request a secure reset link. Contact your organization administrator if your account is disabled. Check your connection and try again if the service is unavailable.</Text></View> : null}
          <Button label="Forgot password?" onPress={() => { setPasswordRecoveryMode(true); setAccountHelp(false); setError(""); }} secondary />
          <Button label="Guest stay access" onPress={() => { setGuestMode(true); setAccountHelp(false); setError(""); }} secondary />
          <SystemStatusButton />
          <Button label="Browse vacancies" onPress={() => { setVacancyMode(true); setAccountHelp(false); setError(""); }} secondary />
        </> : offline ? <OfflineWorkspace session={session} reconnect={async () => { setSession(await getSession()); setOffline(false); setError(""); }} onError={handleError} logout={() => void logout()} loggingOut={loggingOut} /> : <Workflows key={`${session.userId}:${session.organizationId}:${session.role}:${session.platformRole}`} session={session} loggingOut={loggingOut}
          tenantTab={tenantTab} selectTenantTab={chooseTenantTab} onNavigationChange={onNavigationChange}
          refreshSession={async () => { setError(""); setSession(await getSession()); }}
          onError={handleError} logout={() => void logout()} />}

      </ScrollView>
      {Platform.OS === "ios" ? <InputAccessoryView nativeID="estatedesk-input-toolbar">
        <View style={{ backgroundColor: mobileTheme.color.canvas, borderTopWidth: 1, borderTopColor: mobileTheme.color.border, paddingHorizontal: 16, paddingVertical: 6, alignItems: "flex-end" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss keyboard" onPress={Keyboard.dismiss} style={{ minHeight: 44, minWidth: 64, alignItems: "center", justifyContent: "center" }}><Text style={{ color: mobileTheme.color.brand, fontSize: 16, fontWeight: "600" }}>Done</Text></Pressable>
        </View>
      </InputAccessoryView> : null}
    </KeyboardAvoidingView>
    {session?.role === "TENANT" && tenantHome.visible && !offline && !session.requiresAccountSetup && !keyboardVisible ? <TenantNavigation selected={tenantTab} disabled={busy || tenantHome.busy}
      select={chooseTenantTab}
      account={() => chooseTenantTab("account")} /> : null}
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><AppErrorBoundary><Workspace /></AppErrorBoundary></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mobileTheme.color.canvas },
  content: { padding: 24, paddingBottom: 48, gap: 16, width: "100%", maxWidth: 600, alignSelf: "center", flexGrow: 1 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4, marginBottom: 8 },
  logo: { width: 38, height: 38, backgroundColor: mobileTheme.color.brand, alignItems: "center", justifyContent: "center", borderRadius: mobileTheme.radius.control },
  brandText: { fontSize: 19, lineHeight: 24, fontWeight: "700", letterSpacing: -0.35, color: mobileTheme.color.ink },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: mobileTheme.color.muted, fontWeight: "700" },
  title: { fontSize: 32, fontWeight: "700", color: mobileTheme.color.ink },
  card: { backgroundColor: "white", padding: 22, borderRadius: 20, borderWidth: 1, borderColor: mobileTheme.color.border, gap: 14 },
  formRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  cardTitle: { fontSize: 20, color: mobileTheme.color.ink, fontWeight: "600" },
  subtitle: { fontSize: 16, lineHeight: 24, color: mobileTheme.color.text },
  caption: { color: mobileTheme.color.text, fontSize: 14, lineHeight: 21 },
  link: { color: mobileTheme.color.brand, fontWeight: "600", textDecorationLine: "underline" },
  label: { color: mobileTheme.color.ink, fontSize: 15, fontWeight: "500" },
  input: { minHeight: 50, borderWidth: 1, borderColor: mobileTheme.color.input, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: mobileTheme.color.ink, fontSize: 17 },
  button: { backgroundColor: mobileTheme.color.brand, borderRadius: 12, minHeight: 50, padding: 14, alignItems: "center", justifyContent: "center" },
  secondary: { backgroundColor: mobileTheme.color.soft },
  buttonText: { color: "white", fontSize: 16, fontWeight: "600" },
  error: { backgroundColor: "#fce9e7", color: "#8f261f", padding: 16, borderRadius: 12, lineHeight: 22 },
  balance: { backgroundColor: mobileTheme.color.ink, borderRadius: 20, padding: 24, gap: 8 },
  balanceLabel: { color: "#d9e9df", fontSize: 14 },
  balanceAmount: { color: "white", fontSize: 32, fontWeight: "700" },
  status: { color: mobileTheme.color.brand, fontWeight: "600", fontSize: 13 },
});
