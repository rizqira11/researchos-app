"use client";

import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import React, { useState } from "react";
import { Field, Panel, PrimaryButton, inputClassName } from "@/components/ui/primitives";

function safeTarget(next: string): string {
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/";
}

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const fullName = String(form.get("fullName") || "").trim();

    setBusy(true);
    setError(null);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register" ? { fullName, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        window.location.assign(safeTarget(next));
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(
        body?.error ||
          (mode === "register"
            ? "Gagal membuat akun. Coba lagi."
            : "Gagal masuk. Periksa email dan kata sandi.")
      );
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 text-[var(--fg)]">
      <Panel className="login-glass w-full max-w-sm p-7">
        <div className="mb-1 flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="brand-mark inline-flex h-8 w-8 shrink-0 items-center justify-center bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]"
          >
            R
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight leading-tight">
              ResearchOS
            </h1>
            <p className="text-xs text-[var(--fg-muted)]">
              Ruang kerja riset pribadi
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Mode akun"
          className="mb-5 mt-4 grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-medium transition ${
              mode === "login"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-medium transition ${
              mode === "register"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            Daftar Akun
          </button>
        </div>

        <form method="post" onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <Field id="fullName" label="Nama lengkap">
              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="Dr. Budi Santoso"
                className={inputClassName}
              />
            </Field>
          )}
          <Field id="email" label="Email">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              autoFocus={mode === "login"}
              maxLength={254}
              placeholder="nama@kampus.ac.id"
              className={inputClassName}
            />
          </Field>
          <Field
            id="password"
            label={mode === "register" ? "Kata sandi (min. 8 karakter)" : "Kata sandi"}
          >
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              required
              minLength={mode === "register" ? 8 : 1}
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
            {busy
              ? mode === "register"
                ? "Membuat akun..."
                : "Masuk..."
              : mode === "register"
                ? "Buat Akun Gratis"
                : "Masuk"}
          </PrimaryButton>
        </form>

        <p className="mt-4 text-center text-[11px] text-[var(--fg-muted)]">
          Setiap akun memiliki ruang kerja & database terpisah.
        </p>
        <LanguageSwitch className="mt-4" />
        <p className="mt-3 text-center text-[11px] text-[var(--fg-subtle)]">
          © 2026 Rizqi Ramadhan
        </p>
      </Panel>
    </main>
  );
}
