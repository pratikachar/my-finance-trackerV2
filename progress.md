# FinTrack — Personal Finance Tracker

## Project Architecture

```
fintrack/
├── index7.html            # GENERATED fast build (do not hand-edit) — ship this
├── src/app.jsx            # App source (all UI/logic) — edit this
├── src/index.template.html# HTML shell (head/styles/splash) with build placeholders
├── build.mjs              # Precompiles src/app.jsx → index7.html (inlines React)
├── vendor/                # React 18.2 + ReactDOM UMD production builds (offline, no CDN)
├── package.json           # devDeps (@babel/core, @babel/preset-react) + build scripts
├── index5.html            # Main app v5 (stable, old runtime-Babel build)
├── index6.html            # Main app v6 (old runtime-Babel build)
├── test-react.html        # Minimal React CDN test
└── progress.md            # This file
```

> **Workflow (important):** edit **`src/app.jsx`** (or `src/index.template.html`), then run
> `npm run build` (or `npm run watch` while editing). This rewrites **`index7.html`**, which is
> the single self-contained file to wrap into an APK / upload. Never edit `index7.html` directly.

### Why the build step exists (startup performance)
- Old v7 loaded React + ReactDOM + **Babel-standalone (2.9 MB)** from cdnjs and transpiled
  the 163 KB JSX **in the browser on every launch**. Measured: DOMContentLoaded ≈ **3.7 s**
  (Babel transform alone ≈ 3.5 s; first render at ≈ 4.0 s on a desktop).
- New build precompiles JSX with `@babel/core` (classic runtime), inlines React + ReactDOM
  from `vendor/`, and removes Babel entirely. Measured: DOMContentLoaded ≈ **0.13 s**,
  first contentful paint ≈ **0.19 s**, **0 network requests** (works fully offline).
- `index7.html` is now ~295 KB (was ~170 KB, but previously pulled ~3 MB of scripts).

### Rebuild commands
- `npm install` (once) — installs Babel devDependencies
- `npm run build` — regenerate `index7.html`
- `npm run watch` — rebuild on save of `src/app.jsx` / `src/index.template.html`


## Data & Storage
- Entries/budgets/goals: localStorage key `fintrack_v6`
- PIN: localStorage key `fintrack_pin`
- Starred entries: `fintrack_starred`
- Loans: `fintrack_loans` · Net worth items: `fintrack_networth`
- Theme: `fintrack_theme` · PWA manifest injected as inline blob URL
- ⚠️ All data is **local only** — uninstalling the APK wipes everything. Export JSON backup before upgrading.

## ✅ Features in index7.html (v7)

### Core (from v5/v6)
- Dashboard: health score, summary cards, smart insights, cash/bank balances
- Income/Expense/Transfer tracking, daily/weekly/monthly views, advanced filters
- Budgets with rollover & alerts, Savings goals, Investment guidance (SIP, allocation, cards)
- Dark mode, Undo (10 steps), Tags, Search, Category management, Recurring transactions
- Export CSV/JSON, Import JSON, Custom SVG charts, Mobile-responsive

### NEW in v7
1. **🔐 PIN lock** — optional 4-digit PIN; Set/Unlock from header or Settings. Forgot PIN → reset ALL data.
2. **👁 Quick-glance hide** — eye toggle in header masks every amount app-wide (uses global `INR`/`sINR` hide flag).
3. **📊 Running balance** — each tracker entry shows cumulative balance after that entry.
4. **🗓 Spending heatmap** — dashboard calendar grid colored by daily spend intensity (today marked).
5. **📋 Periodic report** — copies a plain-text monthly summary to clipboard (Data tab).
6. **💳 Loans / Debt tracker** — add/edit loans; auto EMI calculator (P×r×(1+r)ⁿ); next-EMI date with due banner + "Due" badge.
7. **🏦 Net worth tracker** — Assets (PPF, MF, FD, SGB, NPS, Real Estate, etc.) & Liabilities (loans, cards) via dropdown; SIP recurring + projected value; SIP-due reminders.
8. **🧾 Tax calculator (India)** — New/Old regime, 80C/80D/other deductions, cess, effective rate.
9. **👆 Swipe-to-delete** — swipe left on an entry row to reveal Delete (mobile gesture).
10. **⭐ Favourite entries** — star icon pins entries with gold border.
11. **📦 Batch entry** — paste `Amount,Category,Note,Mode` lines; bulk add.
12. **🔔 Auto-backup reminder** — toast on 1st of each month.
13. **📱 PWA manifest** — inline blob manifest for standalone APK behavior.

