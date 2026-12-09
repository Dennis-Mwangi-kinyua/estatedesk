import { productUpdatesSchema } from "@estatedesk/contracts/mobile";
import { mobileImportResultSchema, mobileImportTemplateSchema } from "@estatedesk/contracts/mobile";
import { storeRenewedSession } from "./session-renewal";
import { mobileSecurityActivitySchema } from "@estatedesk/contracts/mobile";
import { todaySummarySchema } from "@estatedesk/contracts/mobile";
import { mobileAccountDeletionSchema } from "@estatedesk/contracts/mobile";
import { ApiError, readMobileResponse } from "./http-response";
import { reportExportSchema, type ReportFilters } from "@estatedesk/contracts/mobile";
import { WORKFLOW_PROTOCOL_VERSION } from "@estatedesk/contracts/mobile";
import { nativeWorkspacePageSchema, nativeLegalSchema, nativeGuestStaySchema, nativeVacancyListSchema, nativeVacancyDetailSchema, nativeVacancyInquirySchema, type NativeVacancyInquiry } from "@estatedesk/contracts/mobile";
import { nativeActionDefinitionSchema, nativeActionResultSchema, type NativeActionRequest } from "@estatedesk/contracts/mobile";
export { ApiError } from "./http-response";
import { mobileRewardsSchema, mobileSecuritySchema, mobileTenantInspectionsSchema, mobileLeaseSigningSchema, type MobileLeaseSigningInput, type MobileSecurityInput, type MobileMoveOutInput } from "@estatedesk/contracts/mobile";
import { mobileProfileSchema, type MobileProfileInput, mobileCommunitySchema, mobileExpendituresSchema, type MobileExpenditureInput } from "@estatedesk/contracts/mobile";
import { File, Directory, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { clearDrafts } from "./drafts";
import { clearFormDrafts } from "./form-drafts";
import { attachmentForm, clearEvidenceCache, type Photo } from "./photos";
import { tenantDocumentPath, mobileDocumentsSchema, mobilePaymentReviewSchema, mobileInspectionsSchema, mobileVisitorsSchema, mobileVisitorResultSchema, type MobileVisitorInput } from "@estatedesk/contracts/mobile";
import * as SecureStore from "expo-secure-store";
import { clearSessionCookie, readSessionCookie, saveSessionCookie } from "./session-storage";
import { createRequestCoalescer } from "./request-coalescer";
import {
  mobileWorkspaceDashboardSchema, type MobileWorkspaceKind,
  mobileBillsSchema,
  mobileLoginResponseSchema,
  mobileSessionSchema,
  mobileMembershipsSchema, mobileIssuesSchema, mobileMetersSchema, mobilePaymentMethodsSchema, mobileNotificationsSchema,
  type MobilePaymentInput,
  mobilePaymentHistorySchema,
  mobileLeasesSchema, mobileMoveOutsSchema, mobileWorkOrdersSchema, mobilePortfolioSchema,
  type MobileWorkOrderInput,
} from "@estatedesk/contracts/mobile";

const SUPPORT_KEY = "estatedesk.support";
const VAULT_KEY = "estatedesk.vault";
const PROFILE_KEY = "estatedesk.profile";
const GUEST_KEY = "estatedesk.guest-stay";
const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
const reads = createRequestCoalescer();

export function invalidateWorkspaceReads() { reads.clear(); }

function baseUrl() {
  if (!configuredUrl) throw new Error("Set EXPO_PUBLIC_API_URL before starting the app.");
  const url = new URL(configuredUrl);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("EXPO_PUBLIC_API_URL must be a server origin without a path or credentials.");
  }
  if (url.protocol !== "https:" && !(__DEV__ && url.protocol === "http:")) {
    throw new Error("The app requires an HTTPS server.");
  }
  return url.origin;
}


export function systemStatusUrl() {
  return new URL("/status", baseUrl()).href;
}

