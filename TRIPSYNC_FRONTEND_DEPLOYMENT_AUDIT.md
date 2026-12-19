# TripSync 2.0 — Frontend Production-Readiness & Deployment Audit

**Target Stack:** React 19 + Vite 8 (Vercel) → Spring Boot Backend (`https://spiti-backend.onrender.com`, Render) → PostgreSQL (Neon)  
**Repository / Branch:** `https://github.com/Akriti-Agarwal/Spiti-frontend.git` (`main`)  
**Audited Directory:** `c:\Users\akrit\SPITI_FRONTEND\spiti-auth-frontend`  
**Audit Mode:** Read-only inspection + build/lint execution (no source files modified)

---

## 1. Executive Summary & Overall Readiness

**Overall Readiness Status:** **NOT READY FOR IMMEDIATE DEPLOYMENT (Deployment Blockers Found)**

While the Vite production bundle compiles cleanly (`npm run build` exits `0`) and the core application architecture (shared Axios instance, JWT request interceptor, `resolveMediaUrl()` media resolution, SockJS/STOMP client, and `AuthGalleryImage` blob loading) is well structured for multi-environment deployment, **3 confirmed blocking issues** will cause immediate failures on Vercel + Render if deployed without fixes:

1. **Critical:** `.env` sets `VITE_API_BASE_URL=https://spiti-backend.onrender.com` **without `/api`**, causing every Axios API call to hit invalid root paths (`/auth/login`, `/trips`, `/profile/me`, etc. instead of `/api/...`).
2. **Critical:** `.env` sets `VITE_WS_URL=https://spiti-backend.onrender.com` **without `/ws`**, breaking SockJS handshake (`/info` instead of `/ws/info`) and disabling live GPS, SOS, and group chat real-time updates.
3. **Critical:** No `vercel.json` rewrite configuration exists in `spiti-auth-frontend/`, so direct URL visits or browser refreshes on any `BrowserRouter` route (e.g. `/login`, `/explore`, `/my-trips`, `/dashboard/1`, `/admin`) will return **404 Not Found** on Vercel.

---

## 2. Confirmed Issues (Severity-Ranked)

### Critical Issues (Must Fix Before Deploy)

#### 1. `VITE_API_BASE_URL` Missing `/api` Suffix
- **File Paths:**
  - `spiti-auth-frontend/.env` (line 2)
  - `spiti-auth-frontend/src/api/axios.js` (lines 3–6)
- **Existing Behaviour:**
  - `.env` defines: `VITE_API_BASE_URL=https://spiti-backend.onrender.com`
  - `axios.js` sets `API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api"` and strips `/api` for `BACKEND_ORIGIN`.
  - Every API module (`auth.js`, `trips.js`, `admin.js`, `dashboard.js`, `expenses.js`, `chat.js`, `gallery.js`, `location.js`) passes endpoint paths without `/api` (e.g. `api.post("/auth/login")`, `api.get("/trips")`, `api.get("/profile/me")`).
- **Production Impact:** All HTTP API requests hit `https://spiti-backend.onrender.com/auth/login` instead of `https://spiti-backend.onrender.com/api/auth/login`, causing 100% authentication and data-fetching failure.
- **Recommended Change:**
  - Set `VITE_API_BASE_URL=https://spiti-backend.onrender.com/api` in Vercel Environment Variables (and `.env`).

#### 2. `VITE_WS_URL` Missing `/ws` Endpoint Path
- **File Paths:**
  - `spiti-auth-frontend/.env` (line 3)
  - `spiti-auth-frontend/src/services/websocket.js` (lines 36, 45)
- **Existing Behaviour:**
  - `.env` defines: `VITE_WS_URL=https://spiti-backend.onrender.com`
  - `websocket.js` executes `const wsUrl = import.meta.env.VITE_WS_URL || `${BACKEND_ORIGIN}/ws`;` and connects via `new SockJS(wsUrl)`.
