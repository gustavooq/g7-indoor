# Mídia Indoor (Android TV & Tablet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-cost, 24/7-stable indoor media system consisting of a fullscreen Android TV/Tablet Player (`.apk` via Capacitor) and a remote Admin Web Panel (`/admin`) with independent per-TV configuration, code pairing, Google Drive atomic offline caching, Brazilian RSS news, Open-Meteo weather, AwesomeAPI quotes, and Firebase Spark (Firestore + RTDB + Auth + Hosting).

**Architecture:** Single React + TypeScript + Vite repository (`c:\Users\gusta\Documents\Aplicativos\midia-indoor`) serving `/admin` (hosted on Firebase Hosting) and `/player` (packaged into an Android `.apk` via Capacitor with native HTTP, filesystem cache, brightness, free-storage, WakeLock, and Android 10+ boot support). Firestore stores low-write configuration documents (`devices/{deviceId}`, `users/{ownerUid}`, `pairingCodes/{code}`), while Firebase Realtime Database (RTDB) handles high-frequency presence/telemetry via `onDisconnect()`.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS, Vitest, Testing Library, Firebase SDK v11 (Auth, Firestore, RTDB), Capacitor 6 (`@capacitor/core`, `@capacitor/android`, `@capacitor/filesystem`, `@capacitor/preferences`, `@capacitor-community/keep-awake`), `qrcode.react`, `lucide-react`, JDK 21 (`D:\Dev\jdk-21`), Android SDK (`D:\Dev\android-sdk`).

**Spec:** `c:\Users\gusta\Documents\Aplicativos\midia-indoor\docs\superpowers\specs\2026-12-10-midia-indoor-design.md`

## Global Constraints
- Minimum Android SDK: `minSdk 28` (Android 9+); horizontal 16:9 layout in v1.
- Zero-cost infrastructure: Firebase Spark (Firestore + RTDB + Auth + Hosting), Open-Meteo, AwesomeAPI, public RSS, Google Drive API v3 (free read-only key).
- Per-TV independent config: every TV has its own `devices/{deviceId}.config`; editing one TV never mutates another (only optional one-time "Copy from another TV").
- Player authentication: Firebase Anonymous Auth (`signInAnonymously()`) bound as `playerUid` during code pairing.
- Telemetry in RTDB (`status/{deviceId}` with `onDisconnect()`), never 60s Firestore writes.
- WebView 24/7 video stability: zero `<video>` crossfade (explicit `pause()`, clear `src`, `load()` before next), disk-only downloads via `CapacitorHttp.downloadFile` + `Capacitor.convertFileSrc()` (never Base64), `mediaPlaybackRequiresUserGesture = false`, per-slide watchdog, daily 03:30 reload.
- Atomic Google Drive downloads (`.tmp` + `size` check + rename), `md5Checksum`/`modifiedTime` diffing, per-file cap (`maxFileSizeMB`, default 150 MB), reject `.mkv`/`.mov`, cache cap (`maxCacheMB`, default 500 MB) + orphan cleanup.
- Stale data TTL: omit weather/quotes if > 12h old, omit RSS if > 48h old.
- All Gradle/Android builds MUST use `D:\Dev` (`JAVA_HOME`, `ANDROID_HOME`, `GRADLE_USER_HOME`); never write large caches to `C:`.

## Review Focus
1. **Corrupted partial video download on Wi-Fi drop** — `.tmp` file whose size mismatches API `size` must be deleted and never promoted to active cache (pinned in Task 4).
2. **Stale weather/RSS after multi-day offline outage** — weather > 12h or RSS > 48h must be omitted from the slide queue while Drive media and valid notices keep playing (pinned in Task 2).
3. **Google News / Brazilian RSS missing image tags** — feed items without `media:content`/`enclosure` must gracefully produce `imageUrl: null` and render a clean typographic card (pinned in Task 3 & Task 6).
4. **Night mode crossing midnight (e.g., `22:00` to `06:00`)** — time-window check must handle wrap-around midnight correctly (pinned in Task 2).
5. **Cloning config from another TV** — copying config from TV A to TV B must deep-clone `config` so subsequent edits to TV B never mutate TV A (pinned in Task 7).

---

