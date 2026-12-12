# Moving the kids' app to the Windows laptop (Release 1)

> **Status 2026-12-13:** this describes the Windows laptop as it runs today: the older version with Keycloak sign-in, on the same real Firestore. The family is moving to the free cloud address (Vercel, `setup-guide.md` §6) with Firebase sign-in, keeping all progress. Until the laptop moves over (ROADMAP Release 1.5, V5), **don't rebuild it with new code** (`cm up fun-learning --build`): the running app keeps working as is. Moving it over later means either stopping it (the kids use the Vercel address) or pulling and rebuilding with `.env.local` cleaned of the `KEYCLOAK_*` and `NEXTAUTH_*` lines.

A copy-paste checklist for one evening (about 2 hours). It works with any AI assistant or none: every step says what to run, what you should see, and what to do if you don't. Background and reasons: `docs/home-host.md`, ROADMAP → "Resume here".

**Already done on the Mac (2026-12-12):** the code is pushed; Firebase is ready (Authentication on, rules and indexes deployed, checked); both question folders are in the family's Google Drive folder "Lighthouse Curriculum"; the kids' Mac progress is in `fl-progress.json`.

**You need:** the laptop on the home Wi-Fi, Docker Desktop running, the Ubuntu (WSL) terminal, and from the Mac: `cm-secrets-fun-learning.enc` (plus its passphrase) and `fl-progress.json`, both downloaded from Drive into Windows **Downloads**.