- **Production Impact:** `SockJS` requests `https://spiti-backend.onrender.com/info` instead of `https://spiti-backend.onrender.com/ws/info`. Live GPS tracking, real-time SOS broadcasts, and Trip Group Chat fail to connect.
- **Recommended Change:**
  - Set `VITE_WS_URL=https://spiti-backend.onrender.com/ws` in Vercel Environment Variables (keep `https://` — SockJS performs HTTP `/ws/info` discovery before upgrading to `wss://`), or omit `VITE_WS_URL` so it derives `${BACKEND_ORIGIN}/ws` once `VITE_API_BASE_URL` ends with `/api`.

#### 3. Missing `vercel.json` SPA Rewrite for React Router (`BrowserRouter`)
- **File Paths:**
  - Missing file: `spiti-auth-frontend/vercel.json`
  - Routing: `spiti-auth-frontend/src/App.jsx` (lines 56–205)
- **Existing Behaviour:** `App.jsx` uses `<BrowserRouter>` with client-side routes (`/`, `/login`, `/register`, `/explore`, `/my-trips`, `/trips/:tripId`, `/dashboard/:tripId`, `/profile`, `/update-profile`, `/change-password`, `/settings`, `/notifications`, `/itinerary/:tripId`, `/admin`, etc.). No Vercel rewrite file exists.
- **Production Impact:** Refreshing the page or opening deep links directly (e.g. `https://<app>.vercel.app/explore` or `/dashboard/1`) returns a Vercel 404 edge response instead of loading `index.html`.
- **Recommended Change:** Add `spiti-auth-frontend/vercel.json`:
  ```json
  {
    "rewrites": [
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```

---

### High Severity Issues

#### 4. Missing Static Image Asset Referenced in CSS (`spiti-bg.jpg`)
- **File Paths:**
  - `spiti-auth-frontend/src/pages/Members.css` (line 5): `background-image: url("../assets/spiti-bg.jpg");`
  - `spiti-auth-frontend/src/pages/MemberDetails.css` (line 5): `background-image:url("../assets/spiti-bg.jpg");`
- **Existing Behaviour:** `src/assets/spiti-bg.jpg` does not exist in `src/assets/` (present files include `spiti.jpg` and `Dashboard-bg.jpg`). Vite emits a build-time warning and leaves `../assets/spiti-bg.jpg` unresolved at runtime.
- **Production Impact:** Legacy `/members` and `/members/:id` pages trigger 404 background image requests in production.
- **Recommended Change:** Point both rules to an existing bundled asset (`../assets/spiti.jpg` or `../assets/Dashboard-bg.jpg`), or remove legacy `/members` / `/members/:id` routes if superseded by `Dashboard.jsx`.

#### 5. Production `.env` Ignored by Git & Missing `.env.example` Template
- **File Paths:**
  - `spiti-auth-frontend/.env`
  - `spiti-auth-frontend/.gitignore` (lines 25–28)
- **Existing Behaviour:** `.gitignore` excludes `.env` and `.env.*` (except `!.env.example`, which does not currently exist). `.env` currently holds Render URLs (plus a trailing `# n` line) rather than local `http://localhost:8080/api`.
- **Production Impact:** Vercel deploys from GitHub `main` will not see `.env`; if Vercel Environment Variables are omitted during setup, Vite builds fall back silently to `http://localhost:8080/api` and `http://localhost:8080/ws`.
- **Recommended Change:** Keep `.env` untracked, configure environment variables directly in Vercel, commit a `.env.example` documenting `VITE_API_BASE_URL` and `VITE_WS_URL`, and use `.env.local` for local Spring Boot (`http://localhost:8080/api`).

#### 6. ESLint Fails (`npm run lint` Exits Code `1` with 2 Errors)
- **File Paths:**
  - `spiti-auth-frontend/src/main.jsx` (line 1): `'React' is defined but never used (no-unused-vars)`
  - `spiti-auth-frontend/src/pages/Members.jsx` (line 76): `'token' is assigned a value but never used (no-unused-vars)`
- **Existing Behaviour:** `npm run build` succeeds, but `npm run lint` exits `1`.
- **Production Impact:** Any CI workflow or pre-deploy quality gate running `npm run lint` will block deployment.
- **Recommended Change:** Remove the unused `React` import in `src/main.jsx` and unused `token` variable in `src/pages/Members.jsx`.