### Tabs (10, scrollable on mobile)
Dashboard · Tracker · Analytics · Budget · Goals · Loans · NW · Invest · Tax · Settings

## 🐛 Bug Fixes Applied (v7)
- **Babel parse error**: `scale` SVG icon had two `<path>` without fragment wrapper → wrapped in `<>…</>`.
- **PIN set broken**: header "Set PIN" button missing `setLocked(true)` → added so lock overlay appears.
- **PIN set cancel**: added ✕ close button on PIN setup overlay (only when no PIN set yet).
- **NW tab crash**: `React.useState` inside conditional render function violated rules of hooks → moved `editNwId`/`editLoanId` state to App level.
- **Forgot PIN reset silent**: confirmation popup `zIndex:9999` was behind PIN overlay `zIndex:99999` → raised confirm to `zIndex:100000`.
- **Quick-glance partial**: `INR`/`sINR` now honour global `window.__hideAmt` so ALL amounts hide.
- **NW dropdown not bound to type**: dropdown showed all asset+liability options regardless of toggle, and "Other Liability" appeared twice (duplicate). Now filtered by selected type; switching toggle clears the name; "+ Other (custom name)" reveals a text input. Option arrays trimmed of embedded "Other" entries.
- **Dead `renderRecurring` removed**: orphaned function (no tab rendered it) contained hooks → eliminated hook-smell.
- **Unified reminders**: `reminders` useMemo at App level computes SIP-due (±3d of contribution day, month-boundary aware) and EMI-due (≤7d of nextDate) → shown as Dashboard "Due Soon" banner, per-tab banners (Loans/NW), and a toast on app open. Global `calcEMI` helper added.
- **`calcEMI` was local inside renderLoans** (inaccessible from App-level code) but already existed as global `const` at top of file → removed the local copy; all callers use the global.
- Added `bell` SVG icon for reminder UI.

## NEW in v7 (continued)
- **SIP separated from one-time assets**: NW tab now has two distinct sections — "Assets & Liabilities" (one-time items, no SIP fields, edit/pencil icon) and "SIP / Recurring Investments" (separate form with monthly + rate + startDate + current value). Two `showNwForm`/`showSipForm` modals. SIP projected value still counted toward total assets.
- **Custom-name for assets/SIPs**: explicit `custom` boolean on each form; select uses `__custom` sentinel value reliably; text input appears only when custom selected.
- **Auto-payment detection** (`checkAutoPayment`): called in `saveForm` for new expenses — matches amount to EMI (±2%, within -3/+7d window) → advances `nextDate`, increments `paid`; matches to SIP monthly amount (±2%, within ±3d) → sets `lastPaid` so reminder skips that cycle.
- **Reminders skip paid SIP**: SIP reminders compute due date per cycle; if `item.lastPaid` shares the same month-year, the reminder is excluded that cycle.
- **Splash screen**: plain HTML/CSS overlay (`#splash`) in `<body>` shows instantly before React loads; hidden by `useEffect` on mount (fade-out after 100ms). Improves perceived load time.
- **Edit buttons in NW lists**: pencil icon added to all asset/liability/SIP cards alongside delete for inline editing.