### Task 1: Project Scaffolding, Shared Types & Firebase Rules

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `capacitor.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`
- Create: `src/types/models.ts`
- Create: `src/lib/firebase.ts`
- Create: `firestore.rules`, `database.rules.json`, `firebase.json`, `.env.example`, `SETUP-FIREBASE.md`
- Test: `src/types/__tests__/models.test.ts`

**Interfaces:**
- Produces: `DeviceConfig`, `DeviceDoc`, `DeviceStatus`, `NoticeItem`, `DriveMediaItem`, `RssItem`, `WeatherData`, `QuoteItem`, `SlideItem`, `createDefaultDeviceConfig(): DeviceConfig` in `src/types/models.ts`; `auth`, `db`, `rtdb`, `isFirebaseConfigured()` in `src/lib/firebase.ts`.

- [ ] **Step 1: Initialize Vite + React + TypeScript + Tailwind + Vitest + Capacitor dependencies in `c:\Users\gusta\Documents\Aplicativos\midia-indoor`**
  Create `package.json` with scripts `dev`, `build`, `test`, `cap:sync`, `android:apk`, plus `vite.config.ts`, `vitest.config.ts` (`environment: 'jsdom'`), `tsconfig.json`, `capacitor.config.ts` (`appId: 'com.midiaindoor.player'`, `appName: 'Midia Indoor'`, `webDir: 'dist'`, `CapacitorHttp: { enabled: true }`). Run `npm install`.
- [ ] **Step 2: Write failing test for `createDefaultDeviceConfig()` in `src/types/__tests__/models.test.ts`**
  Assert defaults: `drive.imageDurationSec === 10`, `drive.maxFileSizeMB === 150`, `playback.interleaveEvery === 2`, `playback.maxCacheMB === 500`, `nightMode.brightness === 0.02`, and two calls return independent deep-cloned objects.
- [ ] **Step 3: Run test to verify failure**
  Run: `npx vitest run src/types/__tests__/models.test.ts` -> Expected: FAIL.
- [ ] **Step 4: Implement `src/types/models.ts`, `src/lib/firebase.ts`, `firestore.rules`, `database.rules.json`, `firebase.json`, `.env.example`, `SETUP-FIREBASE.md`**
  Include exact Firestore & RTDB security rules enforcing `ownerUid` and `playerUid` (`signInAnonymously()`).
- [ ] **Step 5: Run tests and verify pass**
  Run: `npx vitest run src/types/__tests__/models.test.ts` -> Expected: PASS.
- [ ] **Step 6: Initialize git repo and commit**
  Run: `git init && git add . && git commit -m "chore: scaffold midia-indoor project, types and firebase rules"`

---

### Task 2: Core Playback Logic (Interleaving, Notice Validity, Stale Data, Night Mode)

**Files:**
- Create: `src/core/scheduler.ts`
- Create: `src/core/staleData.ts`
- Create: `src/core/nightMode.ts`
- Test: `src/core/__tests__/core.test.ts`

**Interfaces:**
- Consumes: `DeviceConfig`, `NoticeItem`, `DriveMediaItem`, `RssItem`, `WeatherData`, `QuoteItem`, `SlideItem` from `src/types/models.ts`.
- Produces:
  - `filterActiveNotices(notices: NoticeItem[], nowMs: number): NoticeItem[]`
  - `buildSlideQueue(params: { media: DriveMediaItem[]; notices: NoticeItem[]; rss: RssItem[]; weather: WeatherData | null; quotes: QuoteItem[]; config: DeviceConfig; nowMs: number }): SlideItem[]`
  - `isDataFresh(fetchedAtMs: number | null, maxAgeHours: number, nowMs: number): boolean`
  - `isWithinNightMode(nightMode: DeviceConfig['nightMode'], now: Date): boolean`

- [ ] **Step 1: Write failing tests in `src/core/__tests__/core.test.ts`**
  Cover: (a) expired/future notices excluded, (b) interleaving inserts 1 utility/notice/news slide every `interleaveEvery` (2) Drive items, (c) empty Drive media still plays notices/news/weather, (d) `isDataFresh` returns false when weather > 12h or RSS > 48h, (e) `isWithinNightMode` handles both same-day (`01:00`–`05:00`) and midnight-crossing (`22:00`–`06:00`) windows.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/core/__tests__/core.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/core/scheduler.ts`, `src/core/staleData.ts`, `src/core/nightMode.ts`**
- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/core/__tests__/core.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/core && git commit -m "feat: add slide interleaving, notice expiry, stale data and night mode logic"`