async function request(path: string, options: { method?: string; body?: unknown; form?: FormData; anonymous?: boolean; guestToken?: string } = {}) {
  const origin = baseUrl();
  const sessionCookie = options.anonymous ? null : await readSessionCookie();
  const [vaultCookie, supportCookie] = sessionCookie ? await Promise.all([
    /^\/workspace\/(screen|action)(\?|$)/.test(path) ? SecureStore.getItemAsync(VAULT_KEY) : null,
    SecureStore.getItemAsync(SUPPORT_KEY),
  ]) : [null, null];
  const cookie = [sessionCookie, vaultCookie, supportCookie].filter(Boolean).join("; ") || null;
  const send = () => sendRequest(origin, cookie, path, options);
  if (!options.method || options.method === "GET") {
    const pathname = path.split("?")[0];
    const publicRead = pathname === "/legal" || pathname === "/vacancies" || pathname.startsWith("/vacancies/");
    const cacheForMs = publicRead ? 60_000 : sessionCookie && pathname === "/workspace" && !supportCookie ? 15_000 : 0;
    return reads.run(JSON.stringify([origin, cookie, options.guestToken, path]), send, cacheForMs);
  }
  // Any mutation may change the organization, identity, or the records shown.
  reads.clear();
  return send().finally(() => reads.clear());
}

