#!/usr/bin/env node
/**
 * Summarises feedback from the product tour (/demo) as Markdown, ready to
 * triage into docs/ROADMAP.md ("Feedback to discuss"). See docs/demo.md.
 *
 *   npm run -s feedback:list                         # local emulator
 *   npm run -s feedback:list -- --real               # home host (real Firestore)
 *   npm run -s feedback:list -- --edition 2026-12-phase-p --since 2026-12-01
 *   npm run -s feedback:list -- --contacts           # also show names/contacts (never paste these into git)
 */
import { parseArgs } from "node:util";
import { connect } from "../curriculum/firestore.mjs";
import { DEMO_PAY_LABELS, DEMO_TOPICS } from "../../lib/demo.ts";

const { values: args } = parseArgs({
  options: {
    real: { type: "boolean", default: false },
    edition: { type: "string" },
    since: { type: "string" },
    contacts: { type: "boolean", default: false },
  },
});

const db = connect({ real: args.real });
let query = db.collection("demo_feedback");
if (args.edition) query = query.where("edition", "==", args.edition);
const snap = await query.get();

const since = args.since ? new Date(`${args.since}T00:00:00Z`) : null;
const rows = snap.docs
  .map((d) => ({ ...d.data(), at: d.data().created_at?.toDate?.() ?? null }))
  .filter((r) => !since || (r.at && r.at >= since))
  .sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));

const count = (values) => {
  const m = new Map();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const who = (r) => r.role ?? "someone";
const out = [];

out.push(`# Demo feedback${args.edition ? ` (${args.edition})` : ""}`, "");
if (!rows.length) {
  out.push("No feedback yet.");
  console.log(out.join("\n"));
  process.exit(0);
}

const ratings = rows.map((r) => r.rating).filter(Boolean);
const editions = count(rows.map((r) => r.edition));
out.push(
  `- **Responses:** ${rows.length} (${count(rows.map((r) => r.role ?? "not said")).map(([k, n]) => `${k} ${n}`).join(", ")})`,
  `- **Editions:** ${editions.map(([k, n]) => `${k} ${n}`).join(", ")}`,
  `- **Useful for their family:** ${ratings.length ? `${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)} / 5 from ${ratings.length}` : "no ratings"}`,
  `- **Would pay:** ${count(rows.map((r) => r.pay)).map(([k, n]) => `${DEMO_PAY_LABELS[k] ?? k} ${n}`).join(", ") || "no answers"}`,
  "",
  "## Planned items",
  "",
  "| Item | Build it | Not for me | Net |",
  "|---|---|---|---|",
);
const topicRows = DEMO_TOPICS.map((t) => {
  const yes = rows.filter((r) => r.votes?.[t.id] === "yes").length;
  const no = rows.filter((r) => r.votes?.[t.id] === "no").length;
  return { label: t.label, yes, no, net: yes - no };
}).sort((a, b) => b.net - a.net || b.yes - a.yes);
for (const t of topicRows) out.push(`| ${t.label} | ${t.yes} | ${t.no} | ${t.net > 0 ? "+" : ""}${t.net} |`);

const comments = (field, title) => {
  const list = rows.filter((r) => r[field]);
  if (!list.length) return;
  out.push("", `## ${title}`, "");
  for (const r of list) out.push(`- "${r[field].replace(/\s+/g, " ")}" (${who(r)})`);
};
comments("liked", "What they liked");
comments("missing", "What's missing or would change");

if (args.contacts) {
  const people = rows.filter((r) => r.name || r.contact);
  out.push("", "## Contacts (private: don't copy into git)", "");
  for (const r of people) out.push(`- ${r.name || "(no name)"}: ${r.contact || "(no contact)"} (${who(r)})`);
}

console.log(out.join("\n"));
