import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { PropertyChoice } from "./property-choice";
import { nativeFieldReview } from "../form-review";
import { ListingPhotoField } from "./listing-photo-field";
import { DateTimeField } from "./date-time-field";
import { OrganizationChoice } from "./organization-choice";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { randomUUID } from "expo-crypto";
import { ActivityIndicator, Alert, AppState, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeActionDefinition, NativeActionField, NativeActionRequest, NativeActionResult } from "@estatedesk/contracts/mobile";
import * as api from "../api";
import { AppIcon, IconTile } from "./app-icon";
import { Button, Field, FormColumns, styles } from "./ui";
import { SignatureField, type SignatureValue } from "./signature-field";
import { formDraftKey, formDraftVersion, loadFormDraft, saveFormDraft, removeFormDraft, type FormDraft } from "../form-drafts";

type Row = { key: number; values: Record<string, string> };
type Request = Omit<NativeActionRequest, "values">;
const visible = (field: NativeActionField, values: Record<string, string>) => !field.when || values[field.when.field] === field.when.equals;
const defaults = (fields: NativeActionField[]) => Object.fromEntries(fields.map(field => [field.name, field.defaultValue ?? ""]));

type ChoiceOption = NonNullable<NativeActionField["options"]>[number];

function Choice({ field, value, change, disabled, searchOptions, rememberOption }: {
  field: NativeActionField;
  value: string;
  change: (value: string) => void;
  disabled: boolean;
  searchOptions?: (query: string) => Promise<ChoiceOption[]>;
  rememberOption?: (option: ChoiceOption) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChoiceOption[]>([]);
  const [status, setStatus] = useState("");
  const remote = useRef(searchOptions);
  remote.current = searchOptions;
  const term = query.trim();

  useEffect(() => {
    if (!opened || !field.searchable || term.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      void remote.current?.(term).then(options => {
        if (current) {
          setResults(options);
          setStatus(options.length ? "" : "No matching leases.");
        }
      }).catch(() => {
        if (current) setStatus("Could not search. Close the picker and try again.");
      });
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [opened, field.searchable, term]);

  function updateQuery(next: string) {
    if (next.trim() !== term) {
      setResults([]);
      setStatus(next.trim().length >= 2 ? "Searching…" : "");
    }
    setQuery(next);
  }

  const options = field.searchable ? results : (field.options ?? []).filter(option => option.label.toLowerCase().includes(term.toLowerCase()));
  const choices = options.map((option, index) => ({ ...option, key: `${index}:${option.value}` }));
  return <View style={{ gap: 8 }}><Text style={styles.label}>{field.label}{field.required ? " *" : ""}</Text><Pressable accessibilityRole="button" accessibilityLabel={field.label} accessibilityHint="Choose an option" disabled={disabled} onPress={() => { Keyboard.dismiss(); setQuery(""); setResults([]); setStatus(""); setOpened(true); }} style={[styles.input, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
    <Text style={[styles.subtitle, { flex: 1 }]}>{field.options?.find(option => option.value === value)?.label ?? "Choose…"}</Text><AppIcon name="chevron-down" size={18} />
  </Pressable><Modal visible={opened} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpened(false)}><SafeAreaView style={{ flex: 1, padding: 20, gap: 16, backgroundColor: "#f3f6f3" }}>
    <Button label="Back to form" icon="arrow-left" secondary onPress={() => setOpened(false)} /><Text accessibilityRole="header" style={styles.cardTitle}>{field.label}</Text>
    <TextInput accessibilityLabel={field.searchable ? "Search tenant name" : `Find ${field.label}`} placeholder={field.searchable ? "Search tenant name…" : "Search options…"} placeholderTextColor="#62766a" value={query} onChangeText={updateQuery} maxLength={field.searchable ? 100 : undefined} style={styles.input} autoCorrect={false} />
    <FlatList data={choices} keyboardShouldPersistTaps="handled" keyExtractor={option => option.key} ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={styles.subtitle}>{field.searchable ? status || "Enter at least two characters." : "No matching options."}</Text>} renderItem={({ item }) => <Pressable accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: value === item.value }} onPress={() => { rememberOption?.({ value: item.value, label: item.label }); change(item.value); setOpened(false); }} style={[styles.card, { marginBottom: 10, flexDirection: "row", alignItems: "center" }]}><Text style={[styles.subtitle, { flex: 1 }]}>{item.label}</Text>{value === item.value ? <AppIcon name="check-circle" /> : null}</Pressable>} />
  </SafeAreaView></Modal></View>;
}

function CsvFileField({ field, value, change, disabled }: { field: NativeActionField; value: string; change: (value: string) => void; disabled: boolean }) {
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  async function choose() {
    setPicking(true);
    setError("");
    let file: File | undefined;
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain", "application/csv"], copyToCacheDirectory: true, multiple: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      file = new File(asset.uri);
      if (!/\.csv$/i.test(asset.name)) throw new Error("Choose a CSV file.");
      if (Math.max(asset.size ?? 0, file.size) > 300000) throw new Error("Choose a CSV file no larger than 300 KB.");
      const csv = (await file.text()).replace(/^\uFEFF/, "");
      if (csv.length > (field.maxLength ?? 100000) || csv.includes("\0")) throw new Error("Use UTF-8 CSV with at most 100,000 characters.");
      change(csv);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the bank statement.");
    } finally {
      try { if (file?.exists) file.delete(); } catch { /* The OS can clear any remaining temporary copy. */ }
      setPicking(false);
    }
  }
  return <View style={{ gap: 10 }}>
    <Button label={picking ? "Opening CSV…" : "Choose bank statement CSV"} secondary disabled={disabled || picking} onPress={() => { void choose(); }} />
    <Field label={field.label} value={value} onChangeText={change} multiline autoCorrect={false} autoCapitalize="none" maxLength={field.maxLength} editable={!disabled && !picking} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

function FormField({ field, value, change, disabled, accessCard = false, values = {} }: { values?: Record<string,string>; field: NativeActionField; value: string; change: (value: string) => void; disabled: boolean; accessCard?: boolean }) {
  if (field.fileType === "csv") return <CsvFileField field={field} value={value} change={change} disabled={disabled} />;
  if (field.type === "properties") return <PropertyChoice label={field.label} organization={values[field.organizationField??"orgId"]??""} value={value} change={change} disabled={disabled}/>;
  if (field.type === "signature") {
    const signature: SignatureValue = value ? JSON.parse(value) : { signatureMethod: "TYPED" };
    return <SignatureField value={signature} change={next => change(JSON.stringify(next))} disabled={disabled} />;
  }
  if (field.type === "multiselect") {
    const selected: string[] = JSON.parse(value || "[]");
    if (accessCard) return <View style={s.accessOptions}>{(field.options ?? []).map(option => {
      const checked = selected.includes(option.value);
      return <Pressable key={option.value} accessibilityRole="checkbox" accessibilityLabel={option.label} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => change(JSON.stringify(checked ? selected.filter(item => item !== option.value) : [...selected, option.value]))} style={({ pressed }) => [s.accessOption, checked && s.accessOptionSelected, pressed && { opacity: 0.72 }]}>
        <View style={[s.accessOptionIcon, checked && s.accessOptionIconSelected]}><AppIcon name={checked ? "eye-off" : "eye"} size={17} color={checked ? "#9a5b16" : "#47725f"} /></View><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={styles.label}>{option.label}</Text><Text style={s.accessOptionHint}>{checked ? "Blocked for this role" : "Available by role rules"}</Text></View><AppIcon name={checked ? "check-circle" : "chevron-right"} size={19} color={checked ? "#a36a21" : "#819188"} />
      </Pressable>;
    })}</View>;
    return <View style={{ gap: 10 }}><Text style={styles.label}>{field.label}</Text>{field.options?.map(option => <Button key={option.value} label={option.label} checked={selected.includes(option.value)} disabled={disabled} secondary onPress={() => change(JSON.stringify(selected.includes(option.value) ? selected.filter(item => item !== option.value) : [...selected, option.value]))} />)}</View>;
  }
  if (field.type === "photo") return <ListingPhotoField label={field.label} subject={field.name === "proof" ? "payment proof photo" : undefined} value={value} change={change} disabled={disabled} />;
  if (field.type === "date" || field.type === "datetime") return <DateTimeField label={`${field.label}${field.required ? " *" : ""}`} value={value} change={change} datetime={field.type === "datetime"} disabled={disabled} />;
  if (field.type === "organization") return <OrganizationChoice field={field} value={value} change={change} disabled={disabled} />;
  if (field.type === "select") return <Choice field={field} value={value} change={change} disabled={disabled} />;
  if (field.type === "checkbox") return <Button label={field.label} checked={value === "on"} disabled={disabled} secondary onPress={() => change(value === "on" ? "" : "on")} />;
  return <Field label={`${field.label}${field.required ? " *" : ""}`} value={value} onChangeText={change} editable={!disabled} maxLength={field.maxLength ?? 10000} secureTextEntry={field.type === "password"} multiline={field.type === "multiline"}
    autoCapitalize={["email", "password"].includes(field.type) ? "none" : "sentences"} autoCorrect={!["email", "password"].includes(field.type)} keyboardType={field.type === "decimal" ? "decimal-pad" : field.type === "integer" ? "number-pad" : field.type === "email" ? "email-address" : field.type === "phone" ? "phone-pad" : "default"} />;
}