async function sendRequest(origin: string, cookie: string | null, path: string, options: { method?: string; body?: unknown; form?: FormData; anonymous?: boolean; guestToken?: string }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${origin}/api/mobile${path}`, {
      method: options.method ?? "GET",
      // Native cookie jars must not silently reuse a different account.
      credentials: "omit",
      headers: {
        Accept: "application/json",
        ...(options.form ? {} : { "Content-Type": "application/json" }),
        "X-EstateDesk-Client": "native",
        "X-EstateDesk-Capabilities": "2026-10-18",
        "X-EstateDesk-Signatures": "image-v1",
        "X-EstateDesk-Forms": "2026-11-09",
        ...(options.guestToken ? { "X-EstateDesk-Guest-Token": options.guestToken } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: options.form ?? (options.body ? JSON.stringify(options.body) : undefined),
      signal: controller.signal,
    });
    return await readMobileResponse(response);
  } catch (error) {
    if (error instanceof ApiError) {
      if ([401, 403].includes(error.status)) reads.clear();
      if (error.status === 401 && !options.anonymous) {
        await clearDrafts(); await clearDocumentCache(); await SecureStore.deleteItemAsync(SUPPORT_KEY); await SecureStore.deleteItemAsync(VAULT_KEY); await SecureStore.deleteItemAsync(PROFILE_KEY); await clearSessionCookie();
      }
      throw error;
    }
    throw new Error("Unable to reach EstateDesk. Check your connection and try again.");
  } finally { clearTimeout(timeout); }
}

export async function signIn(email: string, password: string, authenticatorCode?: string) {
  const result = mobileLoginResponseSchema.parse(await request("/login", {
    method: "POST", body: { email, password, authenticatorCode }, anonymous: true,
  }));
  await Promise.all([
    clearDrafts(), clearDocumentCache(), clearSessionCookie(),
    SecureStore.deleteItemAsync(SUPPORT_KEY), SecureStore.deleteItemAsync(VAULT_KEY), SecureStore.deleteItemAsync(PROFILE_KEY),
  ]);
  await saveSessionCookie(result.sessionCookie);
}
export async function requestPasswordReset(email: string) {
  return request("/account/recovery", { method: "POST", body: { action: "request", email }, anonymous: true }) as Promise<{ ok: true; message: string }>;
}
export async function resetPassword(linkOrToken: string, password: string, confirmPassword: string) {
  const token = linkOrToken.startsWith("http")
    ? new URL(linkOrToken).searchParams.get("token") ?? ""
    : linkOrToken;
  if (!token) throw new Error("That reset link does not contain a valid token.");
  return request("/account/recovery", { method: "POST", body: { action: "reset", token, password, confirmPassword }, anonymous: true }) as Promise<{ ok: true; message: string }>;
}

export async function hasSavedSession() {
  return Boolean(await readSessionCookie());
}
export async function getSession() {
  const session = mobileSessionSchema.parse(await request("/session"));
  // A fresh session may reflect an organization change made in the web view.
  reads.clear();
  await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(session), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return session;
}
export async function getCachedSession() {
  const raw = await SecureStore.getItemAsync(PROFILE_KEY);
  let cached: unknown;
  try { cached = raw ? JSON.parse(raw) : null; } catch { return null; }
  const result = mobileSessionSchema.safeParse(cached);
  return result?.success && result.data.userId && !result.data.requiresAccountSetup ? result.data : null;
}
export async function getBills() { return mobileBillsSchema.parse(await request("/tenant/bills")); }
export async function getWorkspaceDashboard(kind: MobileWorkspaceKind, section = "summary") {
  return mobileWorkspaceDashboardSchema.parse(await request(`/workspace?kind=${kind}&section=${section}`));
}
export async function getNativeWorkspace(kind: MobileWorkspaceKind, path: string, q = "", page = 1, recordId?: string, organization?: string, reportFilters?: ReportFilters) {
  const reportQuery = reportFilters ? `&${new URLSearchParams(Object.entries(reportFilters).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))}` : "";
  const query = `kind=${kind}&path=${encodeURIComponent(path)}&q=${encodeURIComponent(q)}&page=${page}${recordId ? `&recordId=${encodeURIComponent(recordId)}` : ""}${organization ? `&organization=${encodeURIComponent(organization)}` : ""}`;
  return nativeWorkspacePageSchema.parse(await request(`/workspace/screen?${query}${reportQuery}`));
}
export async function getLegal(kind: "terms" | "privacy") {
  return nativeLegalSchema.parse(await request(`/legal?kind=${kind}`));
}
export async function signInGuestStay(code: string) {
  const result = await request("/guest/session", { method: "POST", body: { code: code.trim() }, anonymous: true }) as { ok: true; guestToken: string };
  if (!/^[A-Za-z0-9_-]{43}$/.test(result.guestToken)) throw new Error("Invalid guest access response.");
  await SecureStore.setItemAsync(GUEST_KEY, result.guestToken, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  reads.clear();
  return getGuestStay();
}
export async function getGuestStay() {
  const guestToken = await SecureStore.getItemAsync(GUEST_KEY);
  if (!guestToken) throw new Error("Enter your guest access code to continue.");
  try { return nativeGuestStaySchema.parse(await request("/guest/session", { anonymous: true, guestToken })); }
  catch (error) { if (error instanceof ApiError && error.status === 401) await SecureStore.deleteItemAsync(GUEST_KEY); throw error; }
}
export async function submitGuestStayRequest(message: string) {
  const guestToken = await SecureStore.getItemAsync(GUEST_KEY);
  if (!guestToken) throw new Error("Your guest access has expired. Enter your code again.");
  return request("/guest/requests", { method: "POST", body: { message }, anonymous: true, guestToken }) as Promise<{ ok: true; message: string }>;
}
export async function signOutGuestStay() { reads.clear(); await SecureStore.deleteItemAsync(GUEST_KEY); }
export async function getNativeVacancies(q = "", location = "", page = 1) {
  const query = `q=${encodeURIComponent(q)}&location=${encodeURIComponent(location)}&page=${page}`;
  return nativeVacancyListSchema.parse(await request(`/vacancies?${query}`, { anonymous: true }));
}
export async function getNativeVacancy(slug: string) {
  return nativeVacancyDetailSchema.parse(await request(`/vacancies/${encodeURIComponent(slug)}`, { anonymous: true }));
}
export async function sendNativeVacancyInquiry(slug: string, input: NativeVacancyInquiry) {
  const values = nativeVacancyInquirySchema.parse(input);
  return request(`/vacancies/${encodeURIComponent(slug)}/inquiries`, { method: "POST", body: values, anonymous: true }) as Promise<{ ok: true; message: string }>;
}
export async function getHelp(q = "", page = 1) {
  return nativeWorkspacePageSchema.parse(await request(`/help?q=${encodeURIComponent(q)}&page=${page}`));
}
async function ensureWorkflowBackend() {
  const capabilities = await request("/capabilities") as { workflowVersion?: number };
  if (capabilities.workflowVersion !== WORKFLOW_PROTOCOL_VERSION) throw new ApiError("The app and server need matching updates before you can submit this workflow.", 426);
}
export async function getNativeAction(input: Omit<NativeActionRequest, "values">) {
  await ensureWorkflowBackend();
  const query = Object.entries(input).filter(([, value]) => value !== undefined).map(([key, value]) => `${key}=${encodeURIComponent(value!)}`).join("&");
  return nativeActionDefinitionSchema.parse(await request(`/workspace/action?${query}`));
}
export async function submitNativeAction(input: NativeActionRequest) {
  await ensureWorkflowBackend();
  const result = nativeActionResultSchema.parse(await request("/workspace/action", { method: "POST", body: input }));
  if (result.contextChanged) {
    reads.clear(); await clearDrafts(); await clearDocumentCache(); await SecureStore.deleteItemAsync(PROFILE_KEY);
    if (result.sessionCookie) await saveSessionCookie(result.sessionCookie);
    if (result.supportCookie) await SecureStore.setItemAsync(SUPPORT_KEY, result.supportCookie, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    else await SecureStore.deleteItemAsync(SUPPORT_KEY);
  }
  if (result.vaultCookie) await SecureStore.setItemAsync(VAULT_KEY, result.vaultCookie, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return result;
}
export async function shareActionDocument(document: { filename: string; content: string }) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(document.content) || document.content.length > 36_000_000) throw new Error("Invalid document.");
  const bytes = Uint8Array.from(atob(document.content), character => character.charCodeAt(0));
  if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("The document is not a PDF.");
  documentsDirectory().create({ intermediates: true, idempotent: true });
  const name = document.filename.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^\.+/, "") || "document.pdf";
  const file = new File(documentsDirectory(), name);
  file.write(bytes);
  if (!await Sharing.isAvailableAsync()) throw new Error("Sharing is unavailable on this device.");
  await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
}
export async function shareActionFile(attachment: { filename: string; content: string; mimeType: "application/zip" }) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(attachment.content) || attachment.content.length > 36_000_000) throw new Error("Invalid export file.");
  const bytes = Uint8Array.from(atob(attachment.content), character => character.charCodeAt(0));
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("The export is not a ZIP archive.");
  documentsDirectory().create({ intermediates: true, idempotent: true });
  const name = attachment.filename.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^\.+/, "") || "export.zip";
  const file = new File(documentsDirectory(), name);
  file.write(bytes);
  if (!await Sharing.isAvailableAsync()) throw new Error("Sharing is unavailable on this device.");
  await Sharing.shareAsync(file.uri, { mimeType: attachment.mimeType, UTI: "public.zip-archive" });
}
export async function getMemberships() { return mobileMembershipsSchema.parse(await request("/memberships")); }
export async function switchMembership(membershipId: string) {
  const result = await request("/memberships", { method: "POST", body: { membershipId } });
  await clearDocumentCache(); await SecureStore.deleteItemAsync(SUPPORT_KEY); await SecureStore.deleteItemAsync(VAULT_KEY); await SecureStore.deleteItemAsync(PROFILE_KEY);
  return result;
}
export async function completeSetup(body: { currentPassword: string; newPassword: string; confirmPassword: string; acceptedTerms: true }) {
  const result = await request("/account/setup", { method: "POST", body });
  await saveSecuritySession(result, "Account setup completed. Sign in again to continue.");
}
export async function getIssues() { return mobileIssuesSchema.parse(await request("/tenant/issues")); }
export async function submitIssue(body: { unitId: string; title: string; description: string; priority: string }, photo?: Photo | null) { return request("/tenant/issues", { method: "POST", form: attachmentForm(body, photo ? { photo } : {}) }); }
export async function getMeters() { return mobileMetersSchema.parse(await request("/caretaker/meters")); }
export async function submitReading(body: object, photos: Record<string, Photo> = {}, clientId?: string) { return request("/caretaker/meters", { method: "POST", form: attachmentForm(body, photos, clientId) }); }
export async function getPaymentMethods() { return mobilePaymentMethodsSchema.parse(await request("/tenant/payments")); }
export async function getPaymentHistory() { return mobilePaymentHistorySchema.parse(await request("/tenant/payments/history")); }
export async function submitPayment(body: MobilePaymentInput) { return request("/tenant/payments", { method: "POST", body }); }
export async function getNotifications() { return mobileNotificationsSchema.parse(await request("/notifications")); }
export async function readNotification(id: string) { return request("/notifications", { method: "POST", body: { id } }); }
export async function registerPush(token: string, platform: "ios" | "android") { return request("/push", { method: "POST", body: { token, platform } }); }
export async function disablePush() { return request("/push", { method: "DELETE" }); }
export async function getLeases() { return mobileLeasesSchema.parse(await request("/tenant/leases")); }
export async function getMoveOuts() { return mobileMoveOutsSchema.parse(await request("/tenant/move-outs")); }
export async function getWorkOrders() { return mobileWorkOrdersSchema.parse(await request("/caretaker/issues")); }
export async function updateWorkOrder(body: MobileWorkOrderInput, photo?: Photo | null) { return request("/caretaker/issues", { method: "POST", form: attachmentForm(body, photo ? { photo } : {}) }); }
export async function getPortfolio(q = "", status = "ALL", page = 1) {
  const query = new URLSearchParams({ q, status, page: String(page) });
  return mobilePortfolioSchema.parse(await request(`/org/units?${query}`));
}

export async function signOut() {
  // Retain credentials if revocation fails so the user can retry. Do not claim
  // a server session was revoked while the device is offline.
  await request("/logout", { method: "POST" });
  await clearDrafts();
  await clearDocumentCache();
  await SecureStore.deleteItemAsync(SUPPORT_KEY); await SecureStore.deleteItemAsync(VAULT_KEY); await SecureStore.deleteItemAsync(PROFILE_KEY);
  await clearSessionCookie();
}

export function backendOrigin() { return baseUrl(); }
export async function getRewards() { return mobileRewardsSchema.parse(await request("/tenant/rewards")); }
export async function confirmIssue(issueId: string, reportId: string, tenantFeedback: string) { await request("/tenant/issues/confirm", { method: "POST", body: { issueId, reportId, tenantFeedback } }); }
export async function requestReward(rewardId: string) { await request("/tenant/rewards", { method: "POST", body: { rewardId } }); }
export async function getSecurity() { return mobileSecuritySchema.parse(await request("/security")); }
async function saveSecuritySession(result: unknown, failureMessage?: string) {
  reads.clear();
  await storeRenewedSession(result, {
    save: saveSessionCookie,
    clear: async () => { await Promise.allSettled([clearDrafts(), clearDocumentCache(), clearSessionCookie(), ...[SUPPORT_KEY, VAULT_KEY, PROFILE_KEY].map(key => SecureStore.deleteItemAsync(key))]); },
  }, failureMessage);
}
export async function updateSecurity(body: MobileSecurityInput) {
  const result = await request("/security", { method: "POST", body });
  if (body.action === "password") await saveSecuritySession(result);
}
export async function getSecurityActivity() { return mobileSecurityActivitySchema.parse(await request("/security/activity")); }
export async function updateMoveOut(body: MobileMoveOutInput) { await request("/tenant/move-outs", { method: "POST", body }); }
export async function getTenantInspections(page = 1) { return mobileTenantInspectionsSchema.parse(await request(`/tenant/inspections?page=${page}`)); }
export async function getLeaseSigning() { return mobileLeaseSigningSchema.parse(await request("/tenant/lease-signing")); }
export async function submitLeaseSignature(body: MobileLeaseSigningInput) { await request("/tenant/lease-signing", { method: "POST", body }); }
export async function openLeaseSigningDocument(id: string) { await downloadPdf(`/api/mobile/tenant/lease-signing/${encodeURIComponent(id)}/document`, `lease-to-sign-${id.replace(/[^a-zA-Z0-9-]/g, "")}`, true); }

export async function getDocuments() { return mobileDocumentsSchema.parse(await request("/tenant/documents")); }
export async function getReviewPayments(page = 1) { return mobilePaymentReviewSchema.parse(await request(`/org/payments?page=${page}`)); }
export async function reviewPayment(id: string, action: "verify" | "reject", note: string) { return request("/org/payments", { method: "POST", body: { id, action, note } }); }
export async function getInspections() { return mobileInspectionsSchema.parse(await request("/caretaker/inspections")); }
export async function submitInspection(body: object, photos: Record<string, Photo> = {}, clientId?: string) { return request("/caretaker/inspections", { method: "POST", form: attachmentForm(body, photos, clientId) }); }
export async function getVisitors() { return mobileVisitorsSchema.parse(await request("/tenant/visitors")); }
export async function visitorAction(body: MobileVisitorInput) {
  return mobileVisitorResultSchema.parse(await request(body.action === "verify" || body.action === "admit" ? "/gate/visitors" : "/tenant/visitors", { method: "POST", body }));
}
const documentsDirectory = () => new Directory(Paths.cache, "estatedesk-documents");
export async function clearDocumentCache() { const dir = documentsDirectory(); if (dir.exists) dir.delete(); clearEvidenceCache(); await clearFormDrafts(); }
export async function openDocument(kind: "receipt" | "lease", id: string, share: boolean) {
  return downloadPdf(`/api/mobile/tenant/documents/${kind}/${encodeURIComponent(id)}`, `${kind}-${id.replace(/[^a-zA-Z0-9-]/g, "")}`, share);
}
export async function shareTenantDocument(url: string) {
  const path = tenantDocumentPath(url, baseUrl());
  if (!path) throw new Error("This document link is unavailable.");
  return downloadPdf(path, "tenant-document", true);
}
export async function shareOrganizationInspection(id: string) {
  return downloadPdf(`/api/mobile/org/inspections/${encodeURIComponent(id)}/report`, `inspection-${id.replace(/[^a-zA-Z0-9-]/g, "")}`, true);
}
async function downloadPdf(path: string, filename: string, share: boolean) {
  const cookie = await readSessionCookie();
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${baseUrl()}${path}`, { credentials: "omit", redirect: "error", headers: { "X-EstateDesk-Client": "native", ...(cookie ? { Cookie: cookie } : {}) }, signal: controller.signal });
    if (!response.ok) {
      if (response.status === 401) { await clearDrafts(); await clearDocumentCache(); await SecureStore.deleteItemAsync(SUPPORT_KEY); await SecureStore.deleteItemAsync(VAULT_KEY); await SecureStore.deleteItemAsync(PROFILE_KEY); await clearSessionCookie(); }
      throw new ApiError("Unable to download this document. Refresh and try again.", response.status);
    }
    if (!response.headers.get("content-type")?.includes("application/pdf")) throw new Error("The server did not return a PDF.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > 25 * 1024 * 1024 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("Invalid document.");
    documentsDirectory().create({ intermediates: true, idempotent: true });
    const file = new File(documentsDirectory(), `${filename}.pdf`);
    file.write(bytes);
    if (share) { if (!await Sharing.isAvailableAsync()) throw new Error("File sharing is unavailable on this device."); await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" }); }
    else { if (!await file.canPreview({ mimeType: "application/pdf" })) throw new Error("No PDF viewer is installed. Use Share PDF to save or open it."); await file.preview({ mimeType: "application/pdf" }); }
  } finally { clearTimeout(timeout); }
}