---

### Task 3: External Data Fetchers (Google Drive API v3, Brazilian RSS Cascade, Open-Meteo, AwesomeAPI)

**Files:**
- Create: `src/services/http.ts`
- Create: `src/services/drive.ts`
- Create: `src/services/rss.ts`
- Create: `src/services/weather.ts`
- Create: `src/services/quotes.ts`
- Test: `src/services/__tests__/fetchers.test.ts`

**Interfaces:**
- Consumes: `DriveMediaItem`, `RssItem`, `WeatherData`, `QuoteItem` from `src/types/models.ts`.
- Produces:
  - `httpGetText(url: string): Promise<string>`, `httpGetJson<T>(url: string): Promise<T>` (uses `CapacitorHttp` on native, `fetch` on web)
  - `extractDriveId(url: string): { type: 'folder' | 'file'; id: string } | null`
  - `fetchDriveMediaList(folderUrl: string, fileLinks: string[], apiKey: string, maxFileSizeMB: number): Promise<{ items: DriveMediaItem[]; warnings: string[] }>`
  - `parseRssXml(xml: string, sourceName: string, maxItems: number): RssItem[]`
  - `fetchRssFeeds(urls: string[], maxItems: number): Promise<RssItem[]>`
  - `searchCities(query: string): Promise<Array<{ name: string; admin1?: string; country: string; lat: number; lon: number }>>`
  - `fetchWeather(city: string, lat: number, lon: number): Promise<WeatherData>`
  - `fetchQuotes(currencies: string[]): Promise<QuoteItem[]>`

- [ ] **Step 1: Write failing tests in `src/services/__tests__/fetchers.test.ts`**
  Cover: (a) `extractDriveId` for folder URLs and file URLs (`/file/d/{id}`, `open?id={id}`), (b) `fetchDriveMediaList` filters out `.mkv`/`.mov` and files > `maxFileSizeMB` while emitting warnings, (c) `parseRssXml` cascade image extraction (`media:content` → `media:thumbnail` → `enclosure` → `<img src>` in description → `null` fallback for Google News), (d) `fetchWeather` maps Open-Meteo response, (e) `fetchQuotes` maps AwesomeAPI `USDBRL`/`EURBRL`/`BTCBRL`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/services/__tests__/fetchers.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `http.ts`, `drive.ts`, `rss.ts`, `weather.ts`, `quotes.ts`**
- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/services/__tests__/fetchers.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/services && git commit -m "feat: add Drive API v3, Brazilian RSS cascade, Open-Meteo and AwesomeAPI fetchers"`

---

### Task 4: Offline Media Cache & Atomic Download Manager

**Files:**
- Create: `src/services/mediaCache.ts`
- Test: `src/services/__tests__/mediaCache.test.ts`

**Interfaces:**
- Consumes: `DriveMediaItem` from `src/types/models.ts`.
- Produces:
  - `syncMediaCache(items: DriveMediaItem[], apiKey: string, maxCacheMB: number, fsAdapter?: CacheFsAdapter): Promise<{ localItems: DriveMediaItem[]; cacheUsedMB: number; warnings: string[] }>`

- [ ] **Step 1: Write failing tests in `src/services/__tests__/mediaCache.test.ts`**
  Using an injected mock `CacheFsAdapter`, assert: (a) unchanged `md5Checksum`/`modifiedTime` skips re-download, (b) partial `.tmp` download whose byte size mismatches `item.size` is deleted and not promoted, (c) orphaned files removed from `items` are deleted from disk, (d) stops downloading when `maxCacheMB` would be exceeded and appends warning.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/services/__tests__/mediaCache.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `src/services/mediaCache.ts`**
  On native Android, download via `CapacitorHttp.downloadFile` to `media/{id}.tmp`, verify stat size, rename to `media/{id}.{ext}`, expose playback URI via `Capacitor.convertFileSrc()`. On web browser preview, fall back gracefully to direct URLs.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/services/__tests__/mediaCache.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/services/mediaCache.ts src/services/__tests__/mediaCache.test.ts && git commit -m "feat: add atomic offline media cache with orphan cleanup and size cap"`