export function NativeActionForm({ request, close, onError, onBusyChange }: { request: Request; close: (completed: boolean, contextChanged?: boolean) => void; onError: (error: unknown) => void; onBusyChange: (busy: boolean) => void }) {
  const [definition, setDefinition] = useState<NativeActionDefinition | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<Record<string, Row[]>>({});
  const rowId = useRef(0);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const submission = useRef<{ payload: string; id: string } | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<NativeActionResult | null>(null);
  const [revision, setRevision] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [draftKey, setDraftKey] = useState<string | null>(null);
  const [savedDraft, setSavedDraft] = useState<FormDraft | null>(null);
  const [draftMessage, setDraftMessage] = useState("");
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { kind, path, actionId, recordId } = request;
  const organizationAccess = kind === "platform" && path === "/platform/organizations" && actionId.startsWith("organization.access.");
  useEffect(() => {
    let active = true;
    void api.getNativeAction({ kind, path, actionId, recordId }).then(async form => {
      if (!active) return;
      setDefinition(form); setValues(defaults(form.groups.filter(group => !group.repeat).flatMap(group => group.fields))); setRows(Object.fromEntries(form.groups.filter(group => group.repeat).map(group => [group.id, []])));
      try {
        const key = await formDraftKey({ kind, path, actionId, recordId });
        const draft = await loadFormDraft(key);
        if (active) { setDraftKey(key); setSavedDraft(draft); }
      } catch { if (active) setDraftMessage("Local draft storage is unavailable. Keep this form open until you finish."); }
    }).catch(cause => {
      if (!active) return;
      if (cause instanceof api.ApiError && cause.status === 401) onError(cause);
      setError(cause instanceof Error ? cause.message : "Unable to load the form.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, path, actionId, recordId, onError, revision]);
  const draftSnapshot = useRef({ definition, values, rows, draftKey, dirty, savedDraft, busy, result });
  draftSnapshot.current = { definition, values, rows, draftKey, dirty, savedDraft, busy, result };
  async function persistDraft() {
    const current = draftSnapshot.current;
    if (current.dirty && !current.draftKey) throw new Error("Local draft storage is unavailable.");
    if (!current.definition || !current.draftKey || !current.dirty || current.savedDraft || current.busy || current.result) return;
    await saveFormDraft(current.draftKey, current.definition, { values: current.values, rows: current.rows, version: formDraftVersion(current.definition) });
    setDraftMessage("Draft saved on this device. Passwords, photos, signatures and confirmations must be entered again.");
  }
  useEffect(() => {
    if (!dirty || !draftKey || savedDraft || busy || result) return;
    const timer = setTimeout(() => { void persistDraft().catch(() => setDraftMessage("Could not save a local draft. Keep this form open until you finish.")); }, 1000);
    return () => clearTimeout(timer);
  }, [values, rows, dirty, draftKey, savedDraft, busy, result]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") void persistDraft().catch(() => setDraftMessage("Could not save the local draft.")); });
    return () => subscription.remove();
  }, []);
  function leave() {
    if (submitting.current) return;
    if (!dirty || result) { close(!!result, !!result?.contextChanged); return; }
    Alert.alert("Leave this form?", "Save a local draft to continue later. Nothing will be submitted.", [{ text: "Keep editing", style: "cancel" }, { text: "Save draft & close", onPress: () => { void persistDraft().then(() => close(false)).catch(() => setDraftMessage("Could not save your draft. Keep editing or discard it explicitly.")); } }, { text: "Discard", style: "destructive", onPress: () => { void (draftKey ? removeFormDraft(draftKey) : Promise.resolve()).then(() => close(false)).catch(() => setDraftMessage("Could not discard this draft. Try again.")); } }]);
  }
  function update(field: NativeActionField, value: string, groupId?: string, key?: number) {
    if (savedDraft) return;
    setDirty(true); setError("");
    const change = (current: Record<string, string>, fields: NativeActionField[]) => {
      const next = { ...current, [field.name]: value };
      for (const item of fields) if (item.organizationField === field.name && current[field.name] !== value) next[item.name] = "[]";
      for (const item of fields) if (item.when?.field === field.name) next[item.name] = visible(item, next) ? next[item.name] || item.defaultValue || "" : "";
      return next;
    };
    if (groupId) setRows(current => ({ ...current, [groupId]: current[groupId].map(row => row.key === key ? { ...row, values: change(row.values, definition!.groups.find(group => group.id === groupId)!.fields) } : row) }));
    else setValues(current => change(current, definition!.groups.flatMap(group => group.fields)));
  }
  const vendorPayment = definition?.vendorPayment;
  const paymentAmount = values.amount?.trim() ?? "";
  const paymentCents = /^\d{1,12}(?:\.\d{1,2})?$/.test(paymentAmount)
    ? Math.round(Number(paymentAmount) * 100)
    : 0;
  const balanceCents = vendorPayment ? Math.round(Number(vendorPayment.outstanding) * 100) : 0;
  const paymentError = !vendorPayment ? null : paymentCents <= 0
    ? "Enter a positive payment amount with up to two decimal places."
    : paymentCents > balanceCents ? "Payment amount exceeds the outstanding balance." : null;
  const paymentBalance = vendorPayment && !paymentError
    ? `${vendorPayment.currencyCode} ${((balanceCents - paymentCents) / 100).toFixed(2)}`
    : null;

  function groupError(index: number): string | null {
    const group = definition!.groups[index];
    if (group.fields.some(field => field.name === "amount") && paymentError) return paymentError;
    const sets = group.repeat ? (rows[group.id] ?? []).map(row => row.values) : [values];
    for (const set of sets) for (const field of group.fields) if (visible(field, set) && field.required && !set[field.name]?.trim()) return `Enter ${field.label.toLowerCase()}.`;
    for (const set of sets) for (const field of group.fields) if (field.required && ["multiselect","properties"].includes(field.type) && visible(field,set) && !JSON.parse(set[field.name] || "[]").length) return `Choose ${field.label.toLowerCase()}.`;
    for (const set of sets) for (const field of group.fields) if (visible(field,set) && set[field.name]?.startsWith("draft-date:")) return `Complete a valid ${field.label.toLowerCase()}.`;
    for (const set of sets) for (const field of group.fields) if (field.type === "signature" && visible(field, set) && set[field.name]) {
      const signature = JSON.parse(set[field.name]) as SignatureValue;
      if (signature.signatureMethod !== "TYPED" && !signature.signatureData) return "Draw or choose your signature before continuing.";
    }
    return null;
  }
  function go(next: number) { Keyboard.dismiss(); setError(""); setStep(next); scroll.current?.scrollTo({ y: 0, animated: false }); }
  async function submit() {
    if (!definition || submitting.current || savedDraft || uncertain) return;
    for (let index = 0; index < definition.groups.length; index++) { const message = groupError(index); if (message) { go(index); setError(message); return; } }
    submitting.current = true; setBusy(true); onBusyChange(true); setError("");
    const body: NonNullable<NativeActionRequest["values"]> = {};
    for (const group of definition.groups) for (const field of group.fields) body[field.name] = group.repeat
      ? (rows[group.id] ?? []).map(row => visible(field, row.values) ? row.values[field.name] ?? "" : "")
      : ["multiselect","properties"].includes(field.type) ? JSON.parse(values[field.name] || "[]") : visible(field, values) ? values[field.name] ?? "" : "";
    try {
      const payload = JSON.stringify(body);
      if (submission.current?.payload !== payload) submission.current = { payload, id: randomUUID() };
      const response = await api.submitNativeAction({ ...request, values: body, submissionId: submission.current.id }); setResult(response); setValues({}); setRows({}); setDirty(false);
      if (draftKey) { try { await removeFormDraft(draftKey); } catch { setDraftMessage("Submitted successfully. The saved local draft could not be cleared; discard it if offered again."); } }
    }
    catch (cause) { if (cause instanceof api.ApiError && cause.status === 401) onError(cause); if (!(cause instanceof api.ApiError) || cause.status >= 500 || cause.status === 409) setUncertain(true); setError(cause instanceof Error ? cause.message : "Unable to submit this form."); }
    finally { submitting.current = false; setBusy(false); onBusyChange(false); }
  }
  function fields(items: NativeActionField[], current: Record<string, string>, groupId?: string, key?: number) {
    const shown = items.filter(field => field.type !== "hidden" && visible(field, current));
    if (organizationAccess) return shown.map(field => <View key={field.name} style={s.accessFieldCard}>
      <View style={s.accessFieldHeading}><IconTile name={field.type === "multiselect" ? "eye-off" : "key"} size={15} /><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={styles.label}>{field.label}</Text><Text style={s.accessOptionHint}>{field.type === "multiselect" ? "Choose which workspace sections this role cannot open." : "Choose the default or an explicit access override."}</Text></View></View>
      <FormField field={field} values={current} value={current[field.name] ?? ""} change={value => update(field, value, groupId, key)} disabled={busy || !!savedDraft} accessCard />
    </View>);
    const pairs = [];
    for (let index = 0; index < shown.length;) {
      const count = shown[index].type === "signature" || shown[index + 1]?.type === "signature" ? 1 : 2;
      const pair = shown.slice(index, index + count);
      index += count;
      pairs.push(<FormColumns key={pair[0].name}>{pair.map(field => {
        const value = current[field.name] ?? "";
        const change = (selected: string) => update(field, selected, groupId, key);
        const disabled = busy || !!savedDraft;
        if (field.type === "select" && field.searchable) {
          return <Choice key={field.name} field={field} value={value} change={change} disabled={disabled}
            searchOptions={async search => {
              const form = await api.getNativeAction({ kind, path, actionId, recordId, search });
              return form.groups.flatMap(item => item.fields).find(item => item.name === field.name)?.options ?? [];
            }}
            rememberOption={option => setDefinition(form => form && ({
              ...form, groups: form.groups.map(item => ({
                ...item, fields: item.fields.map(candidate => candidate.name === field.name
                  ? { ...candidate, options: [option] } : candidate),
              })),
            }))} />;
        }
        return <FormField key={field.name} field={field} values={current} value={value} change={change} disabled={disabled} />;
      })}</FormColumns>);
    }
    return pairs;
  }
  const group = definition?.groups[step];
  return <Modal visible animationType="slide" onRequestClose={leave}><SafeAreaView style={{ flex: 1, backgroundColor: "#f3f6f3" }}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View style={{ paddingHorizontal: 20, paddingVertical: 8 }}><Button label={result ? "Done" : "Back to workspace"} icon="arrow-left" secondary disabled={busy} onPress={leave} /></View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: "100%", maxWidth: 760, alignSelf: "center", padding: 20, paddingBottom: 48, gap: 18 }}>
      <IconTile name={definition?.destructive ? "alert-triangle" : "edit-3"} /><Text accessibilityRole="header" style={styles.title}>{definition?.title ?? "Loading form"}</Text>
      {loading ? <ActivityIndicator accessibilityLabel="Loading form" color="#14634e" /> : null}
      {draftMessage ? <Text accessibilityLiveRegion="polite" style={styles.subtitle}>{draftMessage}</Text> : null}
      {savedDraft && definition ? <View style={styles.card}><Text style={styles.cardTitle}>Unfinished form found</Text><Text style={styles.subtitle}>Restore your saved entries. Review them before submitting; passwords, signatures and consent are never restored.</Text>
        <Button label="Restore saved draft" secondary disabled={busy || savedDraft.version !== formDraftVersion(definition)} onPress={() => {
          setValues(current => ({ ...current, ...savedDraft.values }));
          setRows(Object.fromEntries(definition.groups.filter(group => group.repeat).map(group => [group.id, (savedDraft.rows[group.id] ?? []).map(row => ({ key: ++rowId.current, values: { ...defaults(group.fields), ...row.values } }))])));
          setSavedDraft(null); setDirty(true); setStep(0); setDraftMessage("Draft restored. Review all sections before submitting.");
        }} />
        {savedDraft.version !== formDraftVersion(definition) ? <Text style={styles.error}>The record changed after this draft was saved. Discard the old draft and use the latest details.</Text> : null}
        <Button label="Discard saved draft" secondary disabled={busy} onPress={() => { if (draftKey) void removeFormDraft(draftKey).then(() => setSavedDraft(null)).catch(() => setDraftMessage("Unable to discard the saved draft.")); }} />
      </View> : null}
      {error ? <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text>{!definition ? <Button label="Try again" onPress={() => { setLoading(true); setError(""); setRevision(value => value + 1); }} /> : <Text style={styles.subtitle}>If the connection failed during submission, check the workspace for the result before submitting again.</Text>}{uncertain ? <Button label="Save draft and check workspace" secondary onPress={() => void persistDraft().then(() => close(true)).catch(() => setDraftMessage("Could not save the draft. Keep this form open or use Back to discard it explicitly."))} /> : null}</View> : null}
      {result ? <View style={styles.card}><IconTile name="check-circle" /><Text accessibilityRole="alert" style={styles.cardTitle}>{result.message}</Text>{result.accessCode ? <><Text style={styles.label}>Guest access code · shown once</Text><Text selectable style={styles.subtitle}>{reveal ? result.accessCode : "••••••••••••••••"}</Text><Button label={reveal ? "Hide access code" : "Reveal access code"} icon={reveal ? "eye-off" : "eye"} secondary onPress={() => setReveal(value => !value)} /><Button label="Share guest access privately" icon="share-2" onPress={() => void Share.share({ message: `EstateDesk guest stay access\nAccess code: ${result.accessCode}\nOpen the EstateDesk app, choose “Guest stay access”, then enter this code. Access starts at check-in and ends at checkout.` }).catch(onError)} /></> : null}{result.credentials ? <><Text style={styles.label}>Created account</Text><Text selectable style={styles.subtitle}>{result.credentials.fullName} · {result.credentials.username}</Text><Text style={styles.subtitle}>Share the setup link privately. It expires in one hour and can be used once.</Text><Button label="Share account details" icon="share-2" onPress={() => { const account = result.credentials!; void Share.share({ message: `${account.fullName}\nUsername: ${account.username}\nSet your password: ${account.setupUrl}\n${account.loginUrl}` }).catch(onError); }} /></> : null}{result.plainKey ? <><Text style={styles.label}>New API key · shown once</Text><Button label={reveal ? "Hide API key" : "Reveal API key"} icon={reveal ? "eye-off" : "eye"} secondary onPress={() => setReveal(value => !value)} />{reveal ? <Text selectable style={styles.subtitle}>{result.plainKey}</Text> : null}</> : null}{result.document ? <Button label="Save or share PDF" icon="file-text" secondary onPress={() => void api.shareActionDocument(result.document!).catch(onError)} /> : null}{result.file ? <Button label="Save or share export" icon="download" secondary onPress={() => void api.shareActionFile(result.file!).catch(onError)} /> : null}{result.allocationDraft ? <Button label="Share allocation confirmation" icon="share-2" secondary onPress={() => void Share.share({ title: result.allocationDraft!.subject, message: result.allocationDraft!.message }).catch(onError)} /> : null}<Button label="Return to workspace" onPress={() => close(true, !!result.contextChanged)} /></View> : definition ? <>
        <Text style={styles.subtitle}>{definition.description}</Text>
        {organizationAccess ? <View accessibilityLiveRegion="polite" style={s.stepCard}><IconTile name={group?.id === "views" ? "eye-off" : group?.id === "permissions" ? "key" : "check-circle"} size={17} /><View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text style={s.stepEyebrow}>ACCESS CONFIGURATION</Text><Text style={styles.cardTitle}>{group?.title ?? "Review and save"}</Text></View><Text style={s.stepCount}>{Math.min(step + 1, definition.groups.length + 1)} / {definition.groups.length + 1}</Text></View> : <Text accessibilityLiveRegion="polite" style={styles.label}>Step {Math.min(step + 1, definition.groups.length + 1)} of {definition.groups.length + 1} · {group?.title ?? "Review"}</Text>}
        {group ? <View style={{ gap: 16 }}><Text accessibilityRole="header" style={styles.cardTitle}>{group.title}</Text>{group.description ? <Text style={styles.subtitle}>{group.description}</Text> : null}
          {group.repeat ? <>{(rows[group.id] ?? []).map((row, index) => <View key={row.key} style={styles.card}><Text style={styles.cardTitle}>{group.title} · {index + 1}</Text>{fields(group.fields, row.values, group.id, row.key)}<Button label="Remove row" icon="trash-2" secondary disabled={busy || !!savedDraft} onPress={() => { setDirty(true); setRows(current => ({ ...current, [group.id]: current[group.id].filter(item => item.key !== row.key) })); }} /></View>)}<Button label="Add unit mix row" icon="plus" secondary disabled={busy || !!savedDraft} onPress={() => { const key = ++rowId.current; setDirty(true); setRows(current => ({ ...current, [group.id]: [...current[group.id], { key, values: defaults(group.fields) }] })); }} /></> : organizationAccess ? <View style={s.accessFieldGrid}>{fields(group.fields, values)}</View> : <View style={styles.card}>{fields(group.fields, values)}</View>}
        </View> : <>{definition.groups.map((item, index) => <View key={item.id} style={styles.card}><Text style={styles.cardTitle}>{item.title}</Text>{(item.repeat ? (rows[item.id] ?? []).map(row => row.values) : [values]).map((set, rowIndex) => <View key={rowIndex} style={{ gap: 10 }}>{item.fields.filter(field => field.type !== "hidden" && visible(field, set)).map(field => <View key={field.name} style={{ gap: 3 }}><Text style={styles.label}>{field.label}</Text><Text style={styles.subtitle}>{nativeFieldReview(field,set[field.name]??"")}</Text></View>)}</View>)}<Button label="Edit section" icon="edit-3" secondary disabled={busy} onPress={() => go(index)} /></View>)}</>}
        {vendorPayment ? <View style={styles.card}>
          <Text style={styles.label}>Balance after payment</Text>
          <Text accessibilityLiveRegion="polite" style={paymentError && paymentAmount ? styles.error : styles.cardTitle}>
            {paymentBalance ?? (paymentAmount ? paymentError : "Enter a payment amount")}
          </Text>
        </View> : null}
        <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>{step > 0 ? <Button label="Previous" icon="arrow-left" secondary disabled={busy} onPress={() => go(step - 1)} /> : null}{group ? <Button label="Continue" icon="arrow-right" disabled={busy || !!savedDraft || !!paymentError} onPress={() => { const message = groupError(step); if (message) setError(message); else go(step + 1); }} /> : <Button label={busy ? "Submitting…" : definition.submitLabel} icon={definition.destructive ? "trash-2" : "check-circle"} disabled={busy || !!savedDraft || uncertain} onPress={() => Alert.alert(definition.title, definition.confirmation, [{ text: "Cancel", style: "cancel" }, { text: definition.submitLabel, style: definition.destructive ? "destructive" : "default", onPress: () => void submit() }])} />}</View>
      </> : null}
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView></Modal>;
}

const s = StyleSheet.create({
  stepCard: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "#dce6df", backgroundColor: "#ffffff" },
  stepEyebrow: { color: "#718278", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  stepCount: { color: "#14634e", fontSize: 13, fontWeight: "800" },
  accessFieldGrid: { gap: 12 },
  accessFieldCard: { gap: 13, padding: 14, borderWidth: 1, borderColor: "#dce6df", borderRadius: 18, backgroundColor: "#ffffff" },
  accessFieldHeading: { flexDirection: "row", alignItems: "center", gap: 11 },
  accessOptions: { gap: 8 },
  accessOption: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderWidth: 1, borderColor: "#e1e9e3", borderRadius: 14, backgroundColor: "#f9fbf9" },
  accessOptionSelected: { borderColor: "#e9d8b8", backgroundColor: "#fff9ed" },
  accessOptionIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: "#e9f2eb" },
  accessOptionIconSelected: { backgroundColor: "#f8ecd6" },
  accessOptionHint: { color: "#718278", fontSize: 11, lineHeight: 16 },
});
