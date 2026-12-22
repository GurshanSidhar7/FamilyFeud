# Cousin Showdown

**[Play Cousin Showdown](https://cousin-showdown.vercel.app/)** · [Join a room](https://cousin-showdown.vercel.app/join)

A survey game for two teams at a time. Host from a laptop, send the public board to a TV, and optionally invite phones to buzz in. The title art, stage, lighting, animation and synthesized music are original. The 16 included surveys use simulated results.

## Play locally

Use Node.js 24.12 or newer in the 24.x line and npm. The first installation downloads packages. You do not need Firebase, a login, a payment method or an environment file.

```sh
npm install
npm run dev
```

Open the URL printed by Vite on the same laptop. **Practice Hosting** starts a separate two-round tutorial. Use **Start New Game → Local Mode** for an event.

For a game night, build and serve the production site. The production build includes the offline cache.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open [the local production build](http://127.0.0.1:4173) in a current Chrome or Edge browser. Leave the preview command running to serve the files locally, even if the Wi-Fi goes out. You can also visit the deployed HTTPS site, wait for the first successful page load and cache installation, then try a reload with Wi-Fi off **before** the event. The browser can evict offline files. Keep a local build as a backup. Use the same address and profile because local games, custom surveys and settings are scoped to the website origin. Development and production preview use different ports. Opening index.html directly from disk is unsupported.

## Host a match

1. Connect the laptop to the TV. In system display settings choose **Extend** and keep the laptop as the main display. Mirroring would show the answer key.
2. Enter the title, host, optional prize and match count. Teams can have different sizes or no manual roster. Use **Add** after each name. For phone players, let them join from their devices to avoid duplicate roster entries. Each match uses two selected teams.
3. Pick rounds, multipliers, strikes and questions. The default format has five rounds and reserves one tiebreaker. A score limit of zero plays the full match. Manual selection follows click order, including the reserved tiebreaker after each match's regular questions. Bonus mode requires five additional questions per match. Played questions are excluded unless explicitly allowed. If there are too few, reduce the rounds, add surveys, change category or allow previously played questions.
4. Open the studio. Click **Launch TV Display**, allow pop-ups if necessary, move the new window onto the TV and select **Fullscreen**. Move the pointer to reveal the controls. Select **Enable sound** on one TV. Test sound and animation from the studio. The other windows stay silent during play. Settings control the volume, effects, music and motion.
5. **Start match** introduces the round. Read the private prompt, then **Start face-off** shows it to the audience and opens buzzing. Pick a team manually, accept a phone buzz, or override it. The highest-ranked answer wins control. A miss by both players reopens the face-off. The winner chooses **Play** or **Pass**.
6. Judge answers by meaning. Reveal a matching row or give a strike. At the strike limit select **Offer steal**. One response decides who wins the bank. The multiplier applies once. Subsequent reveals add no points. Review the board, complete the round and follow the next highlighted action.
7. In sudden death a correct response breaks the tie. A miss reopens buzzing. For the speed round, keep player two out of earshot during player one's attempt. Select the closest answer or pass before the timer expires. A repeated match asks for a new response. Only the combined result is shown at the end.
8. **Controls** provides manual awards, corrections, skip, restart and end game. **Saved Games** resumes a room. Reload a disconnected TV or use **Reconnect** from the host. The browser reserves one active host tab per room. Returning to the menu leaves the save intact.

| Key | Host action |
| --- | --- |
| 1–8 | Reveal an eligible answer |
| X | Mark a miss or strike |
| U | Undo the last game action, up to 12 steps |
| Space | Pause or resume |
| N | Take the available next step |
| M | Mute or unmute |
| Escape | Dismiss a dialog |

Shortcuts are disabled during text entry and in dialogs. Pause stops the speed timer. Blank screen hides the TV. Hide question removes the prompt. Private controls stay on the laptop.

### Question packs

Open **Question Bank** to search, filter, duplicate, edit, deactivate or reorder answers. Save each edit. The bank persists in browser storage. Use JSON for a full backup. Import appends by default and offers a confirmed replacement option. CSV uses one row per answer, with columns `group,prompt,category,active,text,points,aliases`. The group identifies one survey. CSV exports escape spreadsheet formulas. Paste bulk questions with blank lines between surveys.

```text
Name a hot drink.
Tea 55
Coffee 45

Name a picnic snack.
Chips 63
Fruit 37
```

Each question needs 2–8 answers with integer points from 0 to 9999. Totals other than 100 are allowed. The questions in [src/questions.json](src/questions.json) are public and downloadable. Never put secrets or a private pack into the source tree or public assets. Import a private pack on the host's own browser. Only the selected online game deck and its undo history are sent to the owner-only database path. Export a backup before changing browsers or clearing data.

## Activation checklist for one public website

Complete this section only to enable phones and internet play. Local play stays available when any of the five Firebase values is absent.

### 1. Set up Firebase on Spark

- [ ] Go to [Firebase Console](https://console.firebase.google.com/), create a project and keep the **Spark** plan. Analytics is optional. Do not enable billing. Use a dedicated project because these rules replace the default database rules.
- [ ] Open **Build → Authentication → Get started → Sign-in method**, enable **Anonymous** and save. Players need no registration. See [Anonymous Authentication](https://firebase.google.com/docs/auth/web/anonymous-auth).
- [ ] Open **Build → Realtime Database → Create Database**. Choose a region near the players, start in **Locked mode**, and copy the full HTTPS database URL shown in the Data tab. Use Realtime Database specifically. See [database setup](https://firebase.google.com/docs/database/web/start).
- [ ] In **Realtime Database → Rules**, replace the entire editor with [database.rules.json](database.rules.json) and click **Publish**. Confirm that the top-level reads and writes default to false. The JSON is also deployable with the optional CLI commands below. Use one of the two methods.
- [ ] In **Project settings → General → Your apps**, register a **Web** app using the web icon. Firebase Hosting is unnecessary. Open the SDK configuration object. See [web app setup](https://firebase.google.com/docs/web/setup).
- [ ] Copy the five matching values below. If `databaseURL` is absent, use the exact URL from the database's Data tab. Do not guess the region suffix.

| Environment variable | Web app setting |
| --- | --- |
| VITE_FIREBASE_API_KEY | apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | authDomain |
| VITE_FIREBASE_DATABASE_URL | databaseURL |
| VITE_FIREBASE_PROJECT_ID | projectId |
| VITE_FIREBASE_APP_ID | appId |

Vite exposes these web configuration values in the client bundle. Access control depends on authentication and the published rules. Never use an Admin SDK key, private key, service-account file, deployment token or room password in these variables. [.env.example](.env.example) intentionally contains empty fields. For optional local testing against your own project, run `cp .env.example .env.local`, fill it in and restart Vite. Populated environment files are ignored by Git. Do not put real credentials in the example.

Optional CLI publication from this folder after installing dependencies, replacing YOUR_PROJECT_ID with the project ID.

```sh
npx firebase login
npx firebase deploy --only database --project YOUR_PROJECT_ID
```

### 2. Publish on Vercel Hobby

- [ ] Put the source folder in your own Git repository and push it to your preferred supported Git provider. Include package-lock.json, .env.example, database.rules.json, firebase.json and vercel.json. Exclude local environment files, logs, build output and node_modules. Alternatively use the CLI below without a Git provider.
- [ ] Sign in to [Vercel](https://vercel.com/new) under a personal **Hobby** project. Select **Add New → Project** and import the repository. Choose the directory that contains package.json as the root and **Vite** as the framework.
- [ ] In project settings select **Node.js 24.x**. Use `npm ci` to install, `npm run build` to build, and `dist` as the output directory. [vercel.json](vercel.json) supplies SPA rewrites for direct links, refreshes and QR codes. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
- [ ] In **Environment Variables** add all five values to **Production**. Paste values only, without quote marks. Add Preview values only if you want those builds connected too. Keep the emulator flag unset.
- [ ] Click **Deploy**. If settings were entered after the initial deployment, **Redeploy** so Vite rebuilds the bundle. For CLI deployment use `npx vercel` to create or link the project, set the production variables in the dashboard and run `npx vercel --prod`.
- [ ] In Firebase **Authentication → Settings → Authorized domains**, check the production hostname and add it if absent, without the scheme or path. If you restricted the web API key by referrer, allow your production origin. Keep the Firebase-provided authDomain value.
- [ ] Open the production URL in a signed-out browser. The production site should open without Vercel login. Use the stable production domain for everyone. Close all old site tabs and reopen after a redeploy so a newly installed service worker can activate.

### 3. Verify on real devices

- [ ] At the production URL select **Start New Game → Online Mode**. Set an optional room password. Finish setup and open the room button in the studio to see the six-character code, QR and invitation link.
- [ ] Open the same production site on two phones. Choose **Join Room** and enter the code, or scan the QR. Provide a password separately. Choose **Play**, enter a name and pick a team. **Watch** is for spectators. Choose **TV** on an additional screen. One browser profile shares one anonymous identity.
- [ ] Confirm the guest list, lock the room, start a face-off, press both buzzers and verify only one winner. Test reset, manual override, refresh and an answer reveal. Use a different browser profile to verify the room lock blocks a new player.
- [ ] Delete the test room from the host's room controls. Keep the same host browser profile for a live game. Clearing site data or losing the anonymous identity removes host access. There is no account recovery or host transfer.

## How synchronization and privacy work

The app uses a pure TypeScript state machine, React, Zustand preferences, Tailwind, Motion, Lucide icons, locally installed fonts and Web Audio. No application server runs between games.

- **Local** uses BroadcastChannel, a room-specific public snapshot in localStorage, heartbeats and storage events. Web Locks guard against a second host tab. The TV reads only the projected board. Local windows share one trusted browser origin. Anyone with access to that laptop's browser storage can inspect private local saves.
- **Online** loads the modular Firebase client on demand. Anonymous Auth identifies the room owner and devices. Each guest gets a UID-specific access ticket after the rules check the optional password proof. The host can lock admission and revoke a UID. A new profile gives a new anonymous identity, so keep the room locked after admission. Passwords and codes suit casual private gatherings. There is no server-side rate limiter for password guesses. Use a unique room password and share it privately.
- **First buzz** uses a [Realtime Database transaction](https://firebase.google.com/docs/database/web/read-and-write) on one empty winner slot, with speculative local wins disabled. The rules verify player identity, active team, open status, epoch and an empty slot. Reset changes the epoch so delayed requests cannot claim the next slot. Database commit order decides the result. Network latency can affect that order.
- **Expiry** is 12 hours from room creation. Reads and writes are limited by server time. Open clients also stop the room at the deadline. A new online connection looks up at most 25 expired entries older than one minute and attempts atomic cleanup. Physical deletion can wait until the next online visit. The host can delete a room immediately. No paid scheduler is required.
- **Recovery** restores committed online state from the private room record. If internet access fails, online clients reconnect automatically. Wait until saving completes before closing the host. Local Mode is independent and does not convert a live online session.

### Realtime Database layout

| Path | Contents and access |
| --- | --- |
| rooms/CODE/owner, expires, cleanup | Immutable host UID, deadline and random cleanup identifier |
| rooms/CODE/private | Owner-only JSON archive with pack versions, game and undo history |
| rooms/CODE/public | Admitted audience JSON with scores, current prompt, numbered slots, revealed answers and audio cues |
| rooms/CODE/secret, tickets/UID, blocked/UID | Unreadable password verifier, admission proof and removal markers |
| rooms/CODE/members/UID | Validated display name, role and team. Guests can change their own seat in the unlocked lobby |
| rooms/CODE/displays/UID/WINDOW | TV presence removed on disconnect |
| rooms/CODE/open, epoch, locked, lobby, left, right | Host-controlled flags and playing team IDs used by the rules |
| rooms/CODE/winner | First eligible UID and buzzer epoch. Only the host can clear it |
| expiry/RANDOM_ID, lookup/RANDOM_ID | Bounded deadline index and code lookup accessible for cleanup after expiry |

Clients never read a parent room or enumerate live codes. Derived permissions are maintained in [scripts/rules.mjs](scripts/rules.mjs). After changing that generator, run `node scripts/rules.mjs`, rerun the rules tests and republish the JSON. The rules use [Firebase rule conditions](https://firebase.google.com/docs/database/security/rules-conditions).

## Free-tier monitoring

Use [Firebase pricing](https://firebase.google.com/pricing) to check the current limits. At setup, Spark lists **100 simultaneous Realtime Database connections, 1 GB stored and 10 GB downloaded per month**. These are shared across rooms in the project. Budget for each host, phone, TV and spectator. Leave headroom for reconnects. Use **Realtime Database → Usage** to check connections, storage and downloads after rehearsals. Review **Authentication → Users** for unexpected anonymous account activity. See [database monitoring](https://firebase.google.com/docs/database/usage/monitor-usage).

Use the [Vercel Hobby dashboard](https://vercel.com/docs/plans/hobby) for a personal game night. Check **Usage** for requests and data transfer. This is static hosting, with no Vercel functions, paid services or scheduled jobs. Keep old rooms closed and public invitations off social media. Public visitors can create rooms, and a surge of users can exhaust a shared free quota. Stay on the free plans, check usage before large events and keep the offline build ready.

## Development and verification

Use a current JDK (21 or newer) for Firebase emulation. The first emulator and Playwright installations need network access. All automated Firebase tests use a local demo project. No Firebase login or production values are needed.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:rules
npm run test:online
```

The local browser suite builds its own offline copy under `test-results/`. Both browser suites exclude live Firebase settings, even when `.env.local` is present. On macOS or Linux, prefix a browser command with `PW_CHROME=1` to use installed Google Chrome instead of Playwright Chromium. Run the suites sequentially because they share a preview port. Deliberate permission denials are expected in the rules test output. For interactive multiplayer rehearsal, run the following in separate terminals and open the printed local URL in separate browser profiles.

```sh
npx firebase emulators:start --project demo-showdown --only auth,database
VITE_LOCAL_EMULATORS=true npm run dev
```

The emulator switch works only in Vite development. Tests cover the initial bank, game phases, scoring, ties, speed round, undo, projection, cached offline reload, multi-window isolation, storage fallback, guest permissions, two concurrent TV displays, player lockout, moderation and expiry.