export async function getCommunity() { return mobileCommunitySchema.parse(await request("/tenant/community")); }
export async function readCommunity(id: string) { return request("/tenant/community", { method: "POST", body: { id } }); }
export async function getExpenditures(page = 1) { return mobileExpendituresSchema.parse(await request(`/tenant/expenditures?page=${page}`)); }
export async function createExpenditure(body: MobileExpenditureInput) { return request("/tenant/expenditures", { method: "POST", body }); }
export async function getProfile() { return mobileProfileSchema.parse(await request("/tenant/profile")); }
export async function updateProfilePicture(photo: Photo) { return request("/profile-picture", { method: "POST", form: attachmentForm({}, { photo }) }); }
export async function deleteProfilePicture() { return request("/profile-picture", { method: "DELETE" }); }
export async function getInspectionPhoto(inspectionId: string, assetId: string) {
  const result = await request(`/tenant/inspections/${encodeURIComponent(inspectionId)}/photos/${encodeURIComponent(assetId)}`) as { dataUri?: unknown };
  if (typeof result.dataUri !== "string" || result.dataUri.length > 2800000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(result.dataUri)) throw new Error("This inspection photo could not be displayed.");
  return result.dataUri;
}
export async function updateProfile(body: MobileProfileInput) { return request("/tenant/profile", { method: "POST", body }); }

