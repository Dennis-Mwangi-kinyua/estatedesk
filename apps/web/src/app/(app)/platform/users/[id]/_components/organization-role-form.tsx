"use client";

import { useActionState } from "react";
import { updateOrganizationMembership } from "../membership-actions";

export function OrganizationRoleForm({ userId, memberships, roles }: {
  userId: string;
  memberships: { value: string; label: string }[];
  roles: string[];
}) {
  const [state, action, pending] = useActionState(updateOrganizationMembership, {});

  if (!memberships.length) return null;
  return (
    <section aria-labelledby="organization-role-heading" className="mt-6 rounded-2xl border border-border bg-card p-4">
      <h2 id="organization-role-heading" className="font-semibold">Change organization role</h2>
      <p className="mt-1 text-sm text-muted-foreground">The selected membership keeps its scope. Its extra permissions are cleared and its sessions are signed out.</p>
      <form action={action} aria-busy={pending} className="mt-4 grid gap-3">
        <input type="hidden" name="userId" value={userId} />
        <label className="grid gap-1 text-sm">Membership
          <select name="membership" required defaultValue="" className="min-h-11 rounded-lg border px-3">
            <option value="" disabled>Choose an organization membership</option>
            {memberships.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">New role
          <select name="role" required defaultValue="" className="min-h-11 rounded-lg border px-3">
            <option value="" disabled>Choose a role</option>
            {roles.map(role => <option key={role} value={role}>{role.toLowerCase()}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Your current password
          <input type="password" name="currentPassword" autoComplete="current-password" required maxLength={1024} className="min-h-11 rounded-lg border px-3" />
        </label>
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        {state.message && <p role="status" className="text-sm">{state.message}</p>}
        <button type="submit" disabled={pending} className="min-h-11 justify-self-start rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {pending ? "Saving role…" : "Save role"}
        </button>
      </form>
    </section>
  );
}