---

### Task 5: Pairing, Device Sync & RTDB Presence Services

**Files:**
- Create: `src/services/pairing.ts`
- Create: `src/services/presence.ts`
- Create: `src/services/deviceConfig.ts`
- Test: `src/services/__tests__/pairing.test.ts`

**Interfaces:**
- Consumes: `auth`, `db`, `rtdb` from `src/lib/firebase.ts`; `DeviceDoc`, `DeviceConfig`, `DeviceStatus` from `src/types/models.ts`.
- Produces:
  - `generatePairingCode(): string` (6 unambiguous uppercase alphanumeric chars, excluding `0/O/1/I`)
  - `ensurePlayerAuth(): Promise<{ deviceId: string; playerUid: string }>`
  - `createPairingRequest(deviceId: string, playerUid: string): Promise<string>`
  - `claimPairingCode(code: string, ownerUid: string, deviceName: string): Promise<string>`
  - `subscribeDeviceConfig(deviceId: string, onUpdate: (doc: DeviceDoc) => void): () => void`
  - `startPresenceHeartbeat(deviceId: string, getStats: () => Partial<DeviceStatus>): () => void`
  - `cloneDeviceConfig(source: DeviceConfig): DeviceConfig`

- [ ] **Step 1: Write failing tests in `src/services/__tests__/pairing.test.ts`**
  Assert `generatePairingCode()` length 6 with no ambiguous chars, and `cloneDeviceConfig()` produces a deep copy where mutating notices/drive/rss does not affect source.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/services/__tests__/pairing.test.ts` -> Expected: FAIL.
- [ ] **Step 3: Implement `pairing.ts`, `presence.ts`, `deviceConfig.ts`**
  Include `@capacitor/preferences` local persistence for offline startup (`lastConfig`, `lastRss`, `lastWeather`, `lastQuotes`) and RTDB `.info/connected` + `onDisconnect()`.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/services/__tests__/pairing.test.ts` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/services && git commit -m "feat: add anonymous-auth pairing, per-TV Firestore sync and RTDB presence"`

---

### Task 6: Fullscreen TV/Tablet Player UI & 24/7 Stability

**Files:**
- Create: `src/player/PlayerApp.tsx`
- Create: `src/player/PairingScreen.tsx`
- Create: `src/player/SlideRenderer.tsx`
- Create: `src/player/slides/NoticeSlide.tsx`, `src/player/slides/NewsSlide.tsx`, `src/player/slides/WeatherSlide.tsx`, `src/player/slides/QuotesSlide.tsx`
- Create: `src/player/OverlayBar.tsx`
- Create: `src/player/HiddenMenu.tsx`
- Create: `src/native/kiosk.ts`
- Test: `src/player/__tests__/SlideRenderer.test.tsx`

**Interfaces:**
- Consumes: `buildSlideQueue`, `isDataFresh`, `isWithinNightMode`, `syncMediaCache`, `ensurePlayerAuth`, `subscribeDeviceConfig`, `startPresenceHeartbeat`.
- Produces: `<PlayerApp />` route component.

- [ ] **Step 1: Write failing component tests in `src/player/__tests__/SlideRenderer.test.tsx`**
  Assert: (a) `NewsSlide` renders cleanly both with `imageUrl` and with `imageUrl: null` (typographic fallback), (b) video slide triggers `onComplete` when `error` fires (watchdog), (c) unmounting a video slide calls `pause()` and clears `src`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/player/__tests__/SlideRenderer.test.tsx` -> Expected: FAIL.
- [ ] **Step 3: Implement `kiosk.ts` (bridge to native plugin with web no-op fallback) and all `src/player/*` components**
  Include: fullscreen high-contrast TV typography, zero video crossfade, per-slide watchdog, 10-minute pixel shift on `OverlayBar` (clock/date/QR), native brightness + overlay in night mode, daily 03:30 reload timer, and `HiddenMenu` (long-press Enter/OK on remote or 5 taps on corner).
- [ ] **Step 4: Run tests to verify pass**
  Run: `npx vitest run src/player/__tests__/SlideRenderer.test.tsx` -> Expected: PASS.