---

### Medium Severity Issues

#### 7. Legacy Member Pages Bypass `resolveMediaUrl()` for `profilePicture`
- **File Paths:**
  - `spiti-auth-frontend/src/pages/Members.jsx` (line 181)
  - `spiti-auth-frontend/src/pages/MemberDetails.jsx` (line 62)
- **Existing Behaviour:** Both pages render `<img src={member.profilePicture} />` directly instead of calling `resolveMediaUrl(member.profilePicture)`. (Modern pages including `Navbar.jsx`, `Profile.jsx`, `Dashboard.jsx`, `TripChatSection.jsx`, `TripExpensesSection.jsx`, and `ExpenseFormModal.jsx` all use `resolveMediaUrl()`.)
- **Production Impact:** Relative `/uploads/...` or `http://localhost:8080/...` profile picture URLs break on `/members` and `/members/:id` in production.
- **Recommended Change:** Wrap `member.profilePicture` with `resolveMediaUrl()` or retire legacy `/members` routes in favour of the per-trip workspace.

#### 8. Edge Cases in `resolveMediaUrl()` Utility
- **File Path:** `spiti-auth-frontend/src/api/axios.js` (lines 13–25)
- **Existing Behaviour:** Replaces exact prefix `"http://localhost:8080"` with `BACKEND_ORIGIN` and prepends `BACKEND_ORIGIN` only when `trimmed.startsWith("/")`.
- **Production Impact:** If the backend returns `http://127.0.0.1:8080/...` or a relative path without a leading slash (e.g. `uploads/avatar.jpg`), the image URL resolves against the browser/Vercel origin instead of `https://spiti-backend.onrender.com`.
- **Recommended Change:** Normalize `http://127.0.0.1:8080` as well as `http://localhost:8080`, and handle relative non-http paths without leading `/` cleanly.

#### 9. Large Single-Chunk JS Bundle (`828.36 kB` Uncompressed)
- **File Paths:**
  - `spiti-auth-frontend/src/App.jsx`
  - `spiti-auth-frontend/vite.config.js`
- **Existing Behaviour:** All pages (`Dashboard.jsx` 2,750 lines, `PlatformAdminDashboard.jsx` 2,393 lines, `leaflet`, `@stomp/stompjs`, `sockjs-client`) are eagerly imported in `App.jsx`, producing a single `828.36 kB` JS bundle (`227.21 kB` gzipped) and triggering Vite's >500 kB chunk warning.
- **Production Impact:** Slower initial load on Login/Register on mobile/slow connections.
- **Recommended Change:** Use `React.lazy()` + `Suspense` for heavy routes (`/dashboard/:tripId`, `/admin`, `/explore`) or configure manual chunks in `vite.config.js`.

---

### Low Severity Issues

#### 10. Inconsistent `localStorage` Cleanup on `401` in `Dashboard.jsx`
- **File Path:** `spiti-auth-frontend/src/pages/Dashboard.jsx` (lines 305, 366, 418, 445, 501, 590, 649, 703, 880, 2340, 2384, 2590)
- **Existing Behaviour:** On `401`, `Dashboard.jsx` executes `localStorage.removeItem("token")` and navigates to `/login`, leaving `globalRole` and `authUser` in `localStorage` (whereas `Navbar.jsx`, `Settings.jsx`, `AdminRoute.jsx`, and `PlatformAdminDashboard.jsx` clear all three keys).
- **Recommended Change:** Extract a shared `clearAuthStorage()` helper (or handle `401` via a single Axios response interceptor, keeping `403` distinct so per-trip forbidden checks never log users out).

#### 11. Debug `console.log` Statements in Production Pages
- **File Paths:**
  - `spiti-auth-frontend/src/pages/UserDashboard.jsx` (lines 102–103)
  - `spiti-auth-frontend/src/pages/Members.jsx` (lines 19, 23, 68, 108)
- **Existing Behaviour:** Raw expedition payloads and errors are logged to the browser console.
- **Recommended Change:** Remove console debug logs before production release.

