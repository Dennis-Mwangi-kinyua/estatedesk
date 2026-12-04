"use client";

import { useActionState } from "react";
import { authenticatorAction } from "./actions";

const inputClassName = "block w-full rounded-lg border border-border bg-background px-3 py-2";
const buttonClassName = "min-h-11 rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50";

export function AuthenticatorForm({ enabled }: { enabled: boolean }) {
  const [state, submit, pending] = useActionState(authenticatorAction, {});
  if (state.recoveryCodes) return (
    <section className="space-y-4 rounded-xl border border-border p-5">
      <h2 className="font-semibold">Save your recovery codes</h2>
      <p>Each code works once. Save them somewhere secure before leaving this page. Other devices have been signed out.</p>
      <ul className="grid gap-2 font-mono sm:grid-cols-2">
        {state.recoveryCodes.map(code => <li key={code}>{code}</li>)}
      </ul>
    </section>
  );

  const enrolled = enabled && !state.disabled;
  return (
    <form action={submit} className="space-y-4 rounded-xl border border-border p-5">
      {state.error && <p role="alert" className="text-destructive">{state.error}</p>}
      {state.disabled && <p role="status">Authenticator disabled. Other devices have been signed out.</p>}
      {state.setup ? <>
        <p>Add a time-based account in your authenticator app using this setup key. Then enter its six-digit code.</p>
        <p className="break-all font-mono font-semibold">{state.setup.secret}</p>
        <input type="hidden" name="token" value={state.setup.token} />
      </> : (
        <label className="block space-y-1">
          <span>Current password</span>
          <input className={inputClassName} name="password" type="password" autoComplete="current-password" maxLength={1024} required />
        </label>
      )}
      {(enrolled || state.setup) && (
        <label className="block space-y-1">
          <span>{enrolled ? "Authenticator or recovery code" : "Authenticator code"}</span>
          <input className={inputClassName} name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
            inputMode={enrolled ? "text" : "numeric"} maxLength={enrolled ? 32 : 6} required />
        </label>
      )}
      <button className={buttonClassName} type="submit" name="intent"
        value={state.setup ? "enable" : enrolled ? "disable" : "start"} disabled={pending}>
        {state.setup ? "Verify and enable" : enrolled ? "Disable authenticator" : "Set up authenticator"}
      </button>
    </form>
  );
}
