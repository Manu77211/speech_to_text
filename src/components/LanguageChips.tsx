"use client";

import type { Lang } from "@/types/transcript";

interface LanguageChipsProps {
  value: Lang;
  onChange: (lang: Lang) => void;
  disabled?: boolean;
}

const CHIPS: { value: Lang; label: string; hint: string }[] = [
  { value: "hi-en", label: "Hinglish", hint: "English + mixed Hindi (en-IN)" },
  { value: "hi-IN", label: "Hindi (हिंदी)", hint: "Devanagari Hindi (hi-IN)" },
];

export function LanguageChips({ value, onChange, disabled }: LanguageChipsProps) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-[var(--muted)] uppercase tracking-wider">
        Language
      </span>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Speech language">
        {CHIPS.map((chip) => {
          const active = value === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              role="radio"
              aria-checked={active}
              title={chip.hint}
              disabled={disabled}
              onClick={() => onChange(chip.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] disabled:opacity-50 ${
                active
                  ? "bg-[var(--primary-soft)] border-[var(--primary)]/40 text-[var(--primary)]"
                  : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
