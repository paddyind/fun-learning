import Link from "next/link";
import { ArrowLeft, BookOpenCheck, KeyRound, PlayCircle } from "lucide-react";
import { env } from "@/lib/env";
import Footer from "@/components/Footer";
import ThemeToggle from "@/components/ThemeToggle";

const FAQS = [
  {
    q: "How do I sign in?",
    a: "Type your username and password on the home page and tap \"Sign in\". New here? Tap \"Create an account\" and pick a username and password (parents can use an email). Forgot it? Kids ask a parent, who sets a new one on the Family page.",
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

/**
 * Parent steps for refreshing a grade's school books (PDFs + the text the
 * app learns from) on the family Mac. Plain language on purpose: no tool or
 * script names. The technical side is docs/curriculum-sources.md; keep both
 * in step. Shown to everyone (it holds nothing private).
 */
const BOOK_STEPS: { title: string; body: string }[] = [
  {
    title: "Open Claude on the family Mac",
    body: "Start the Claude app on the Mac and open the \"My Projects\" folder in it. Everything below happens by typing to Claude in plain words.",
  },
  {
    title: "Ask for the books",
    body: "Type: \"Update my child's school books.\" To get only some subjects, say so, for example: \"Update the Maths and Science books.\"",
  },
  {
    title: "Sign in to the school portal, if asked",
    body: "If a browser window opens on the school portal, sign in there with your child's school account, the same way you normally would. Never type the password into the chat. When you can see your child's portal home page, go back to Claude and type \"done\".",
  },
  {
    title: "Wait while the books are saved",
    body: "Claude saves each book as a PDF and reads every page so the app can learn from it. The first time for a grade takes about 20–40 minutes. After that, only new books are fetched, so it takes a few minutes. Keep the Mac awake and on Wi-Fi.",
  },
  {
    title: "Check the summary",
    body: "Claude lists the books that are new or changed. \"No pages yet\" means the school hasn't uploaded that book. That's normal: try again in a few days.",
  },
  {
    title: "Make practice questions for the test",
    body: "Easiest: add the test in the app first (My tests › Add a test, then tick its chapters), and type \"Make practice questions for the upcoming test.\" Or name the chapters, for example: \"Make practice questions for Grade 3 Maths: Fractions, Time and Money.\" A photo of the portions sheet works too. Claude adds them to the app, and your child finds them under \"My school books\". Do this again whenever new books arrive or a new test is announced.",
  },
];

const BOOK_NOTES: { q: string; a: string }[] = [
  {
    q: "Adding a test (portions)",
    a: "Your child or you can do this in the app: My tests › Add a test. Give it a name and date, pick the subject, and tick the chapters in the portions. The dashboard counts down to it, shows how ready your child is, and \"Practise for this test\" mixes questions from just those chapters. Chapters marked \"no questions yet\" need step 6.",
  },
  {
    q: "Timed mock tests (only if you want one)",
    a: "Practice is the normal way to get ready, so tests have no timer unless you ask for one. On a test in My tests, tap \"Want a timed mock test? Add one\" and pick how many questions and minutes. Your child then sees \"Timed mock test\" on that test: a clock, no hints until it's handed in, answers can be changed, and it hands itself in when time runs out. The score, each chapter's result and the pages to re-read come at the end, and the result shows on the Family page. \"Change\" or \"Remove mock\" turns it off again. A retry gets new questions where the chapters have them, and the start screen lets your child pick 10, 15, 20 or 30 questions.",
  },
  {
    q: "Where can my child look back at earlier rounds and tests?",
    a: "Tap the clock icon at the top of the dashboard (My history). Every practice round and mock test is there, newest first; open one to see each question, the answer given, the right answer and the page to read again. A test's card also links to just that test's attempts.",
  },
  {
    q: "A test covers several chapters. Do I tick them one by one?",
    a: "You can, or paste the portions (the school's message or the sheet's text) into \"Paste the portions\" in Add a test and tap \"Find the chapters\". It picks the subject and ticks every chapter it names, by title or number. Check the ticks before saving.",
  },
  {
    q: "Where are the books?",
    a: "On the Mac, in Documents › Lighthouse Curriculum › Grade N › Subject. Open any PDF to read along with your child.",
  },
  {
    q: "Two children, or a different grade?",
    a: "Type \"Switch the school portal to my other child.\" In the window that opens, sign out of the portal and sign in with the other child's school account, then type \"done\" and follow the steps above. Each grade gets its own folder, so the children's books never mix.",
  },
  {
    q: "New school year?",
    a: "Follow the same steps. The portal knows your child's new grade, so the new books go into a new Grade folder and last year's stay where they are.",
  },
  {
    q: "Is this private?",
    a: "Yes. The books stay on the family Mac and are only for your own children's study. Please don't copy or share the folder: the books belong to the school's publisher.",
  },
];

// The Auth emulator's test users (dev machines only, see below).
// Recreate their logins with `npm run -s accounts -- --set ...` (CLAUDE.md).
const TEST_ACCOUNTS = [
  { who: "Parent (Parent One)", username: "parent1@example.com", password: "parent12345" },
  { who: "Grade 3 kid (Kiddo)", username: "e2ekid1795917279", password: "kiddo12345" },
  { who: "Grade 6 kid (Sunny)", username: "e2ekid21795917664", password: "sunny12345" },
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

      <Link
        href="/demo?play=1"
        className="mt-6 flex items-center gap-3 rounded-3xl bg-brand-light/10 p-5 ring-1 ring-line transition hover:ring-brand"
      >
        <PlayCircle className="shrink-0 text-brand" size={28} />
        <div>
          <p className="font-heading font-bold text-foreground">New here? Take the 1-minute tour</p>
          <p className="text-sm text-muted">See what the app does, what&apos;s coming next, and tell us what you think.</p>
        </div>
      </Link>

      {/* Dev machines only (emulator mode): the Auth emulator's test users.
          Hidden wherever real Firebase and real family accounts are used. */}
      {env.useFirebaseEmulators && (
        <div className="mt-6 rounded-3xl border-2 border-dashed border-brand/40 bg-brand-light/10 p-5">
          <div className="flex items-center gap-2 text-brand">
            <KeyRound size={20} />
            <h2 className="font-heading text-lg font-bold text-foreground">Developer test accounts</h2>
          </div>
          <div className="mt-3 space-y-3">
            {TEST_ACCOUNTS.map((a) => (
              <dl key={a.username} className="space-y-1 rounded-2xl bg-surface p-4 text-sm ring-1 ring-line">
                <p className="font-heading font-bold text-foreground">{a.who}</p>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{a.username.includes("@") ? "Email" : "Username"}</dt>
                  <dd className="break-all font-mono font-semibold text-foreground">{a.username}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Password</dt>
                  <dd className="font-mono font-semibold text-foreground">{a.password}</dd>
                </div>
              </dl>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            All three are in the same family (code on the parent&apos;s Family page). Only on dev machines, where sign-in
            uses the Firebase emulator.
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

      <section id="school-books" className="mt-12 rounded-3xl bg-surface p-6 ring-1 ring-line">
        <div className="flex items-center gap-2 text-brand">
          <BookOpenCheck size={22} />
          <h2 className="font-heading text-xl font-bold text-foreground">For parents: updating the school books</h2>
        </div>
        <p className="mt-2 text-sm text-muted">
          Practice questions come from your child&apos;s own school books. Update them at the start of each term, when
          the school adds new books, or before a test.
        </p>
        <ol className="mt-5 space-y-4">
          {BOOK_STEPS.map(({ title, body }, i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-heading text-sm font-bold text-white">
                {i + 1}
              </span>
              <div>
                <h3 className="font-heading font-bold text-foreground">{title}</h3>
                <p className="mt-0.5 text-sm text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 space-y-4 border-t border-line pt-5">
          {BOOK_NOTES.map(({ q, a }) => (
            <div key={q}>
              <h3 className="font-heading font-bold text-foreground">{q}</h3>
              <p className="mt-1 text-sm text-muted">{a}</p>
            </div>
          ))}
        </div>
      </section>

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
