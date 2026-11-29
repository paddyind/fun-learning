import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { env } from "@/lib/env";
import Footer from "@/components/Footer";
import ThemeToggle from "@/components/ThemeToggle";

const FAQS = [
  {
    q: "How do I sign in?",
    a: "Tap \"Sign in\" on the home page. New here? Tap \"Create an account\" and pick a username and password.",
  },
  {
    q: "Do kids need their own login?",
    a: "They can have one. Each kid taps \"Create an account\", picks a username and password (no email needed), chooses \"I'm a student\" and enters the family code from their parent. Their progress is saved to their own account, on any device. A parent can also add a profile from their own account for a kid who doesn't have a login.",
  },
  {
    q: "Where do I find the family code?",
    a: "Parents: tap the heart icon at the top of the dashboard to open the Family page. It shows the code, and each linked kid's quizzes, scores and topics that need practice. You can make a new code there if the old one was shared too widely; kids already linked stay linked.",
  },
  {
    q: "How does the photo upload work?",
    a: "Take a photo of a textbook or workbook page, tell us the subject and chapter, and our AI turns it into clean study notes you can revise from or build a quiz around.",
  },
  {
    q: "How does the quiz work?",
    a: "Pick a subject, answer 5 questions tailored to your grade, and get instant feedback with a friendly explanation for every answer.",
  },
  {
    q: "Is my child's data safe?",
    a: "Each family's profiles, notes, and quiz results are isolated from every other family's — nobody else can read or write your data.",
  },
];

export default function HelpPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-12">
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-1 text-sm font-semibold text-brand">
          <ArrowLeft size={16} /> Back home
        </Link>
        <ThemeToggle />
      </div>

      <h1 className="mt-6 font-heading text-3xl font-bold text-foreground">Help</h1>

      {/* Dev machines only (emulator mode): the identity-platform realm's
          pre-imported test user. Hidden on the home host, which uses real
          Firebase and real family accounts. */}
      {env.useFirebaseEmulators && (
        <div className="mt-6 rounded-3xl border-2 border-dashed border-brand/40 bg-brand-light/10 p-5">
          <div className="flex items-center gap-2 text-brand">
            <KeyRound size={20} />
            <h2 className="font-heading text-lg font-bold text-foreground">Developer test account</h2>
          </div>
          <dl className="mt-3 space-y-1 rounded-2xl bg-surface p-4 font-mono text-sm ring-1 ring-line">
            <div className="flex justify-between">
              <dt className="text-muted">Email</dt>
              <dd className="font-semibold text-foreground">parent1@example.com</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Password</dt>
              <dd className="font-semibold text-foreground">parent12345</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">
            Needs the sibling <code>identity-platform</code> project running (<code>cm up identity-platform</code>).
          </p>
        </div>
      )}

      <div className="mt-8 space-y-6">
        {FAQS.map(({ q, a }) => (
          <div key={q}>
            <h3 className="font-heading font-bold text-foreground">{q}</h3>
            <p className="mt-1 text-sm text-muted">{a}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 text-sm text-muted">
        Still stuck?{" "}
        <Link href="/contact" className="font-semibold text-brand hover:underline">
          Contact us
        </Link>
        .
      </p>

      <div className="mt-auto">
        <Footer />
      </div>
    </main>
  );
}
