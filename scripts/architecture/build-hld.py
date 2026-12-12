#!/usr/bin/env python3
"""Builds public/architecture/hld.svg, the high-level architecture diagram.

Edit the component lists below (title, one-line detail, status: live | next |
planned) when a phase ends, then run:

    python3 scripts/architecture/build-hld.py public/architecture/hld.svg

Shown on /architecture and in docs/solution-architecture.md. Keep it in step
with docs/ROADMAP.md.
"""
import sys
from xml.sax.saxutils import escape as e
W,H=1680,1110
out=[]
A=out.append
FONT="Inter, 'Segoe UI', Helvetica, Arial, sans-serif"
ST={"live":("#16a34a","LIVE"),"next":("#d97706","NEXT"),"planned":("#64748b","PLANNED")}
A(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}" role="img" aria-labelledby="t d">')
A('<title id="t">Fun Learning high-level architecture</title>')
A('<desc id="d">Channels, edge, application tier, platform services and data, with the offline content pipeline and cross-cutting concerns. Each component is marked live, next or planned.</desc>')
A('<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#475569"/></marker>'
  '<filter id="sh" x="-5%" y="-5%" width="110%" height="120%"><feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#0f172a" flood-opacity="0.10"/></filter></defs>')
A(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
A(f'<rect x="0" y="0" width="{W}" height="6" fill="#6366f1"/>')
A('<text x="30" y="50" font-size="26" font-weight="700" fill="#0f172a">Fun Learning · High-Level Architecture</text>')
A('<text x="30" y="76" font-size="14" fill="#475569">Container view (C4 level 2), target state with today\'s status · December 2026 · details in docs/solution-architecture.md</text>')
# legend
lx=1170
for i,(k) in enumerate(["live","next","planned"]):
    c,l=ST[k]; x=lx+i*95
    dash=' stroke-dasharray="4 3"' if k=="planned" else ''
    A(f'<rect x="{x}" y="34" width="16" height="16" rx="3" fill="#fff" stroke="{c}" stroke-width="2"{dash}/><rect x="{x}" y="34" width="5" height="16" fill="{c}"/>')
    A(f'<text x="{x+22}" y="47" font-size="12.5" fill="#334155">{ {"live":"Live today","next":"Next","planned":"Planned"}[k]}</text>')
A(f'<line x1="{lx+290}" y1="42" x2="{lx+330}" y2="42" stroke="#475569" stroke-width="1.6" marker-end="url(#ar)"/><text x="{lx+336}" y="47" font-size="12.5" fill="#334155">request</text>')
A(f'<line x1="{lx+290}" y1="66" x2="{lx+330}" y2="66" stroke="#475569" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#ar)"/><text x="{lx+336}" y="71" font-size="12.5" fill="#334155">batch / async</text>')

def box(x,y,w,h,title,sub,st):
    c,l=ST[st]
    dash=' stroke-dasharray="5 4"' if st=="planned" else ''
    A(f'<g filter="url(#sh)"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#ffffff" stroke="{c if st!="live" else "#cbd5e1"}" stroke-width="1.2"{dash}/></g>')
    A(f'<rect x="{x}" y="{y+8}" width="4" height="{h-16}" rx="2" fill="{c}"/>')
    A(f'<text x="{x+14}" y="{y+24}" font-size="13.5" font-weight="700" fill="#0f172a">{e(title)}</text>')
    A(f'<text x="{x+14}" y="{y+43}" font-size="11.5" fill="#475569">{e(sub)}</text>')
    cw=len(l)*6.6+12
    A(f'<rect x="{x+w-cw-8}" y="{y-8}" width="{cw}" height="16" rx="8" fill="{c}"/><text x="{x+w-cw/2-8}" y="{y+3.5}" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="0.5">{l}</text>')

def zone(x,y,w,h,n,title,fill,stroke):
    A(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>')
    A(f'<circle cx="{x+22}" cy="{y+24}" r="11" fill="{stroke}"/><text x="{x+22}" y="{y+28.5}" font-size="12" font-weight="700" fill="#1e293b" text-anchor="middle">{n}</text>')
    A(f'<text x="{x+40}" y="{y+29}" font-size="15" font-weight="700" fill="#1e293b">{e(title)}</text>')

ZY,ZH=100,710
BH,STEP,BY=58,74,150
Z=[(30,240,"1","Channels","#eef2ff","#c7d2fe"),
   (300,210,"2","Edge & access","#f0f9ff","#bae6fd"),
   (540,450,"3","Application · Next.js container (stateless)","#f5f3ff","#ddd6fe"),
   (1020,310,"4","Platform services","#ecfdf5","#a7f3d0"),
   (1360,290,"5","Data & content","#fff7ed","#fed7aa")]
for x,w,n,t,f,s in Z: zone(x,ZY,w,ZH,n,t,f,s)

cols={
0:[("Student · web / PWA","Phones, tablets, laptops","live"),
   ("Parent · web / PWA","Family page, tests, books","live"),
   ("Android app","Opens the Vercel site; same login","next"),
   ("iPhone / iPad app","After the Apple developer account","planned"),
   ("Teacher / school admin","Class view, roster sync","planned"),
   ("Visitors","Product tour, feedback, how it's built","live"),
   ("Mobile + desktop browsers","Light and dark, 44px+ tap targets","live"),
   ("Parent's computer","Runs the content pipeline (below)","live")],
1:[("Home Wi-Fi (LAN)","Laptop, until it moves over","live"),
   ("Vercel HTTPS + CDN","Family link, free plan, Mumbai","next"),
   ("WAF & rate limiting","OWASP rules, bots, DDoS","planned"),
   ("CDN","Static assets, fonts, video","planned"),
   ("Private access","Tailscale, family only","planned"),
   ("Load balancer","Multi-zone, health-checked","planned"),
   ("Regional routing","Pin tenants to a region","planned"),
   ("Status page","Uptime and incidents","planned")],
3:[("Firebase Authentication","Usernames, sessions, abuse guard","live"),
   ("School / work sign-in","Google, Microsoft (Identity Platform)","planned"),
   ("Local AI · Ollama","llm-platform, no per-token cost","live"),
   ("Cloud AI providers","Gemini opt-in today; Claude, OpenRouter","next"),
   ("Jobs & scheduler","Bank builds, reminders, exports","planned"),
   ("Notifications","Test reminders to parents","planned"),
   ("Payments","Stripe on web, app-store billing","planned"),
   ("Password reset mail","Parents with an email (Firebase)","live")],
4:[("Firestore","Per-family documents, rules deny by default","live"),
   ("Account store","Managed by Firebase; nothing to run","live"),
   ("Content pack","Books, page text, banks; never in git","live"),
   ("Question folders","Moved by hand now; browser upload next","next"),
   ("Backups","cm backup now; daily cloud backups next","live"),
   ("Secrets","Vercel settings; .env per host","live"),
   ("Feedback store","demo_feedback, server-only","live"),
   ("Usage ledger","ai_usage per family, for limits and billing","planned")],
}
for zi,items in cols.items():
    x,w=Z[zi][0],Z[zi][1]
    for i,(t,s,st) in enumerate(items):
        box(x+12,BY+i*STEP,w-24,BH,t,s,st)
app_l=[("Web UI · App Router","SSR pages, design system","live"),
   ("Practice engine","Adaptive levels, page refs","live"),
   ("Tests & readiness","Portions, countdown, mix","live"),
   ("Timed mock tests","Opt-in, fresh retries, history","live"),
   ("Family & roles","Codes, guardians, learners","live"),
   ("Revision hub","Strong and weak topics","live"),
   ("Tour & feedback API","Rate-limited, honeypot","live"),
   ("Grade catalog","Boards, grades, move up","planned")]
app_r=[("Session · Firebase","ID token → httpOnly cookie","live"),
   ("Kid logins","Parent sets username and password","live"),
   ("AI routes","OCR, quiz, flashcards","live"),
   ("AI gateway","Model registry, metering","planned"),
   ("Access checks","Ownership on every route","live"),
   ("Health & telemetry","/api/health; OTel next","live"),
   ("Admin & tenancy","Schools, plans, quotas","planned"),
   ("Data rights","Export and delete a family","planned")]
x0=540+12; cw=(450-36)/2
for i,(t,s,st) in enumerate(app_l): box(x0,BY+i*STEP,cw,BH,t,s,st)
for i,(t,s,st) in enumerate(app_r): box(x0+cw+12,BY+i*STEP,cw,BH,t,s,st)

def arrow(x1,y1,x2,y2,label,dash=False,ly=None):
    d=' stroke-dasharray="6 4"' if dash else ''
    A(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#475569" stroke-width="2"{d} marker-end="url(#ar)"/>')
def pill(cx,cy,label):
    w=len(label)*6.1+14
    A(f'<rect x="{cx-w/2}" y="{cy-10}" width="{w}" height="20" rx="10" fill="#ffffff" stroke="#94a3b8"/><text x="{cx}" y="{cy+4}" font-size="11" font-weight="600" fill="#334155" text-anchor="middle">{e(label)}</text>')
# gaps: 270-300, 510-540, 990-1020, 1330-1360 -> arrows in the gaps at mid-height, labels along the zone bottom strip
gy=[(270,300),(510,540),(990,1020),(1330,1360)]
lbl=["HTTPS","HTTP(S)","OIDC · AI APIs","SDKs"]
for (a,b),l in zip(gy,lbl):
    arrow(a+1,455,b-3,455,l)
# labels in a strip under the boxes
A('<line x1="42" y1="752" x2="1638" y2="752" stroke="#e2e8f0"/>')
notes=[(150,"Browsers & apps over HTTPS (Vercel)"),(405,"TLS, WAF, CDN at the edge"),(765,"Client SDK checked by rules · Admin SDK checked in code"),(1175,"Firebase sign-in · AI through one gateway"),(1505,"Encrypted at rest · region pinned")]
for cx,t in notes:
    A(f'<text x="{cx}" y="{780}" font-size="11.5" fill="#475569" text-anchor="middle">{e(t)}</text>')

# content pipeline band
py=830
A(f'<rect x="30" y="{py}" width="1620" height="104" rx="14" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>')
A(f'<text x="50" y="{py+27}" font-size="15" font-weight="700" fill="#1e293b">Content pipeline</text><text x="190" y="{py+27}" font-size="12" fill="#475569">offline, run by the parent per grade; no AI on the quiz path</text>')
steps=[("School books","Portal PDFs, own child only"),("Extract & OCR","Page text, Hindi OCR"),("Write leveled bank","3 levels × 10 per chapter"),("bank:check","Options, dupes, wording"),("bank:import","Per family, replace by id"),("Firestore","chapters + banks")]
sx=50; sw=245; sg=22
for i,(t,s) in enumerate(steps):
    x=sx+i*(sw+sg)
    if i==5: x=1360+12; 
    A(f'<path d="M{x} {py+40} h{sw-14} l14 22 l-14 22 h-{sw-14} l{0 if i==0 else 14} -22 z" fill="#ffffff" stroke="#94a3b8"/>')
    A(f'<text x="{x+(22 if i else 12)}" y="{py+59}" font-size="13" font-weight="700" fill="#0f172a">{e(t)}</text><text x="{x+(22 if i else 12)}" y="{py+76}" font-size="11" fill="#475569">{e(s)}</text>')
A(f'<path d="M{1360+12+120} {py+40} V{ZY+ZH+2}" stroke="#475569" stroke-width="2" stroke-dasharray="6 4" fill="none" marker-end="url(#ar)"/>')

# cross-cutting
cy=956
A(f'<text x="30" y="{cy}" font-size="15" font-weight="700" fill="#1e293b">Cross-cutting</text>')
cc=[("Observability · pluggable","OpenTelemetry, Prometheus, Loki, Tempo,","Grafana, or the customer's own stack","#0ea5e9"),
    ("Security & privacy","OIDC, deny-by-default rules, server checks;","no child email, photos never stored","#6366f1"),
    ("CI/CD & quality","GitHub Actions: lint, types, unit tests, build;","E2E smoke after each Mac deploy","#22c55e"),
    ("Environments","Dev (emulators) · home host ·","cloud region(s) with the same image","#f97316")]
cwid=(1620-3*20)/4
for i,(t,a,b,c) in enumerate(cc):
    x=30+i*(cwid+20)
    A(f'<rect x="{x}" y="{cy+14}" width="{cwid}" height="86" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2" filter="url(#sh)"/><rect x="{x}" y="{cy+14}" width="{cwid}" height="5" rx="2" fill="{c}"/>')
    A(f'<text x="{x+16}" y="{cy+44}" font-size="14" font-weight="700" fill="#0f172a">{e(t)}</text><text x="{x+16}" y="{cy+66}" font-size="12" fill="#475569">{e(a)}</text><text x="{x+16}" y="{cy+84}" font-size="12" fill="#475569">{e(b)}</text>')
A('</svg>')
open(sys.argv[1],"w").write("\n".join(out))