- [ ] **Step 5: Commit**
  `git add src/player src/native && git commit -m "feat: add fullscreen TV/tablet player with watchdog, pixel shift and hidden menu"`

---

### Task 7: Admin Web Panel (`/admin`) — Per-TV Independent Management

**Files:**
- Create: `src/admin/AdminApp.tsx`
- Create: `src/admin/LoginPage.tsx`
- Create: `src/admin/DeviceList.tsx`
- Create: `src/admin/DeviceEditor.tsx`
- Create: `src/admin/SettingsModal.tsx`
- Modify: `src/App.tsx` (hash/path routing: `/` -> Player on native / selector on web, `/player`, `/admin`)
- Test: `src/admin/__tests__/DeviceEditor.test.tsx`

**Interfaces:**
- Consumes: `auth`, `db`, `rtdb`, `claimPairingCode`, `cloneDeviceConfig`, `searchCities`, `DeviceDoc`, `DeviceStatus`.
- Produces: `<AdminApp />` route component.

- [ ] **Step 1: Write failing test in `src/admin/__tests__/DeviceEditor.test.tsx`**
  Assert: copying config from another TV calls `cloneDeviceConfig` and updates only the current TV's state without mutating the source TV's config object.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/admin/__tests__/DeviceEditor.test.tsx` -> Expected: FAIL.
- [ ] **Step 3: Implement `LoginPage`, `DeviceList` (live RTDB online badge, `freeStorageMB`, `cacheUsedMB`, warnings, Pair-by-Code modal), `DeviceEditor` (per-TV Drive folder/links, notices with start/expires, RSS feeds, Open-Meteo city search, quotes, overlay/QR, night mode, cache cap, interleave N, one-time "Copiar de outra TV"), `SettingsModal` (global Drive API key), and `src/App.tsx`**
- [ ] **Step 4: Run full test suite & production web build**
  Run: `npx vitest run && npm run build` -> Expected: ALL PASS and `dist/` built cleanly.
- [ ] **Step 5: Commit**
  `git add src/admin src/App.tsx && git commit -m "feat: add remote admin web panel with per-TV independent configuration"`

---

### Task 8: Native Android / Capacitor Layer & APK Build Verification

**Files:**
- Create: `android/` (via `npx cap add android`)
- Create: `android/app/src/main/java/com/midiaindoor/player/IndoorKioskPlugin.java`
- Create: `android/app/src/main/java/com/midiaindoor/player/BootReceiver.java`
- Modify: `android/app/src/main/java/com/midiaindoor/player/MainActivity.java`
- Modify: `android/app/src/main/AndroidManifest.xml`
- Modify: `android/variables.gradle` (`minSdkVersion = 28`)

**Interfaces:**
- Produces: Capacitor plugin `IndoorKiosk` (`getFreeStorageMB()`, `setScreenBrightness({ value })`, `canDrawOverlays()`, `requestOverlayPermission()`) and installable debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

- [ ] **Step 1: Add Capacitor Android platform and sync web build**
  Run: `npm run build && npx cap add android`
- [ ] **Step 2: Implement `IndoorKioskPlugin.java`, `BootReceiver.java`, update `MainActivity.java` (`mediaPlaybackRequiresUserGesture = false`, immersive sticky fullscreen, register plugin) and `AndroidManifest.xml` (`LEANBACK_LAUNCHER`, optional `CATEGORY_HOME`, `RECEIVE_BOOT_COMPLETED`, `SYSTEM_ALERT_WINDOW`, `WAKE_LOCK`, `touchscreen required="false"`)**
- [ ] **Step 3: Build Android Debug APK using `D:\Dev\jdk-21` and `D:\Dev\android-sdk`**
  Run (with `JAVA_HOME`, `ANDROID_HOME`, `GRADLE_USER_HOME` pointed to `D:\Dev`): `npx cap sync android && cd android && .\gradlew.bat assembleDebug`
  Expected: `BUILD SUCCESSFUL` and `android\app\build\outputs\apk\debug\app-debug.apk` exists.
- [ ] **Step 4: Commit**
  `git add android && git commit -m "feat: add native Android TV/tablet kiosk plugin, boot receiver and APK build"`
