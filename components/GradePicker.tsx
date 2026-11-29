"use client";

import type { Grade } from "@/lib/db";
import { GRADE_OPTIONS } from "@/components/gradeOptions";

export default function GradePicker({ value, onChange }: { value: Grade | null; onChange: (grade: Grade) => void }) {
  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {GRADE_OPTIONS.map(({ grade, label, blurb, icon: Icon }) => (
        <button
          key={grade}
          type="button"
          onClick={() => onChange(grade)}
          className={`flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-4 py-4 text-center transition active:scale-[0.98] ${
            value === grade ? "border-brand bg-brand-light/10" : "border-line hover:border-line-strong"
          }`}
        >
          <Icon className="text-brand" size={28} />
          <span className="font-heading font-semibold text-foreground">{label}</span>
          <span className="text-xs text-muted">{blurb}</span>
        </button>
      ))}
    </div>
  );
}
