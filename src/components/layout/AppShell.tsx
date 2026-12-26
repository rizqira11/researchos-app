"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/components/providers";
import {
  AiLabIcon,
  AnalyticsIcon,
  BellIcon,
  ChevronIcon,
  CloseIcon,
  JournalIcon,
  ManuscriptIcon,
  MenuIcon,
  MoonIcon,
  OverviewIcon,
  PlusIcon,
  ProfileIcon,
  ResearchIcon,
  RoadmapIcon,
  SettingsIcon,
  SignOutIcon,
  SunIcon,
  WorksIcon,
} from "@/components/ui/icons";
import {
  Field,
  Modal,
  PrimaryButton,
  SecondaryButton,
  inputClassName,
} from "@/components/ui/primitives";
import { Refraction } from "@/components/ui/Refraction";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { t } from "@/lib/i18n";
import { cn, formatDate } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Core",
    items: [
      { href: "/", label: "Overview", icon: OverviewIcon, matchExact: true },
      { href: "/indexing", label: "Indexing Monitor", icon: AnalyticsIcon },
      { href: "/ai-lab", label: "AI Research Lab", icon: AiLabIcon },
      { href: "/radar", label: "Literature Radar", icon: JournalIcon },
      { href: "/trend-radar", label: "Trend Radar", icon: AnalyticsIcon },
      { href: "/graph", label: "Knowledge Graph", icon: RoadmapIcon },
    ],
  },
  {
    group: "My Research",
    items: [
      { href: "/research", label: "Research Projects", icon: ResearchIcon, matchExact: true },
      { href: "/research/datasets", label: "Datasets", icon: AnalyticsIcon },
      { href: "/research/experiments", label: "Experiments", icon: AiLabIcon },
    ],
  },
  {
    group: "Publications",
    items: [
      { href: "/publications", label: "Manuscripts", icon: ManuscriptIcon, matchExact: true },
      { href: "/studio", label: "Manuscript Studio", icon: ManuscriptIcon },
      { href: "/publications/submissions", label: "Submission Tracker", icon: RoadmapIcon },
      { href: "/journals", label: "Journal Finder", icon: JournalIcon, matchExact: true },
      { href: "/journals/compare", label: "Journal Compare", icon: JournalIcon },
      { href: "/journals/publishers", label: "Publishers", icon: JournalIcon },
    ],
  },
  {
    group: "Ecosystem & Ops",
    items: [
      { href: "/works", label: "Innovation Portfolio", icon: WorksIcon },
      { href: "/collaborators", label: "Collaborators", icon: ProfileIcon },
      { href: "/grants", label: "Grants & Funding", icon: WorksIcon },
      { href: "/operations", label: "Research Ops", icon: SettingsIcon },
      { href: "/roadmap", label: "Roadmap & Tasks", icon: RoadmapIcon },
      { href: "/profile", label: "Academic Profile", icon: ProfileIcon },
      { href: "/analytics", label: "Analytics", icon: AnalyticsIcon },
      { href: "/settings", label: "Settings", icon: SettingsIcon },
    ],
  },
];

const DOCK_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: OverviewIcon, matchExact: true },
  { href: "/research", label: "Projects", icon: ResearchIcon },
  { href: "/publications/submissions", label: "Submissions", icon: RoadmapIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return usePathname() === "/login" ? children : <WorkspaceShell>{children}</WorkspaceShell>;
}

