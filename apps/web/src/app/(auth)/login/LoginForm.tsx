"use client";

import Link from "next/link";
import {
  memo,
  useActionState,
  useCallback,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import styles from "./login.module.css";
import type { LoginActionState } from "./actions";

type LoginActionHandler = (
  prevState: LoginActionState,
  formData: FormData,
) => Promise<LoginActionState>;

const initialState: LoginActionState = {
  success: false,
};

const InputShell = memo(function InputShell({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className={`${styles.field} group`}>
      {children}
    </div>
  );
});

export default function LoginForm({
  returnTo,
  loginAction,
  appSource,
}: {
  returnTo?: string;
  loginAction: LoginActionHandler;
  appSource?: "desktop" | "pwa";
}) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("");
  const isRedirecting = state.success && Boolean(state.redirectTo?.startsWith("/") && !state.redirectTo.startsWith("//"));
  const isBusy = isPending || isRedirecting;
  useEffect(() => {
    if (state.success && state.redirectTo?.startsWith("/") && !state.redirectTo.startsWith("//")) window.location.replace(state.redirectTo);
  }, [state.success, state.redirectTo]);

  const globalError = state?.error ?? null;

  const togglePassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  return (
    <>
      {isBusy && typeof document !== "undefined"
        ? createPortal(
        <div className={`${styles.loadingOverlay} px-5`} role="status" aria-live="polite" aria-atomic="true">
          <div className={`${styles.loadingCard} w-full max-w-[340px] rounded-3xl border border-border bg-card px-8 py-8 text-center shadow-[0_28px_90px_rgba(15,23,42,0.25)]`}>
            <div aria-hidden="true" className="relative mx-auto flex h-20 w-20 items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-slate-100" />
              <div className={`${styles.loadingRing} absolute inset-0 rounded-full border-[3px] border-transparent border-r-border border-t-foreground`} />
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <ShieldCheck className="h-6 w-6" strokeWidth={1.7} />
              </div>
            </div>
            <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-teal-700">Secure sign-in</p>
            <h3 className="mt-2 text-xl font-semibold tracking-tight text-foreground">{isRedirecting ? "Opening your workspace" : "Verifying details"}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{isRedirecting ? "You’re signed in. Your workspace is loading." : "Please wait while we securely log you in."}</p>
            <div aria-hidden="true" className="mt-6 h-1 overflow-hidden rounded-full bg-slate-100">
              <div className={`${styles.loadingProgress} h-full w-1/3 rounded-full bg-foreground`} />
            </div>
          </div>
        </div>,
          document.body,
        )
        : null}

      <div className={styles.form}>
        <form action={formAction} className="flex flex-col gap-4">
          {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-sm font-medium text-foreground">
              Email or username
            </label>

            <InputShell>
              <Mail className="h-4 w-4 shrink-0 text-muted-foreground transition group-focus-within:text-foreground" />

              <input
                id="email"
                name="email"
                value={identifier}
                onChange={event => setIdentifier(event.currentTarget.value)}
                type="text"
                autoComplete="username"
                placeholder="you@company.com or landlord01"
                disabled={isBusy}
                aria-invalid={Boolean(state.fieldErrors?.email?.length)}
                className={styles.input}
              />
            </InputShell>

            {state.fieldErrors?.email?.length ? (
              <p className="text-xs font-medium text-red-600 sm:text-sm">
                {state.fieldErrors.email[0]}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="text-sm font-medium text-foreground">
              Password
            </label>

            <InputShell>
              <LockKeyhole className="h-4 w-4 shrink-0 text-muted-foreground transition group-focus-within:text-foreground" />

              <input
                id="password"
                name="password"
                value={password}
                onChange={event => setPassword(event.currentTarget.value)}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                disabled={isBusy}
                aria-invalid={Boolean(state.fieldErrors?.password?.length)}
                className={styles.input}
              />

              <button
                type="button"
                onClick={togglePassword}
                disabled={isBusy}
                className={styles.passwordToggle}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </InputShell>

            {state.fieldErrors?.password?.length ? (
              <p className="text-xs font-medium text-red-600 sm:text-sm">
                {state.fieldErrors.password[0]}
              </p>
            ) : null}
          </div>

          {state.authenticatorRequired ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="authenticator-code">Authenticator or recovery code</label>
              <InputShell>
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <input id="authenticator-code" name="authenticatorCode" maxLength={32}
                  autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
                  disabled={isBusy} className={styles.input} required />
              </InputShell>
            </div>
          ) : null}

          {globalError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-5 text-red-700 sm:px-4 sm:py-3 sm:text-sm"
            >
              {globalError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isBusy}
            className={styles.submit}
          >
            <span>{isRedirecting ? "Opening workspace..." : isPending ? "Verifying..." : "Log in"}</span>
            {!isBusy ? <ArrowRight className="h-4 w-4" /> : null}
          </button>
          <Link
            href={appSource ? `/forgot-password?source=${appSource}` : "/forgot-password"}
            className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </form>

        {!appSource && (
          <div className={styles.formFooter}>
            <p className="text-sm text-muted-foreground">
              Need an account?
              <Link
                href="/register"
                className="ml-1.5 inline-flex min-h-11 items-center font-semibold text-foreground underline-offset-4 hover:underline"
              >
                Create one
              </Link>
            </p>
          </div>
        )}
      </div>
    </>
  );
}
