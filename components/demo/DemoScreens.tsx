/**
 * Mock app screens for the product tour (/demo). Sample data only: made-up
 * children and generic questions, never a real family or school book.
 */
import {
  BookOpen,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  History,
  Flame,
  Globe2,
  Heart,
  Languages,
  Monitor,
  Rocket,
  Smartphone,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import type { DemoScreen } from "@/lib/demo";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-[2rem] bg-surface p-5 shadow-lg ring-1 ring-line">
      {children}
    </div>
  );
}

function Signup() {
  return (
    <Frame>
      <p className="font-heading text-xl font-bold text-foreground">
        Welcome! Who are you?
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-brand p-4 text-white">
          <Star size={24} />
          <p className="mt-2 font-heading font-bold">I&apos;m a student</p>
        </div>
        <div className="rounded-2xl bg-surface-muted p-4 text-foreground ring-1 ring-line">
          <Heart size={24} className="text-encourage" />
          <p className="mt-2 font-heading font-bold">I&apos;m a parent</p>
        </div>
      </div>
      <div className="mt-4 space-y-2 text-sm">
        <div className="rounded-xl bg-surface-muted px-3 py-2 text-muted">
          Name: <b className="text-foreground">Kabir</b>
        </div>
        <div className="rounded-xl bg-surface-muted px-3 py-2 text-muted">
          Grade: <b className="text-foreground">Grade 3</b>
        </div>
        <div className="rounded-xl bg-surface-muted px-3 py-2 text-muted">
          Family code: <b className="font-mono text-foreground">QXR-482</b>
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-xp py-3 text-center font-heading font-bold text-white">
        Let&apos;s go!
      </div>
    </Frame>
  );
}

const BOOKS = [
  {
    icon: Calculator,
    subject: "Mathematics",
    chapters: 17,
    strong: 5,
    practising: 6,
  },
  {
    icon: FlaskConical,
    subject: "Science",
    chapters: 17,
    strong: 3,
    practising: 7,
  },
  { icon: BookOpen, subject: "English", chapters: 7, strong: 2, practising: 3 },
  { icon: Languages, subject: "Hindi", chapters: 13, strong: 1, practising: 4 },
  {
    icon: Monitor,
    subject: "Technology",
    chapters: 8,
    strong: 2,
    practising: 2,
  },
  {
    icon: Globe2,
    subject: "Global Perspectives",
    chapters: 3,
    strong: 0,
    practising: 1,
  },
];

