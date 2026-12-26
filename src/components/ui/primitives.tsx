"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { CloseIcon } from "./icons";

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "panel rounded-lg",
        className
      )}
    >
      {children}
    </section>
  );
}

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
}) {
  const toneClasses = {
    neutral:
      "bg-[var(--surface-2)] text-[var(--fg-muted)]",
    accent:
      "bg-[var(--accent-soft)] text-[var(--accent-text)]",
    success:
      "bg-[var(--success-bg)] text-[var(--success-fg)]",
    warning:
      "bg-[var(--warning-bg)] text-[var(--warning-fg)]",
    danger:
      "bg-[var(--danger-bg)] text-[var(--danger-fg)]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border border-transparent sm:whitespace-nowrap",
        toneClasses[tone]
      )}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-current shrink-0"
      />
      <span>{label}</span>
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--fg-muted)]">
      Sample
    </span>
  );
}

export function statusTone(
  status: string
): "neutral" | "accent" | "success" | "warning" | "danger" {
  const s = status.toLowerCase();
  if (
    s.includes("published") ||
    s.includes("accepted") ||
    s.includes("completed") ||
    s.includes("granted") ||
    s.includes("verified") ||
    s === "done"
  ) {
    return "success";
  }
  if (
    s.includes("revision") ||
    s.includes("warning") ||
    s.includes("partially") ||
    s.includes("hold") ||
    s === "high"
  ) {
    return "warning";
  }
  if (s.includes("rejected") || s.includes("predatory") || s.includes("unverified")) {
    return "danger";
  }
  if (
    s.includes("submitted") ||
    s.includes("review") ||
    s.includes("progress") ||
    s.includes("active") ||
    s.includes("experiment") ||
    s.includes("writing")
  ) {
    return "accent";
  }
  return "neutral";
}

export function StateBlock({
  state,
  title,
  description,
  action,
  onRetry,
}: {
  state: "loading" | "empty" | "error";
  title: string;
  description: string;
  action?: React.ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div
      role={state === "error" ? "alert" : "status"}
      className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center"
    >
      <p className="text-sm font-semibold text-[var(--fg)]">{title}</p>
      <p className="mt-1.5 text-sm text-[var(--fg-muted)] max-w-md mx-auto">
        {description}
      </p>
      {state === "loading" && (
        <div className="mt-4 flex justify-center gap-2" aria-hidden="true">
          <span className="h-2 w-16 rounded bg-[var(--surface-2)]" />
          <span className="h-2 w-10 rounded bg-[var(--surface-2)]" />
        </div>
      )}
      {state === "error" && onRetry && (
        <div className="mt-4">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-medium text-[var(--fg)] hover:bg-[var(--border-subtle)]"
          >
            Retry request
          </button>
        </div>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center glass-scrim p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto glass-sheet">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 id="modal-title" className="text-base font-semibold text-[var(--fg)]">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{description}</p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex shrink-0 h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 btn-primary rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50",
        className
      )}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-50",
        className
      )}
    >
      {children}
    </button>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-[var(--fg)]">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-[var(--fg-muted)]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-[var(--danger-fg)]">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClassName =
  "w-full min-h-[44px] sm:min-h-[38px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:border-[var(--focus-ring)]";