#### 12. Unused Legacy Files & Unreferenced Components
- **File Paths:** `src/components/Hero.jsx`, `src/components/Places.jsx`, `src/components/PlaceCard.jsx`, `src/components/Home.jsx`, `src/pages/trip.jsx`, and unused mock exports in `src/data/mockExpeditions.js` (`MOCK_EXPEDITIONS`, `MOCK_TRIP_ITINERARIES`, `MOCK_MY_REQUESTS`). Note: `UserDashboard.jsx` only uses `DESTINATIONS_CATALOG` and `EDITORIAL_STORIES` from `mockExpeditions.js` (which import bundled assets from `src/assets/`).
- **Existing Behaviour:** Unused legacy files (`Hero.jsx`, `Places.jsx`, and `MOCK_TRIP_ITINERARIES`) contain external hotlinked URLs (`th.bing.com`, `tse4.mm.bing.net`, `i.pinimg.com`, `media.cntraveller.in`), though none are rendered by active routes in `App.jsx`.
- **Recommended Change:** Remove dead legacy files/exports during post-launch cleanup.

---

## 3. Subsystem Audit Details

### A. Environment & Localhost Reference Check
- **Scanned `src/` for `localhost`, `127.0.0.1`, `ws://`, `http://`:**
  - Only `src/api/axios.js` contains `"http://localhost:8080/api"` (as `import.meta.env.VITE_API_BASE_URL` dev fallback) and `"http://localhost:8080"` (inside `resolveMediaUrl` rewrite logic).
  - **No hardcoded `localhost` API/WebSocket calls exist in page or component files.**
- **External Runtime Domains Used in Active Routes:**
  - `https://spiti-backend.onrender.com` (API & WebSocket)
  - `https://fonts.googleapis.com` & `https://fonts.gstatic.com` (`index.html` typography)
  - `https://images.unsplash.com` (`Login.jsx`, with bundled `Dashboard-bg.jpg` `onError` fallback)
  - `https://unpkg.com` & `https://{s}.tile.openstreetmap.org` (`LiveMap.jsx` Leaflet markers & OSM map tiles)

### B. API Integration Audit
- **Client Setup (`src/api/axios.js`):** Single centralized Axios instance attaches `Authorization: Bearer <token>` on all non-`/auth/login` and non-`/auth/register` requests, and deletes `Content-Type` for `FormData` uploads so browsers attach multipart boundaries automatically.
- **Endpoints Audited:**
  - Auth & Profile (`src/api/auth.js`): `/auth/register`, `/auth/login`, `/profile/me`, `/auth/me`, `/profile/upload-pfp`, `/auth/change-password`.
  - Public Discovery & Requests (`src/api/trips.js`): `/trips` (with safe fallback strictly to backend `/trip` if 404/405/501), `/trips/{tripId}`, `/trips/{tripId}/itinerary`, `/trips/my-requests`, `/trips/{tripId}/join-requests`.
  - Workspace & Safety (`src/api/dashboard.js`): `/trips/{tripId}/dashboard`, `/trips/{tripId}/membership`, `/trips/{tripId}/members`, `/expedition/{tripId}`, `/sos`, `/sos/trip/{tripId}`, `/sos/{id}/acknowledge`, `/sos/{id}/resolve`, `/sos/{id}/history`.
  - Location (`src/api/location.js`): `/location/sharing/{tripId}/start`, `/location/sharing/{tripId}/stop`, `/location/current/{tripId}`, `/location/update/{tripId}`.
  - Expenses & Settlements (`src/api/expenses.js`): `/trips/{tripId}/expense-categories`, `/expense-members`, `/expenses`, `/expenses/summary/me`, `/expenses/summary`, `/balances`, `/settlements`, `/settlements/{id}/confirm|reject`.
  - Chat & Gallery (`src/api/chat.js`, `src/api/gallery.js`): `/trips/{tripId}/chat/messages`, `/trips/{tripId}/gallery`, `/gallery/photos/{photoId}/image`, `/gallery/photos/{photoId}`.
  - Platform Admin (`src/api/admin.js`): `/admin/trips` (CRUD, deactivate, reactivate, permanent delete), `/admin/trips/{tripId}/admins`, `/admin/platform-admins`, `/auth/get`, `/admin/trips/{tripId}/itinerary` (days, reorder, publish, unpublish), `/trips/{tripId}/join-requests`.