> **For an AI assistant helping here:** read `CLAUDE.md` first (architecture and rules). Never commit `.env.local`, secrets, book files or `fl-progress.json`. Never set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` on this laptop: it uses the real Firestore. Change only what a step says.

---

## 0. Open the terminal and set two names

In **Ubuntu (WSL)**:

```bash
cd ~/dev/personal            # the folder that holds cm-infra, fun-learning, identity-platform
export WINUSER=$(cmd.exe /c "echo %USERNAME%" 2>/dev/null | tr -d '\r')
export IP=$(powershell.exe -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi').IPAddress" | tr -d '\r')
echo "Windows user: $WINUSER   Laptop IP: $IP"
set_env() { f=$1; k=$2; v=$3; if grep -q "^$k=" "$f"; then sed -i "s|^$k=.*|$k=$v|" "$f"; else echo "$k=$v" >> "$f"; fi; }
```

You should see your Windows user name and an address like `192.168.1.50`. If the IP is empty, run `ipconfig.exe` and use the **Wireless LAN adapter Wi-Fi → IPv4 Address**: `export IP=192.168.x.x`.
If you open a new terminal later, run this block again.

**Keep the IP fixed:** in the home router's admin page, reserve this IP for the laptop (often under "DHCP reservation" or "Address reservation"). Otherwise phones lose the app when the IP changes.

## 1. Get the code and the secrets

```bash
git -C cm-infra pull          # first, so cm itself is current
cm pull                       # every project repo: fun-learning, identity-platform, observability-platform, …
cm secrets import "/mnt/c/Users/$WINUSER/Downloads/cm-secrets-fun-learning.enc"     # asks for the passphrase
```

- Each repo should report updated or already up to date. Check: `git -C fun-learning log --oneline -1` shows `153b6ae` or newer, `git -C identity-platform log --oneline -1` shows `c001326` or newer (Grade 3/6 sign-up), `git -C cm-infra log --oneline -1` shows `8e534da` or newer (backup). If `cm pull` skips a repo because it has local changes, run `git -C <repo> status` and keep or discard them before pulling.
- If `cm secrets import` says a file differs and saved `….incoming`: keep the existing file, and copy the `FIREBASE_ADMIN_*`, `NEXT_PUBLIC_FIREBASE_*` and `NEXTAUTH_SECRET` lines from `fun-learning/.env.local.incoming` into `fun-learning/.env.local`, then delete the `.incoming` file.
- If `cm` isn't found: `cm-infra/bootstrap/setup.sh && exec bash` (see `cm-infra/WINDOWS-SETUP.md`).

## 2. Let phones reach the laptop

In **PowerShell as Administrator** (Start → type PowerShell → right-click → Run as administrator):

```powershell
New-NetFirewallRule -DisplayName "Fun Learning (LAN)" -Direction Inbound -Protocol TCP -LocalPort 3000,3510 -Action Allow -Profile Private
```

Windows Settings → Network & internet → Wi-Fi → your home network → **Network profile type: Private**.

## 3. Put the questions in the books folder

1. In File Explorer, make the folder **Documents → Fun Learning Books**.
2. In the browser, open the family's Drive folder "Lighthouse Curriculum". Right-click **Grade 3 – 2026-12-12 075903** → Download, and the same for **Grade 6 – …**. Drive gives a zip for each.
3. Extract each zip **into Fun Learning Books**. You must end up with exactly these, with `index.json` directly inside each:
   ```
   Documents\Fun Learning Books\Grade 3 – 2026-12-12 075903\index.json
   Documents\Fun Learning Books\Grade 6 – 2026-12-12 075903\index.json
   ```
   If extracting made an extra folder level (a folder inside a folder), move the inner folder up. Don't rename them.

Check from WSL:
```bash
ls "/mnt/c/Users/$WINUSER/Documents/Fun Learning Books"/*/index.json
```
Two lines, one per grade.

## 4. Settings for the laptop

```bash
E=fun-learning/.env.local
set_env $E NEXTAUTH_URL "http://$IP:3000"
set_env $E KEYCLOAK_ISSUER "http://$IP:3510/realms/fun-learning"
set_env $E NEXT_PUBLIC_USE_FIREBASE_EMULATORS false
set_env $E CURRICULUM_DIR "\"/mnt/c/Users/$WINUSER/Documents/Fun Learning Books\""
set_env $E CONTENT_HOST_DIR "\"/mnt/c/Users/$WINUSER/Documents/Fun Learning Books\""
set_env $E CONTENT_MACHINE home-laptop
set_env $E APP_UID "$(id -u)"
set_env $E APP_GID "$(id -g)"
set_env identity-platform/.env KC_PUBLIC_URL "http://$IP:3510"
grep -E "^(NEXTAUTH_URL|KEYCLOAK_ISSUER|NEXT_PUBLIC_USE_FIREBASE_EMULATORS|CURRICULUM_DIR|CONTENT_|APP_|FIREBASE_ADMIN_PROJECT_ID)=" $E
```

The last command should show your IP in the two URLs, `false`, the books folder twice, `home-laptop`, two numbers and `fun-learning-dev`.
If `identity-platform/.env` doesn't exist: `cp identity-platform/.env.example identity-platform/.env` and run that `set_env` line again.

## 5. Start the app

On an 8 GB laptop, start only what the kids need. The AI model server (`llm-platform`) takes several GB and is only used for "upload a photo" and AI quizzes, not for school-book practice:

```bash
grep -q "^COMPOSE_PROFILES=" fun-learning/.env.local && sed -i '/^COMPOSE_PROFILES=/d' fun-learning/.env.local   # the Mac's test database never runs here
docker rm -f fun-learning-firebase-emulator 2>/dev/null                                                         # in case an earlier start made it
cm stop llm-platform 2>/dev/null
cm up identity-platform                        # the login server (and the monitoring it's wired to)
cm up fun-learning --no-deps --build           # several minutes the first time
cd fun-learning
./scripts/configure-keycloak-realm.sh
./scripts/register-home-host.sh "http://$IP:3000"
curl -s -o /dev/null -w "%{http_code}\n" "http://$IP:3000/api/health"
cd ..
```

The last line prints `200`. `docker ps` should list `fun-learning` but **not** `fun-learning-firebase-emulator`. If the health check doesn't print `200`: `docker logs fun-learning --tail 50` shows why. A missing setting is named there; fix it in step 4, then `cm up fun-learning --build` again.

## 6. Accounts (in the browser on the laptop)

Use `http://<IP>:3000` (the real IP, **not** `localhost`), so sign-in works the same as on phones.

1. **Create an account** → **I'm a parent**. Note the **family code** on the Family page.
2. For each kid: sign out, **Create an account** → **I'm a student**, the **same name as on the Mac** (`Sunny`, Grade 6; `Kiddo`, Grade 3) and the family code. Usernames and passwords are new; write them down for the kids.
3. Sign in as the parent again.

## 7. Questions, then progress

1. Family → **Books**: both grades say **New, not imported yet**. Click **Import**, wait until both say **In the app** (about a minute).
2. Bring the Mac progress over, first as a dry run:
   ```bash
   cd ~/dev/personal/fun-learning
   npm ci                                  # once, so the scripts can run outside Docker
   npm run -s progress:move -- --import "/mnt/c/Users/$WINUSER/Downloads/fl-progress.json" --real
   ```
   It lists Sunny and Kiddo with their XP and rounds, and skips `Test` and `Test2`. If a kid shows "no match", the name differs: add `--map "Kiddo=<name used here>"`.
3. When the plan looks right, run the same command with `--apply` at the end.
4. Sign in as each kid: their XP shows, and **My history** has the Mac rounds.

## 8. Backup and tidy up

```bash
cm backup
rm "/mnt/c/Users/$WINUSER/Downloads/fl-progress.json" "/mnt/c/Users/$WINUSER/Downloads/cm-secrets-fun-learning.enc"
```

Also delete those two files from Google Drive and from the Mac's home folder.

## 9. Phones and tablets

- **Any phone or tablet now:** open `http://<IP>:3000` in the browser, sign in, then **Add to Home screen** (Android Chrome: ⋮ menu; iPhone Safari: Share).
- **Android app (optional, ~20 min):** GitHub → fun-learning → Actions → **Mobile build (manual)** → Run workflow with `http://<IP>:3000`; download the APK artifact and install it (`docs/mobile.md` → "Installing on the family's Android devices").
- **Check:** each kid finishes a round on one device and sees it on another.

---

## Later: new questions from the Mac

On the Mac, new questions end with a dated folder in `Documents/Fun Learning Books` (`npm run -s books:export`). Upload it to the Drive folder. On the laptop, download it into `Documents\Fun Learning Books` (extract the zip), then Family → **Books** → **Import**. Older folders can stay; the newest per grade is used.

## Updating the app on the laptop

```bash
cd ~/dev/personal/fun-learning && git pull && cm up fun-learning --no-deps --build
```

Make code changes on the Mac (where they're tested) and pull them here. On the laptop, change only settings (`.env.local`), so the two machines run the same code.

If the update changed `firestore.rules` or `firestore.indexes.json`, also run `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev` (after `npx firebase-tools login --no-localhost` once).

## If something goes wrong

| What you see | Fix |
|---|---|
| Sign-in page says "Invalid redirect" | Step 5's `register-home-host.sh` with the exact `http://<IP>:3000`; the IP must match `NEXTAUTH_URL`. |
| Sign-in loops back to the start | Open the app by IP, not `localhost`; check `NEXTAUTH_URL` and `KC_PUBLIC_URL` use the same IP, then `cm up fun-learning --build` and `cm up identity-platform`. |
| Family → Books shows no grades | Step 3's check fails, or `CONTENT_HOST_DIR` is wrong. Fix it, then `cm up fun-learning --build`. |
| Import shows ✗ | `docker logs fun-learning --tail 50`; or run `npm run -s books:import` in `fun-learning` to see the message. |
| A phone can't open the app | Same Wi-Fi? Network type Private? Step 2's firewall rule? Try `http://<IP>:3000/api/health` on the phone. |
| The IP changed after a restart | Reserve it in the router (step 0), then repeat steps 4 and 5 with the new IP. |
| Errors mentioning `localhost:8080`, `firebase-emulator`, "emulator", or a 403 right after sign-in | `git pull` (fixed on 2026-12-12 in `lib/firebase-admin.ts`), check `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` and no `COMPOSE_PROFILES` line in `.env.local`, then `cm up fun-learning --no-deps --build`. Don't edit `lib/firebase-admin.ts` on the laptop. |
| The laptop is very slow | `cm stop llm-platform`; check Docker Desktop → Settings → Resources (give WSL about 5 GB); close other apps while setting up. |
| A kid signs in but sees no progress, while the Family page shows it | The progress sits on a profile their login doesn't open. Family → that card → **Give to login** → pick the kid's login (the kid signs in once first). `npm run -s family:check -- --real` shows which login opens which profile. |
| Kids' pages fail to save ("permission") | `APP_UID`/`APP_GID` in step 4, then `cm up fun-learning --build`. |
