"use client";

import { useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { KeyRound, Loader2, UserPlus } from "lucide-react";
import Button from "@/components/ui/Button";
import { auth } from "@/lib/firebase";
import { loginEmail, loginProblem } from "@/lib/login";
import { startServerSession } from "@/components/AuthProvider";

function friendly(err: unknown, mode: "signin" | "signup"): string {
  const code = (err as { code?: string })?.code ?? "";
  if (code === "auth/email-already-in-use") return "That username is taken. Try another, or sign in.";
  if (code === "auth/weak-password") return "Passwords need at least 6 characters.";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(code))
    return "That username and password don't match. Check them and try again.";
  if (code === "auth/too-many-requests") return "Too many tries. Wait a minute, then try again.";
  if (code === "auth/network-request-failed") return "No connection. Check the internet and try again.";
  return mode === "signup" ? "Couldn't create the account. Please try again." : "That didn't work. Please try again.";
}

export default function SignInCard() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const email = loginEmail(name);
    if (!email) return setMessage(loginProblem(name));
    if (mode === "signup" && password !== confirm) return setMessage("The two passwords are different.");
    setBusy(true);
    try {
      const cred =
        mode === "signup"
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
      if (!(await startServerSession(cred.user))) throw new Error("session");
      window.location.href = "/dashboard";
    } catch (err) {
      setMessage(friendly(err, mode));
      setBusy(false);
    }
  };

  const forgot = async () => {
    const email = loginEmail(name);
    if (!name.includes("@") || !email) {
      setMessage("Kids: ask your parent to set a new password on their Family page. Parents who signed up with an email: type it above, then tap this again.");
      return;
    }
    await sendPasswordResetEmail(auth, email).catch(() => undefined);
    setMessage("If that email has an account, a link to set a new password is on its way.");
  };

  const input =
    "mt-1 min-h-[52px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 text-lg text-foreground placeholder:text-muted focus:border-brand focus:outline-none";

  return (
    <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-3xl bg-surface p-6 text-left shadow-xl ring-1 ring-line">
      <h2 className="font-heading text-xl font-bold text-foreground">{mode === "signin" ? "Sign in" : "Create an account"}</h2>
      <label className="block text-sm font-semibold text-muted">
        Username {mode === "signup" && <span className="font-normal">(parents can use an email)</span>}
        <input
          id="username"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoCapitalize="none"
          autoComplete="username"
          autoCorrect="off"
          spellCheck={false}
          className={input}
        />
      </label>
      <label className="block text-sm font-semibold text-muted">
        Password
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          className={input}
        />
      </label>
      {mode === "signup" && (
        <label className="block text-sm font-semibold text-muted">
          Password again
          <input
            id="password-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            className={input}
          />
        </label>
      )}
      {message && <p className="text-sm font-semibold text-red-500 dark:text-red-400">{message}</p>}
      <Button type="submit" className="flex w-full items-center justify-center gap-2" disabled={busy || !name || !password}>
        {busy ? <Loader2 className="animate-spin" size={20} /> : mode === "signin" ? <KeyRound size={20} /> : <UserPlus size={20} />}
        {mode === "signin" ? "Sign in" : "Create my account"}
      </Button>
      <div className="flex items-center justify-between gap-3 pt-1 text-sm font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setMessage(null);
          }}
          className="min-h-[44px] text-brand hover:underline"
        >
          {mode === "signin" ? "Create an account" : "I already have an account"}
        </button>
        {mode === "signin" && (
          <button type="button" onClick={forgot} className="min-h-[44px] text-muted hover:text-brand">
            Forgot password?
          </button>
        )}
      </div>
    </form>
  );
}