function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { theme, toggleTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [notifOpenPath, setNotifOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === pathname;
  const notifOpen = notifOpenPath === pathname;
  const setMobileOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const target = typeof next === "function" ? next(mobileOpen) : next;
    setMobileOpenPath(target ? pathname : null);
  };
  const setNotifOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const target = typeof next === "function" ? next(notifOpen) : next;
    setNotifOpenPath(target ? pathname : null);
  };
  const [dockCompact, setDockCompact] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickKind, setQuickKind] = useState<"project" | "manuscript" | "task">("project");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickMeta, setQuickMeta] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);

  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  // Sends the owner back to the login page when the session has ended.
  useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const res = await fetch("/api/auth/session");
      if (res.status === 401) {
        const here = window.location.pathname + window.location.search;
        window.location.assign(`/login?next=${encodeURIComponent(here)}`);
      }
      return res.ok;
    },
    staleTime: 0,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });

  const { data: notifData } = useQuery<{ notifications: NotificationItem[] }>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error("Failed to load notifications");
      return res.json();
    },
  });

  const { data: settingsData } = useQuery<{ demoActive: boolean }>({
    queryKey: ["settings-summary"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      if (!res.ok) return { demoActive: false };
      return res.json();
    },
  });

  const notifications = notifData?.notifications || [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpenPath(null);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 40) setDockCompact(false);
      else if (Math.abs(y - last) < 12) return;
      else setDockCompact(y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (item: NavItem) => {
    if (item.matchExact) return pathname === item.href;
    if (item.href === "/research" && pathname.startsWith("/research/") && !pathname.startsWith("/research/datasets") && !pathname.startsWith("/research/experiments")) {
      return true;
    }
    if (item.href === "/publications" && pathname.startsWith("/publications/") && !pathname.startsWith("/publications/submissions")) {
      return true;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const dockLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn("dock-item", active && "active")}
      >
        <Icon className="h-5 w-5" />
        <span>{item.label}</span>
      </Link>
    );
  };

  async function signOut() {
    const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (res?.ok) window.location.assign("/login");
    else window.alert(t("Could not sign out. Check your connection and try again."));
  }

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) {
      setQuickError("Enter a title before saving.");
      return;
    }
    setQuickBusy(true);
    setQuickError(null);
    try {
      let endpoint = "/api/projects";
      let payload: Record<string, unknown> = {
        title: quickTitle.trim(),
        domain: quickMeta.trim() || "General",
      };
      if (quickKind === "manuscript") {
        endpoint = "/api/manuscripts";
        payload = {
          title: quickTitle.trim(),
          target_journal_name: quickMeta.trim() || null,
        };
      } else if (quickKind === "task") {
        endpoint = "/api/tasks";
        payload = {
          title: quickTitle.trim(),
          due_date: quickMeta.trim() || null,
        };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not create item");
      }

      setQuickTitle("");
      setQuickMeta("");
      setQuickAddOpen(false);
      await queryClient.invalidateQueries();
      if (quickKind === "project") router.push("/research");
      else if (quickKind === "manuscript") router.push("/publications");
      else router.push("/roadmap");
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setQuickBusy(false);
    }
  }

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className={cn("flex h-full flex-col", isMobileDrawer ? "glass-sheet" : "glass")}>
      <div className="flex items-center justify-between gap-2 px-4 h-14">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--fg)]"
        >
          <span className="brand-mark inline-flex h-7 w-7 shrink-0 items-center justify-center bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
            R
          </span>
          {(!collapsed || isMobileDrawer) && <span>ResearchOS</span>}
        </Link>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              mobileTriggerRef.current?.focus();
            }}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <CloseIcon />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <ChevronIcon rotated={collapsed} />
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.group}>
            {(!collapsed || isMobileDrawer) && (
              <p className="px-2.5 mb-1.5 text-xs font-semibold text-[var(--fg-muted)]">
                {group.group}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed && !isMobileDrawer ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[44px] lg:min-h-[34px] items-center gap-2.5 rounded-full px-3 text-sm",
                        active
                          ? "lens font-semibold text-[var(--accent-text)]"
                          : "text-[var(--fg)] hover:bg-[var(--surface-2)]"
                      )}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0 text-[var(--accent-text)]" />
                      {(!collapsed || isMobileDrawer) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-2.5">
        <LanguageSwitch className="mb-2" compact={collapsed && !isMobileDrawer} />
        <button
          type="button"
          onClick={toggleTheme}
          aria-pressed={theme === "dark"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="flex w-full min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-medium text-[var(--fg)] hover:bg-[var(--border-subtle)]"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          {(!collapsed || isMobileDrawer) && (
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          )}
        </button>
        {process.env.NEXT_PUBLIC_DEMO_MODE !== "true" && (
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="mt-2 flex w-full min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-md px-3 text-xs font-medium text-[var(--fg-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <SignOutIcon />
            {(!collapsed || isMobileDrawer) && <span>Sign out</span>}
          </button>
        )}
        {(!collapsed || isMobileDrawer) && (
          <p className="mt-2.5 text-center text-[11px] text-[var(--fg-subtle)]">
            © 2026 Rizqi Ramadhan
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex text-[var(--fg)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--accent-fg)]"
      >
        Skip to main content
      </a>

      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-dvh py-3 pl-3 transition-[width] duration-150",
          collapsed ? "w-[76px]" : "w-64"
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="glass-scrim fixed inset-0 z-50 flex p-3 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileOpen(false);
              mobileTriggerRef.current?.focus();
            }
          }}
        >
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="topbar sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="glass relative inline-flex lg:hidden h-11 min-w-0 items-center gap-2 rounded-full pl-2 pr-4 text-sm font-semibold tracking-tight text-[var(--fg)]"
            >
              <span aria-hidden="true" className="brand-mark inline-flex h-7 w-7 shrink-0 items-center justify-center bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
                R
              </span>
              <span className="truncate">ResearchOS</span>
              <Refraction />
            </Link>

            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? (
              <a
                href="https://github.com/rizqira11/researchos-app"
                target="_blank"
                rel="noopener noreferrer"
                className="glass hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                <span>Public Demo</span>
                <span className="underline text-[var(--accent-text)]">Self-host on GitHub</span>
              </a>
            ) : (
              settingsData?.demoActive && (
                <Link
                  href="/settings"
                  className="glass hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  <span>Sample workspace active</span>
                  <span className="underline text-[var(--accent-text)]">Manage</span>
                </Link>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            <PrimaryButton
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="hidden lg:inline-flex"
            >
              <PlusIcon />
              <span>Quick Add</span>
            </PrimaryButton>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="glass relative inline-flex h-11 w-11 lg:h-10 lg:w-10 items-center justify-center rounded-full text-[var(--fg)]"
              >
                <Refraction />
                <BellIcon />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--accent-fg)]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notifications"
                  className="glass-sheet absolute right-0 mt-2 w-80 max-w-[90vw] p-4 z-40"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 mb-2">
                    <span className="text-xs font-semibold text-[var(--fg)]">
                      Monitoring Alerts
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-medium text-[var(--accent-text)] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[var(--fg-muted)]">
                      No pending alerts or deadlines.
                    </p>
                  ) : (
                    <ul className="space-y-2 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className={cn(
                            "rounded border p-2 text-xs",
                            n.is_read
                              ? "border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--fg-muted)]"
                              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)]"
                          )}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 text-[var(--fg-muted)]">{n.message}</p>
                          {n.scheduled_at && (
                            <p className="mt-1 text-[11px] font-mono-code text-[var(--fg-muted)]">
                              Due: {formatDate(n.scheduled_at)}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 px-4 pt-2 pb-[var(--dock-space)] sm:px-6 lg:px-8 lg:pt-3 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile dock: the lens slides to the active destination */}
      <div className={cn("dockbar", dockCompact && "compact")}>
        <nav aria-label="Quick navigation" className="dock glass">
          {DOCK_ITEMS.map(dockLink)}
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            className={cn("dock-item", !DOCK_ITEMS.some(isActive) && "active")}
          >
            <MenuIcon />
            <span>Menu</span>
          </button>
          <Refraction />
        </nav>
        <button type="button" onClick={() => setQuickAddOpen(true)} aria-label="Quick Add" className="dock-add glass">
          <PlusIcon />
          <Refraction />
        </button>
      </div>

      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add to Workspace"
        description="Create a research project, manuscript draft, or deadline task directly."
      >
        <form onSubmit={handleQuickCreate} className="space-y-4">
          <Field id="quick-kind" label="Record type">
            <select
              id="quick-kind"
              value={quickKind}
              onChange={(e) =>
                setQuickKind(e.target.value as "project" | "manuscript" | "task")
              }
              className={inputClassName}
            >
              <option value="project">Research Project</option>
              <option value="manuscript">Manuscript</option>
              <option value="task">Research Task</option>
            </select>
          </Field>

          <Field id="quick-title" label="Title">
            <input
              id="quick-title"
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                quickKind === "project"
                  ? "e.g. Low-Power ECG Artifact Filtering"
                  : quickKind === "manuscript"
                  ? "e.g. Empirical Evaluation of Capability Gates"
                  : "e.g. Export ablation confusion matrix"
              }
              className={inputClassName}
            />
          </Field>

          <Field
            id="quick-meta"
            label={
              quickKind === "project"
                ? "Research domain"
                : quickKind === "manuscript"
                ? "Target journal (optional)"
                : "Due date (YYYY-MM-DD, optional)"
            }
          >
            <input
              id="quick-meta"
              type={quickKind === "task" ? "date" : "text"}
              value={quickMeta}
              onChange={(e) => setQuickMeta(e.target.value)}
              placeholder={
                quickKind === "project"
                  ? "e.g. Biomedical Edge AI"
                  : quickKind === "manuscript"
                  ? "e.g. IEEE Internet of Things Journal"
                  : ""
              }
              className={inputClassName}
            />
          </Field>

          {quickError && (
            <p role="alert" className="text-xs text-[var(--danger-fg)]">
              {quickError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setQuickAddOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={quickBusy}>
              {quickBusy ? "Saving..." : "Create record"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
