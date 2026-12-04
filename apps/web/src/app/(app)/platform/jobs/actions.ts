"use server";

import * as actions from "@/lib/cron/platform-job-actions";

export async function retryFailedNotificationAction(formData: FormData) {
  return actions.retryFailedNotificationAction(formData);
}
export async function retryAllFailedNotificationsAction(formData: FormData) {
  return actions.retryAllFailedNotificationsAction(formData);
}
export async function runNotificationsJobAction(formData: FormData) {
  return actions.runNotificationsJobAction(formData);
}
export async function runRetentionJobAction(formData: FormData) {
  return actions.runRetentionJobAction(formData);
}
export async function queueKraRetryAction(formData: FormData) {
  return actions.queueKraRetryAction(formData);
}