function Books() {
  return (
    <Frame>
      <p className="font-heading text-xl font-bold text-foreground">
        My school books
      </p>
      <div className="mt-4 space-y-2">
        {BOOKS.map(({ icon: Icon, subject, chapters, strong, practising }) => (
          <div
            key={subject}
            className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3"
          >
            <Icon className="shrink-0 text-brand" size={22} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading font-bold text-foreground">
                {subject}
              </p>
              <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-line">
                <div
                  className="bg-xp"
                  style={{ width: `${(strong / chapters) * 100}%` }}
                />
                <div
                  className="bg-streak"
                  style={{ width: `${(practising / chapters) * 100}%` }}
                />
              </div>
            </div>
            <span className="text-xs text-muted">{chapters} ch.</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        <span className="font-semibold text-xp">Strong</span> ·{" "}
        <span className="font-semibold text-streak">Practising</span>
      </p>
    </Frame>
  );
}

function LevelMeter({ level }: { level: number }) {
  const names = ["Warm-up", "Core", "Challenge"];
  return (
    <div className="flex gap-1">
      {names.map((n, i) => (
        <span
          key={n}
          className={`flex-1 rounded-full px-2 py-1 text-center text-xs font-bold ${
            i <= level ? "bg-brand text-white" : "bg-surface-muted text-muted"
          }`}
        >
          {n}
        </span>
      ))}
    </div>
  );
}

function Practice() {
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted">
          Maths · Question 6 of 10
        </p>
        <span className="flex items-center gap-1 rounded-full bg-xp/15 px-2 py-1 text-xs font-bold text-xp">
          <TrendingUp size={14} /> Level up!
        </span>
      </div>
      <div className="mt-3">
        <LevelMeter level={1} />
      </div>
      <p className="mt-5 font-body text-lg font-semibold text-foreground">
        A shop sold 386 pencils on Monday and 247 on Tuesday. How many in all?
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {["523", "633", "623", "139"].map((o) => (
          <div
            key={o}
            className={`rounded-2xl py-4 text-center font-heading text-lg font-bold ${
              o === "633"
                ? "bg-xp text-white"
                : "bg-surface-muted text-foreground ring-1 ring-line"
            }`}
          >
            {o}
          </div>
        ))}
      </div>
      <p className="mt-4 flex items-center gap-1 text-sm font-semibold text-xp">
        <Check size={16} /> Brilliant! +15 XP
      </p>
    </Frame>
  );
}

function Explain() {
  return (
    <Frame>
      <p className="text-sm font-semibold text-muted">Science · Core</p>
      <p className="mt-3 font-body text-lg font-semibold text-foreground">
        Which of these is a living thing?
      </p>
      <div className="mt-4 space-y-2">
        <div className="rounded-2xl bg-encourage/15 px-4 py-3 font-semibold text-encourage ring-1 ring-encourage/40">
          A cloud (your answer)
        </div>
        <div className="rounded-2xl bg-xp/15 px-4 py-3 font-semibold text-xp ring-1 ring-xp/40">
          A mushroom
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-brand-light/15 p-4">
        <p className="font-heading font-bold text-foreground">
          Almost! Here&apos;s the trick:
        </p>
        <p className="mt-1 text-sm text-muted">
          Living things grow, need food and make new ones like themselves. A
          mushroom does all three; a cloud doesn&apos;t.
        </p>
        <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-brand">
          <BookOpen size={16} /> Read page 4 again
        </p>
      </div>
    </Frame>
  );
}

function Tests() {
  const chapters = [
    { name: "Addition and Subtraction", ready: 90 },
    { name: "Multiplication", ready: 70 },
    { name: "Fractions", ready: 40 },
    { name: "Time", ready: 20 },
  ];
  return (
    <Frame>
      <div className="flex items-center gap-3 rounded-2xl bg-streak/15 p-4">
        <CalendarClock className="text-streak" size={28} />
        <div>
          <p className="font-heading text-lg font-bold text-foreground">
            Maths test in 5 days
          </p>
          <p className="text-sm text-muted">4 chapters · 55% ready</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-2xl bg-surface-muted px-3 py-2 text-sm text-muted">
        <ClipboardList size={16} className="shrink-0 text-brand" />
        <span>
          Pasted portions: <b className="text-foreground">4 chapters ticked</b>
        </span>
      </div>
      <div className="mt-4 space-y-3">
        {chapters.map(({ name, ready }) => (
          <div key={name}>
            <div className="flex justify-between text-sm">
              <span className="font-semibold text-foreground">{name}</span>
              <span className="text-muted">{ready}%</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-line">
              <div
                className={`h-2 rounded-full ${ready >= 70 ? "bg-xp" : ready >= 40 ? "bg-streak" : "bg-encourage"}`}
                style={{ width: `${ready}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-2xl bg-brand py-3 text-center font-heading font-bold text-white">
        Practise for this test
      </div>
    </Frame>
  );
}

function Mock() {
  const done = [1, 2, 3, 4, 5, 6, 7];
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <div>
          <p className="font-heading font-bold text-foreground">
            Maths test · mock
          </p>
          <p className="text-xs text-muted">
            7 of 20 answered · attempt 2, all new questions
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 font-heading font-bold tabular-nums text-brand">
          <Clock size={16} /> 18:42
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
          <span
            key={n}
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              n === 8
                ? "bg-brand text-white"
                : done.includes(n)
                  ? "bg-brand/20 text-brand"
                  : "bg-surface-muted text-muted ring-1 ring-line"
            }`}
          >
            {n}
          </span>
        ))}
      </div>
      <p className="mt-4 font-body text-lg font-semibold text-foreground">
        Which fraction is the same as 2/4?
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {["1/4", "1/2", "2/8", "4/2"].map((o) => (
          <div
            key={o}
            className={`rounded-2xl py-3 text-center font-heading text-lg font-bold ${
              o === "1/2"
                ? "bg-brand-light/20 text-brand ring-2 ring-brand"
                : "bg-surface-muted text-foreground ring-1 ring-line"
            }`}
          >
            {o}
          </div>
        ))}
      </div>
      <p className="mt-4 flex items-center gap-1 text-xs text-muted">
        <Timer size={14} /> No hints until it&apos;s handed in · change any
        answer before time runs out
      </p>
    </Frame>
  );
}

function HistoryScreen() {
  const rows = [
    { kind: "Mock test", name: "Maths test", when: "Today", score: "17/20" },
    { kind: "Mock test", name: "Maths test", when: "Mon", score: "13/20" },
    { kind: "Practice", name: "Fractions", when: "Sun", score: "9/10" },
  ];
  return (
    <Frame>
      <div className="flex items-center gap-2">
        <History className="text-brand" size={22} />
        <p className="font-heading text-xl font-bold text-foreground">
          My history
        </p>
      </div>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div
            key={`${r.when}${r.name}`}
            className="flex items-center justify-between rounded-2xl bg-surface-muted px-3 py-2"
          >
            <div>
              <p className="text-xs font-bold text-brand">
                {r.kind} · {r.when}
              </p>
              <p className="font-heading font-bold text-foreground">{r.name}</p>
            </div>
            <p className="font-heading text-lg font-bold text-foreground">
              {r.score}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl bg-brand-light/15 p-3 text-sm">
        <p className="font-semibold text-foreground">
          Q4. Which fraction is bigger, 3/8 or 5/8?
        </p>
        <p className="mt-1 flex items-center gap-1 text-encourage">
          <XCircle size={14} /> Your answer: 3/8
        </p>
        <p className="mt-1 flex items-center gap-1 text-xp">
          <CheckCircle2 size={14} /> Answer: 5/8 · read page 12 again
        </p>
      </div>
    </Frame>
  );
}

function Family() {
  const kids = [
    {
      name: "Kabir",
      grade: "Grade 3",
      xp: 1240,
      streak: 6,
      week: 9,
      weak: "Fractions, Time",
    },
    {
      name: "Anya",
      grade: "Grade 6",
      xp: 2310,
      streak: 11,
      week: 14,
      weak: "Ratios",
    },
  ];
  return (
    <Frame>
      <div className="flex items-center gap-2">
        <Users className="text-brand" size={22} />
        <p className="font-heading text-xl font-bold text-foreground">
          My family
        </p>
      </div>
      <div className="mt-4 space-y-3">
        {kids.map((k) => (
          <div key={k.name} className="rounded-2xl bg-surface-muted p-4">
            <div className="flex items-center justify-between">
              <p className="font-heading text-lg font-bold text-foreground">
                {k.name}{" "}
                <span className="text-sm font-normal text-muted">
                  {k.grade}
                </span>
              </p>
              <span className="flex items-center gap-1 text-sm font-bold text-streak">
                <Flame size={16} /> {k.streak}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              <b className="text-xp">{k.xp} XP</b> · {k.week} practice rounds
              this week
            </p>
            <p className="mt-1 text-sm text-muted">
              Needs work:{" "}
              <span className="font-semibold text-encourage">{k.weak}</span>
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function Roadmap() {
  const next = [
    { icon: Smartphone, text: "Home computer and Android app, progress kept" },
    { icon: Sparkles, text: "Books from your Google Drive, encrypted backups" },
    { icon: TrendingUp, text: "Review reminders and per-skill insights" },
    { icon: Rocket, text: "Other families: own books, own AI, clear costs" },
  ];
  return (
    <Frame>
      <p className="font-heading text-xl font-bold text-foreground">
        Coming next
      </p>
      <div className="mt-4 space-y-2">
        {next.map(({ icon: Icon, text }) => (
          <div
            key={text}
            className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3"
          >
            <Icon className="shrink-0 text-brand" size={22} />
            <p className="font-semibold text-foreground">{text}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-sm font-semibold text-encourage">
        Tell us what matters to you ↓
      </p>
    </Frame>
  );
}

export function DemoScreenView({ screen }: { screen: DemoScreen }) {
  switch (screen) {
    case "signup":
      return <Signup />;
    case "books":
      return <Books />;
    case "practice":
      return <Practice />;
    case "explain":
      return <Explain />;
    case "tests":
      return <Tests />;
    case "mock":
      return <Mock />;
    case "history":
      return <HistoryScreen />;
    case "family":
      return <Family />;
    case "roadmap":
      return <Roadmap />;
  }
}