### C. WebSocket Audit (`src/services/websocket.js` + `vite.config.js`)
- `vite.config.js` includes `define: { global: "globalThis" }`, preventing `ReferenceError: global is not defined` in `sockjs-client` production builds.
- `connectWebSocket` dynamically reads `localStorage.getItem("token")` inside `beforeConnect` (supporting fresh JWT across reconnects with `reconnectDelay: 5000`), subscribes on `onConnect` to `/topic/location/{tripId}`, `/topic/sos/{tripId}`, `/topic/chat/{tripId}`, and supports STOMP publish to `/app/chat/{tripId}/send`.
- `Dashboard.jsx` cleanly restores backend sharing (`startSharing`) on WebSocket reconnect when user intent remains enabled, and calls `disconnectWebSocket()` on unmount.

### D. Images, Uploads & Storage Compatibility (Vercel + Render)
- **Trip Gallery (`TripGallerySection.jsx`):** Fetches protected binaries via authenticated Axios `GET /api/gallery/photos/{photoId}/image` (`responseType: "blob"`) and manages `URL.createObjectURL` / `URL.revokeObjectURL` cleanly — safe across cross-origin JWT auth.
- **Profile Pictures (`Profile.jsx`):** Uploads via multipart `POST /api/profile/upload-pfp` and renders `resolveMediaUrl(res.pfp)`.
- **Infrastructure Warning (Recommendation, Backend-Dependent):** If the Spring Boot backend on Render stores uploaded profile pictures (`/uploads/...`) or receipt images on local container disk instead of PostgreSQL/object storage (e.g. Cloudinary/S3), uploaded files will vanish whenever Render redeploys or spins down ephemeral instances.

### E. Security & Dependency Audit
- **Secret Exposure Check:** No database credentials (Neon), JWT signing secrets, API keys, or admin credentials appear anywhere in `src/`, `.env`, or `public/`. Only public backend base URLs (`VITE_*`) are bundled client-side.
- **Password Handling:** Verified `Login.jsx`, `Register.jsx`, and `ChangePassword.jsx` never persist plaintext passwords in `localStorage` or `sessionStorage`.
- **Browser Geolocation & HTTPS:** `navigator.geolocation.watchPosition` and `getCurrentPosition` (`Dashboard.jsx`) require a secure context (`HTTPS`), which Vercel provides automatically on `*.vercel.app` and custom domains.
- **Dependencies (`package.json`):** React `19.2.7`, Vite `8.1.1`, `@stomp/stompjs 7.3.0`, `sockjs-client 1.6.1`, `axios 1.18.1`, `leaflet 1.9.4`, `react-leaflet 5.0.0`, `react-router-dom 7.18.1`, `react-icons 5.7.0` — compatible with Node 20/22 LTS on Vercel. Notice an extra parent `c:\Users\akrit\SPITI_FRONTEND\package.json` exists outside `spiti-auth-frontend/`; ensure Vercel Root Directory points to the Vite app directory if deployed from a parent monorepo path.

---

## 4. Build & Lint Results (Observed)

Executed inside `c:\Users\akrit\SPITI_FRONTEND\spiti-auth-frontend`:

### `npm run build` (`vite build`)
- **Result:** **PASSED** (`exit code 0`, duration `4.24s`, `254 modules transformed`)
- **Outputs:**
  - `dist/index.html` (`0.85 kB`)
  - `dist/assets/index-CKWUPf_q.css` (`144.18 kB`, gzip `27.82 kB`)
  - `dist/assets/index-DOkz6m1a.js` (`828.36 kB`, gzip `227.21 kB`)
- **Build Warnings:**
  1. `../assets/spiti-bg.jpg referenced in ../assets/spiti-bg.jpg didn't resolve at build time, it will remain unchanged to be resolved at runtime` (from `Members.css` / `MemberDetails.css`)
  2. Vite chunk-size advisory (`dist/assets/index-DOkz6m1a.js` > `500 kB`)