## NEW in v7 (continued)
- **Loan "Completed" toggle**: each active loan card has a green checkmark button to mark the loan as completed (with dimmed card + strikethrough + "Completed" section) and a reopen button to restore it. Completed loans are excluded from EMI reminders (`!l.completed` in both App-level reminders and `checkAutoPayment`) and shown in a separate faded section at the bottom.
- **SIP "Closed" toggle**: each active SIP card has a green checkmark button to mark it as closed (dimmed, strikethrough, separate "Closed SIPs" section) with a reopen button. Closed SIPs are excluded from projection (`calcSIPValue` not applied — only current `i.value` counted), excluded from SIP reminders (`!i.closed`), and skipped in auto-payment detection.

## Verified
- `calcEMI` is a single global `const` (line ~47); no redeclaration.
- `checkAutoPayment` uses `loans`, `netWorthItems`, `saveLoans`, `saveNetWorth`, `calcEMI` — all in App closure or global.
- Splash overlay shows/hides correctly via `classList.add("hide")`.
- Braces/parens balanced; no hooks inside render functions; loads as standalone APK via inline manifest.

## 🩹 Latest fixes (index7.html only — Dec 2026)

### 14. Visible Delete button on every transaction row
- Each row in **Tracker → Entries** now has a red trash icon button (`aria-label="Delete"`) next to the edit button; works for **transfers too** (they only had a `TRF` badge before).
- Delete goes through `delEntry()` → confirmation dialog ("Delete this transaction?" / "Delete this transfer (both sides)?"). Confirming removes the entry (and both legs for transfers) and saves to localStorage.
- Existing swipe-to-delete touch gesture kept; the button also clears `swipedId`.
- Dashboard "Recent Transactions" has no inline delete — it links to Tracker via "View all"; all deletion happens in Tracker.

### 15. Save-form validation with notifications (`saveForm`)
- **Amount**: empty / non-numeric / ≤ 0 now shows toast `⚠️ Transaction amount must be greater than zero` instead of silently doing nothing (new entries *and* edits).
- **Date**: empty or invalid date now shows toast `📅 Please enter a valid date` and blocks saving. Previously a cleared date saved a ghost entry that never appeared in any view (month/week/day filters match on `e.date.slice(0,7)`).
- Added strict global helper `isValidDateStr(s)` (YYYY-MM-DD + real calendar date, rejects `2026-02-31`) and `todayLocal` (local-time today, avoids UTC off-by-one from `toISOString`).
- **Data repair on load**: entries already saved with a blank/invalid date are re-dated to today so they re-appear in the list, with a one-time toast ("Some entries had no date — set to today…").

### Verified in browser (index7.html)
- No console errors on load; Babel compiles.
- Amount 0 → amount toast, modal stays open, nothing saved.
- Date cleared → date toast, modal stays open, nothing saved.
- Valid entry → shows in Tracker; trash icon → confirmation → Confirm → row and localStorage removed.
- Transfer row shows `TRF` + trash icon; layout fits without horizontal overflow.

## ⚡ Startup performance rework (precompiled build)
- **Root cause:** `babel-standalone` (2.9 MB) was transpiling the 163 KB of JSX in the browser
  on every launch. Measured marks: Babel script ready at 227 ms, but the app script only
  started executing at **3.74 s** (≈3.5 s inside Babel). First render ≈4.0 s.
- **Fix:** `build.mjs` precompiles `src/app.jsx` with `@babel/core` + `@babel/preset-react`
  (`runtime: "classic"`, compact) and inlines it together with React/ReactDOM (vendored from
  `vendor/`) into `index7.html`. No CDN, no Babel, no runtime JSX compilation.
- **Result (same machine, cold reload):** DOMContentLoaded **3743 ms → ~130 ms**,
  first contentful paint **~520 ms → ~190 ms**, network requests **3 → 0**.
- Splash now hides immediately on mount (removed the artificial 100 ms delay; fade 0.35 s → 0.2 s).
- Regression-tested after switching to the compiled build: all 10 tabs render with no console
  errors; add-entry amount/date validation, save, tracker list, delete + confirmation all work.
