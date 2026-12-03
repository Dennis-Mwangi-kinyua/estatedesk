import type { ReactNode } from "react";

export function DesktopAuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
        <header className="px-5 pt-6 sm:px-6">
          <p className="text-sm font-semibold text-primary">EstateDesk</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
