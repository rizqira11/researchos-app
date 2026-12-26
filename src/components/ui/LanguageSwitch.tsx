"use client";

import { useLanguage } from "@/components/providers";
import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/i18n";

const OPTIONS: { value: Lang; name: string }[] = [
  { value: "id", name: "Indonesia" },
  { value: "en", name: "English" },
];

export function LanguageSwitch({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { lang, setLang } = useLanguage();

  if (compact) {
    const other = OPTIONS.find((o) => o.value !== lang) ?? OPTIONS[0];
    return (
      <button
        type="button"
        lang={other.value}
        onClick={() => setLang(other.value)}
        aria-label={other.name}
        title={other.name}
        className={cn("tap flex min-h-[44px] w-full items-center justify-center rounded-md text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] lg:min-h-[38px]", className)}
      >
        {lang.toUpperCase()}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn("segmented flex gap-0.5 rounded-full p-0.5", className)}
    >
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.value}
          aria-pressed={lang === o.value}
          onClick={() => setLang(o.value)}
          className={cn(
            "min-h-[44px] flex-1 rounded-full px-3 text-xs font-medium transition-colors lg:min-h-[32px]",
            lang === o.value
              ? ""
              : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
          )}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