- `index7.html` is now **generated** — edit `src/app.jsx` and run `npm run build`.
- Existing code/features unchanged; only packaging + splash timing changed.
- If the Netlify site is used, copy the regenerated `index7.html` over `netlify/index.html`
  (that folder is an older deployment mirror; left untouched here).

## Next steps (optional)
- Decide whether Dashboard "Recent Transactions" should also expose inline delete (currently Tracker-only).
- Add `required`/red-border styling on the Date & Amount inputs for extra visual feedback.
- Consider replacing `toISOString().slice(0,10)` dates elsewhere (e.g. `openAdd`, recurring generator) with `todayLocal` to avoid UTC date drift late at night in IST.

## 🔜 Not planned (out of scope for local-only app)
- Cloud sync / server backend
- PDF export (use CSV/JSON + share instead)
- Multi-currency

## PWA install button fix (index.html, Dec 2026)
- User converted app to PWA (manifest.json, service-worker.js, icons/, favicon.ico; renamed build to index.html).
- **Bug found:** install <script> ran BEFORE the <button id="installBtn"> markup, so getElementById returned null -> addEventListener threw; button was also a bare unstyled element at the page bottom outside the app UI.
- **Fix (index.html only):**
  - Early head listener captures `beforeinstallprompt` (`preventDefault` + stores in `window.__ftInstallPrompt` + dispatches `ft:install-available`) so the event is never missed.
  - Floating purple pill "Install app" button (bottom-right, safe-area aware, z-index 250) shown only when installable; hidden in standalone mode; hides on `appinstalled` or accepted prompt.
  - Click uses `deferredPrompt.prompt()` / `userChoice`; falls back to a small instruction sheet on iOS/unsupported browsers (Share -> Add to Home Screen).
  - Service worker registration kept, errors caught.
  - Disabled the old runtime blob-manifest injection (`if(true)return;`) so only `manifest.json` is used (previously injected blob had stale start_url index7.html).
- Verified: app loads with 0 console errors, all tabs fine; simulated install-available shows button; click opens sheet when no prompt; simulated prompt accepted -> prompt called + button hidden + prompt cleared.
- Note: real `beforeinstallprompt` requires HTTPS (or localhost), valid manifest+SW, and app not already installed - it never fires on file://.
- index.html is the compiled/generated build; if rebuilt via build.mjs and replaced, this install-button patch + manifest links must be re-applied (src/app.jsx not updated per user instruction to touch only index.html).

## PWA install button — round 2 (index.html, Dec 2026)
- Symptom: button still not appearing and browser address-bar install icon gone (was there earlier).
- Causes identified:
  1. Button was gated on `beforeinstallprompt`, which Chrome does NOT fire (and hides the address-bar icon) when the PWA is already installed; Brave/Firefox also never fire it.
  2. Service worker is cache-first with a fixed cache name, so an old cached index.html can keep being served after deploying the new one.
  3. If deployed from the `netlify/` folder: that folder has NO manifest.json / service-worker.js / icons/ -> not installable -> no icon, no event.
- Fixes in index.html:
  - Button now ALWAYS shows (except in standalone/installed app mode) — immediately on iOS, after 500 ms otherwise even if beforeinstallprompt never fires. Clicking uses the native prompt when available, else opens the manual instructions sheet (text notes the app may already be installed).
  - `canShow` guard so the 500 ms fallback timer can't re-show the button after an accepted install/appinstalled.
  - SW registration is now versioned (`service-worker.js?v=<build>` with updateViaCache:none + reg.update()) so each deploy re-installs the worker and refreshes the cached index.html; one-time reload on controllerchange.
- Verified in preview: button visible with no event; no console errors; simulated beforeinstallprompt -> native prompt called, accepted -> button hides and stays hidden; sheet opens with updated text.
- To see it on the real device after deploying: clear the old SW once (DevTools > Application > Clear site data, or unregister SW / fresh browser), and confirm manifest.json + service-worker.js + icons/ return 200 on the site. If the PWA is already installed, Chrome intentionally hides the address-bar install icon and won't fire the prompt; the fallback button still appears in a browser tab.