export async function exportPlatformReport(filters: ReportFilters, format: "pdf" | "csv") {
  const query = new URLSearchParams(Object.entries({ ...filters, format }).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]));
  const file = reportExportSchema.parse(await request(`/workspace/reports/export?${query}`));
  if (file.mimeType === "application/pdf") return shareActionDocument(file);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(file.content)) throw new Error("Invalid CSV export.");
  const bytes = Uint8Array.from(atob(file.content), character => character.charCodeAt(0));
  const name = file.filename.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^\.+/, "") || "report.csv";
  documentsDirectory().create({ intermediates: true, idempotent: true });
  const output = new File(documentsDirectory(), name); output.write(bytes);
  if (!await Sharing.isAvailableAsync()) throw new Error("Sharing is unavailable on this device.");
  await Sharing.shareAsync(output.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text" });
}

export async function getAccountDeletion(){return mobileAccountDeletionSchema.parse(await request("/account/deletion"));}
export async function updateAccountDeletion(body:{action:"request"|"withdraw";confirmation?:string;reason?:string}){return request("/account/deletion",{method:"POST",body});}

export async function reportNativeDiagnostic(body:{eventId:string;fingerprint:string;platform:"ios"|"android";version:string;kind:"react-render"}){if(await hasSavedSession())await request("/diagnostics",{method:"POST",body});}

export async function getToday() { return todaySummarySchema.parse(await request("/today")); }

export async function getImportTemplate(kind: import("@estatedesk/contracts/mobile").MobileImportKind) {
  return mobileImportTemplateSchema.parse(await request(`/imports?kind=${kind}`));
}
export async function runImport(input: import("@estatedesk/contracts/mobile").MobileImportRequest) {
  return mobileImportResultSchema.parse(await request("/imports", { method: "POST", body: input }));
}

export async function updateProviderJob(jobId: string, operation: "accept" | "decline" | "submit", completionNotes?: string) {
  await request("/provider/jobs", { method: "POST", body: { jobId, operation, ...(operation === "submit" ? { completionNotes } : {}) } });
}


export async function getProductUpdates() {
  return productUpdatesSchema.parse(await request("/product-updates")).updates;
}

export async function markProductUpdatesRead(ids: string[]) {
  await request("/product-updates", { method: "POST", body: { ids } });
}