### `npm run lint` (`eslint .`)
- **Result:** **FAILED** (`exit code 1`)
- **Errors (2):**
  1. `src/main.jsx:1:8` — `'React' is defined but never used (no-unused-vars)`
  2. `src/pages/Members.jsx:76:15` — `'token' is assigned a value but never used (no-unused-vars)`

---

## 5. Required Vercel Environment Variables

Configure these in **Vercel Dashboard → Project Settings → Environment Variables** (for **Production** and optionally **Preview**):

| Variable | Required | Production Value | Notes |
|---|---|---|---|
| `VITE_API_BASE_URL` | **Yes** | `https://spiti-backend.onrender.com/api` | **Must end with `/api`** (no trailing slash). |
| `VITE_WS_URL` | **Yes** (or omit) | `https://spiti-backend.onrender.com/ws` | **Must end with `/ws`** and use `https://` for SockJS handshake. |

---

## 6. Deployment Checklist (Vercel + Render + Neon)

1. **Fix Frontend Configuration & Routing (Before Pushing):**
   - [ ] Add `spiti-auth-frontend/vercel.json` with SPA rewrite `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`.
   - [ ] Update local `.env` / add `.env.example` with `/api` and `/ws` suffixes (`VITE_API_BASE_URL=https://spiti-backend.onrender.com/api`, `VITE_WS_URL=https://spiti-backend.onrender.com/ws`).
   - [ ] Fix missing `../assets/spiti-bg.jpg` in `Members.css` & `MemberDetails.css` (and wrap `member.profilePicture` with `resolveMediaUrl()` if `/members` remains active).
   - [ ] Fix the 2 ESLint `no-unused-vars` errors in `src/main.jsx` and `src/pages/Members.jsx`.
2. **Vercel Project Settings:**
   - [ ] Connect GitHub repo `Akriti-Agarwal/Spiti-frontend` (`main` branch).
   - [ ] Confirm **Root Directory** matches the Vite project folder (where `package.json` with `"build": "vite build"` lives).
   - [ ] Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`, Node.js Version: `20.x` or `22.x`.
   - [ ] Add `VITE_API_BASE_URL` and `VITE_WS_URL` in Vercel Environment Variables and trigger a fresh build (Vite inlines `VITE_*` variables at **build time**).
3. **Render Backend Alignment Checks (External Dependencies):**
   - [ ] **HTTP CORS (`Spring Boot`):** Allow your Vercel origin (`https://<your-project>.vercel.app` and custom domain) with `Authorization` header and methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
   - [ ] **WebSocket / SockJS CORS:** Allow Vercel origin in `WebSocketConfig` (`setAllowedOriginPatterns`) for `/ws/**` SockJS handshake & STOMP frames.
   - [ ] **Persistent Media Storage:** Confirm uploaded profile pictures (`/uploads/...`) and itinerary/receipt media are backed by persistent storage or DB rather than Render's ephemeral filesystem.
   - [ ] **Render Cold Starts:** Note that on Render Free tier, initial API calls after inactivity may take 30–60s to wake the JVM container; verify frontend retry/timeout UX tolerates cold-start latency (Axios has no aggressive short timeout configured, which avoids premature abort on wake-up).
4. **Post-Deploy Smoke Test on Vercel URL:**
   - [ ] Register & login (`POST /api/auth/register`, `POST /api/auth/login`).
   - [ ] Hard-refresh (`F5`) on `/explore`, `/my-trips`, `/profile`, `/dashboard/:tripId`, and `/admin` to verify `vercel.json` SPA rewrites.
   - [ ] Upload a profile photograph and confirm image loads over HTTPS from `spiti-backend.onrender.com`.
   - [ ] Inside an approved trip dashboard, confirm SockJS connects cleanly (`wss://spiti-backend.onrender.com/ws/...`), GPS sharing starts (`HTTPS`), chat messages send/receive in real time, and gallery photos render via authenticated blobs.
