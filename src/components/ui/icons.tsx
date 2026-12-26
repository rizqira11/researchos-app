import React from "react";

interface IconProps {
  className?: string;
}

export function OverviewIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <rect x="2.5" y="2.5" width="6" height="6" rx="1" />
      <rect x="11.5" y="2.5" width="6" height="4" rx="1" />
      <rect x="11.5" y="9.5" width="6" height="8" rx="1" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1" />
    </svg>
  );
}

export function ResearchIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M3 4.5A1.5 1.5 0 0 1 4.5 3H8l1.5 2h6A1.5 1.5 0 0 1 17 6.5v9A1.5 1.5 0 0 1 15.5 17h-11A1.5 1.5 0 0 1 3 15.5v-11Z" />
      <path d="M6.5 10h7M6.5 13h4.5" strokeLinecap="round" />
    </svg>
  );
}

export function ManuscriptIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M5 2.5h7l3.5 3.5V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1Z" />
      <path d="M12 2.5V6h3.5M7 9.5h6M7 12.5h6M7 15h3.5" strokeLinecap="round" />
    </svg>
  );
}

export function JournalIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M10 2.5 16.5 5v4.8c0 4.1-2.8 7-6.5 8.2C6.3 16.8 3.5 13.9 3.5 9.8V5L10 2.5Z" />
      <path d="m7.5 10 1.8 1.8 3.4-3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WorksIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <rect x="3" y="3.5" width="14" height="10" rx="1.5" />
      <path d="M7.5 13.5v4l2.5-1.5 2.5 1.5v-4M6.5 7.5h7M6.5 10h4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AiLabIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <circle cx="6" cy="6" r="2" />
      <circle cx="14.5" cy="6" r="2" />
      <circle cx="10" cy="14.5" r="2" />
      <path d="M7.8 7.2 12.6 13.2M12.7 7.2 8 13.2M8 6h4.5" strokeLinecap="round" />
    </svg>
  );
}

export function RoadmapIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M3.5 4v12M3.5 5.5h8M3.5 10h12.5M3.5 14.5h6.5" strokeLinecap="round" />
      <circle cx="12.5" cy="5.5" r="1.5" />
      <circle cx="16.5" cy="10" r="1.5" />
      <circle cx="11" cy="14.5" r="1.5" />
    </svg>
  );
}

export function ProfileIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <circle cx="10" cy="6.5" r="3" />
      <path d="M4 16.5c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5" strokeLinecap="round" />
    </svg>
  );
}

export function AnalyticsIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M3 16.5h14M5.5 16.5v-5M10 16.5v-9M14.5 16.5v-7" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M3 6h14M3 14h14" strokeLinecap="round" />
      <circle cx="7" cy="6" r="2" fill="var(--surface)" />
      <circle cx="13" cy="14" r="2" fill="var(--surface)" />
    </svg>
  );
}

export function SunIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" strokeLinecap="round" />
    </svg>
  );
}

export function MoonIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2 6.5 6.5 0 1 0 15.8 12.6Z" strokeLinejoin="round" />
    </svg>
  );
}

export function SignOutIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M8 4H4.5v12H8M12.5 6.5 16 10l-3.5 3.5M16 10H8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BellIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M5 8.5a5 5 0 0 1 10 0c0 3.2 1.2 4.5 1.8 5.2H3.2c.6-.7 1.8-2 1.8-5.2ZM8.3 15.8a2 2 0 0 0 3.4 0" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlusIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M10 4v12M4 10h12" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
    </svg>
  );
}

export function MenuIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
      <path d="M3 5.5h14M3 10h14M3 14.5h14" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronIcon({ className = "w-4 h-4", rotated = false }: IconProps & { rotated?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={`${className} transition-transform ${rotated ? "rotate-180" : ""}`}
    >
      <path d="M12.5 5 7.5 10l5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
