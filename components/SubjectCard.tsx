"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload, Swords, ClipboardCheck, ChevronDown, ChevronUp, BookMarked } from "lucide-react";
import type { Subject, Grade } from "@/lib/db";
import { getSubjectIcon } from "@/lib/icons";
import { getTopics } from "@/lib/curriculum";
import Card from "@/components/ui/Card";
import ProgressBar from "@/components/ui/ProgressBar";

export default function SubjectCard({ subject, progress, grade }: { subject: Subject; progress: number; grade: Grade }) {
  const Icon = getSubjectIcon(subject.icon);
  const topics = getTopics(grade, subject.name);
  const [expanded, setExpanded] = useState(false);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light/15 text-brand">
          <Icon size={26} />
        </div>
        <h3 className="font-heading text-xl font-bold text-foreground">{subject.name}</h3>
      </div>

      <div>
        <div className="mb-1 flex justify-between text-xs font-semibold text-muted">
          <span>Progress</span>
          <span>{progress}%</span>
        </div>
        <ProgressBar value={progress} />
      </div>

      {topics.length > 0 && (
        <div>
          <button
            onClick={() => setExpanded((e) => !e)}
            className="flex w-full items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold text-muted ring-1 ring-line transition hover:bg-line"
          >
            <span className="flex items-center gap-1.5">
              <BookMarked size={14} /> Browse topics ({topics.length})
            </span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {expanded && (
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-xl bg-surface-muted p-3 text-sm text-foreground ring-1 ring-line">
              {topics.map((topic) => (
                <li key={topic} className="list-disc list-inside">
                  {topic}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
        <Link
          href={`/dashboard/upload?subject=${subject.id}`}
          className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl bg-surface-muted p-2 text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
        >
          <Upload size={20} />
          Upload Notes
        </Link>
        <Link
          href={`/dashboard/quiz?subject=${subject.id}`}
          className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl bg-brand-light/10 p-2 text-brand transition hover:bg-brand-light/20 active:scale-95"
        >
          <Swords size={20} />
          Take Challenge
        </Link>
        <Link
          href={`/dashboard/revision?subject=${subject.id}`}
          className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl bg-surface-muted p-2 text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
        >
          <ClipboardCheck size={20} />
          Quarterly Review
        </Link>
      </div>
    </Card>
  );
}
