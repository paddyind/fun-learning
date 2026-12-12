// Sign-in names (no runtime imports, so Node's test runner can load it).
//
// Firebase Authentication signs people in with an email and password. Kids
// have no email, so a username becomes a hidden address on a domain the app
// never sends mail to: "harsha" -> "harsha@users.fun-learning.app". Parents
// may use a real email instead, which lets them reset their own password.

export const LOGIN_DOMAIN = "users.fun-learning.app";
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "Harsha " -> "harsha@users.fun-learning.app"; "mum@example.com" stays; null if neither. */
export function loginEmail(input: string): string | null {
  const v = input.trim().toLowerCase();
  if (v.includes("@")) return EMAIL.test(v) ? v : null;
  return USERNAME.test(v) ? `${v}@${LOGIN_DOMAIN}` : null;
}

/** What the person typed to sign in: the username, or their real email. */
export function loginName(email: string | null | undefined): string {
  if (!email) return "";
  const suffix = `@${LOGIN_DOMAIN}`;
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}

/** A friendly reason the name can't be used, or null if it can. */
export function loginProblem(input: string): string | null {
  const v = input.trim();
  if (!v) return "Type a username.";
  if (loginEmail(v)) return null;
  if (v.includes("@")) return "That email doesn't look right.";
  if (v.length < 3) return "Usernames need at least 3 letters or numbers.";
  if (v.length > 30) return "Usernames can have up to 30 letters or numbers.";
  return "Use letters, numbers, dots, dashes or underscores, starting with a letter or number.";
}
