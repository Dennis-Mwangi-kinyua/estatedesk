import { useEffect, useState, useRef } from "react";
import { AppState, Text, View } from "react-native";
import type { ProductUpdateNotice } from "@estatedesk/contracts/mobile";
import { ApiError, getProductUpdates, markProductUpdatesRead } from "../api";
import { Button, styles } from "./ui";

export function ProductUpdates({ onAuthError }: { onAuthError: (error: unknown) => void }) {
  const [updates, setUpdates] = useState<ProductUpdateNotice[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const acknowledged = useRef(new Set<string>());

  useEffect(() => {
    let mounted = true;
    let loading = false;
    async function refresh() {
      if (loading || AppState.currentState !== "active" && AppState.currentState !== null) return;
      loading = true;
      try {
        const incoming = await getProductUpdates();
        if (mounted) setUpdates(incoming.filter(update => !acknowledged.current.has(update.id)));
      } catch (cause) {
        if (mounted && cause instanceof ApiError && cause.status === 401) onAuthError(cause);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 5 * 60_000);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => { mounted = false; clearInterval(timer); subscription.remove(); };
  }, [onAuthError]);

  async function acknowledge() {
    const ids = updates.map(update => update.id);
    setPending(true);
    setError("");
    try {
      await markProductUpdatesRead(ids);
      ids.forEach(id => acknowledged.current.add(id));
      setUpdates(current => current.filter(update => !acknowledged.current.has(update.id)));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onAuthError(cause);
      else setError("Could not mark updates as read. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (!updates.length) return null;
  return <View style={styles.card}>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.cardTitle}>What’s new in EstateDesk</Text>
    {updates.map(update => <View key={update.id}>
      <Text style={styles.label}>{update.title}</Text>
      <Text style={styles.subtitle}>{update.description}</Text>
    </View>)}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Button label={pending ? "Marking as read…" : "Mark as read"} onPress={() => void acknowledge()} disabled={pending} secondary />
  </View>;
}
