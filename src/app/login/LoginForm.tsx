"use client";

import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import React, { useState } from "react";
import { Field, Panel, PrimaryButton, inputClassName } from "@/components/ui/primitives";

function safeTarget(next: string): string {
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/";
}

export function LoginForm({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.assign(safeTarget(next));
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error || "Could not sign in. Try again.");
    } catch {
      setError("No connection. Try again.");
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 text-[var(--fg)]">
      <Panel className="login-glass w-full max-w-sm p-7">
        <h1 className="text-lg font-semibold tracking-tight">ResearchOS</h1>
        <p className="mb-5 mt-1 text-sm text-[var(--fg-muted)]">Private workspace</p>
        <form method="post" onSubmit={handleSubmit} className="space-y-4">
          <input type="text" name="username" value="owner" autoComplete="username" readOnly hidden />
          <Field id="password" label="Password">
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              maxLength={256}
              className={inputClassName}
            />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-[var(--danger-fg)]">
              {error}
            </p>
          )}
          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? "Signing in..." : "Sign in"}
          </PrimaryButton>
        </form>
        <LanguageSwitch className="mt-5" />
      </Panel>
    </main>
  );
}
