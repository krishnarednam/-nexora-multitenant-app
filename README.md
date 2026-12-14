# Nexora — multi-tenant white-label mobile app

One app, many companies. Pick or enter a company, and the app becomes that company:
its name, logo, colors, item type, tabs and permissions all come from the backend at
runtime — **no rebuild** to add a company, re-brand it or switch a feature on or off.

- **Mobile:** Expo SDK 58 (React Native 0.88, TypeScript, Expo Router) — Android & iOS
- **API:** Node.js + Express 5 (TypeScript) — deployed on Render: `https://nexora-api-0o7e.onrender.com`
- **Database:** Supabase Postgres with Row-Level Security on every table

> The API runs on Render's free plan and sleeps after ~15 min idle; the first request
> after that takes ~30–50 s. The app keeps showing cached data while it wakes.

---

## Screenshots

Taken from the web build of this same code at phone size (390 × 844), using the live API and demo data.

**One app, branded at runtime**

| Choose a company | Aster login | Northstar login | Vertex login |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/select-company.png" width="200" alt="Choose a company"> | <img src="docs/screenshots/login-aster.png" width="200" alt="Aster login"> | <img src="docs/screenshots/login-north.png" width="200" alt="Northstar login"> | <img src="docs/screenshots/login-vertex.png" width="200" alt="Vertex login"> |

**Home for each company, and the Super Admin console**

| Aster home (User) | Northstar home (User Admin) | Vertex home (User) | Manage (Super Admin) |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/aster-home.png" width="200" alt="Aster home (User)"> | <img src="docs/screenshots/north-home.png" width="200" alt="Northstar home (User Admin)"> | <img src="docs/screenshots/vertex-home.png" width="200" alt="Vertex home (User)"> | <img src="docs/screenshots/super-manage.png" width="200" alt="Manage (Super Admin)"> |

**Different items and features**

| Aster products | Product detail with wishlist | Northstar tasks | Vertex reports |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/aster-products.png" width="200" alt="Aster products"> | <img src="docs/screenshots/aster-detail.png" width="200" alt="Product detail with wishlist"> | <img src="docs/screenshots/north-tasks.png" width="200" alt="Northstar tasks"> | <img src="docs/screenshots/vertex-reports.png" width="200" alt="Vertex reports"> |

---

## Demo companies

| Code | Company | Brand | Items | What is different |
|---|---|---|---|---|
| `ASTER` | Aster Retail | burgundy / champagne | Products | **Wishlist tab**, prices & stock |
| `NORTH` | Northstar Operations | deep teal / gold | Tasks | **Task assignment** (assignee, due date, priority, status flow) — no wishlist |
| `VERTEX` | Vertex Learning | indigo / lavender | Courses | **Reports tab** (charts), course level / hours / rating — no wishlist |

## Demo accounts

Test data only (seeded by `server/src/scripts/seed-data.ts`).

| Company | Email | Password | Role |
|---|---|---|---|
| ASTER | priya@aster.example | `Aster#Admin26` | User Admin |
| ASTER | alex@example.com | `Aster#Alex26` | User |
| ASTER | leo@aster.example | `Aster#Leo26` | User |
| NORTH | ravi@northstar.example | `North#Admin26` | User Admin |
| NORTH | alex@example.com | `North#Alex26` | User |
| NORTH | meera@northstar.example | `North#Meera26` | User |
| VERTEX | sara@vertex.example | `Vertex#Admin26` | User Admin |
| VERTEX | john@vertex.example | `Vertex#John26` | User |
| any | super@nexora.example | `Nexora#Super26` | Super Admin (platform) |
| any | ops@nexora.example | `Nexora#Ops26` | Organization Admin (platform) |

`alex@example.com` exists in **both** Aster and Northstar with **different passwords** —
each password only works in its own company.

## Roles

| Role | Scope | Can |
|---|---|---|
| **Super Admin** | all companies | everything, incl. creating companies and platform admins |
| **Organization Admin** | all companies | manage every company's users, branding, features, items; cannot create companies or platform admins |
| **User Admin** | own company | manage users, departments, employees, all items, company profile (tagline, item names), audit log; branding and features are view-only |
| **User** | own company | browse items, add items, edit their own or assigned items, wishlist and reports (if enabled) |

Platform admins have no wishlist: it is a personal list for company users.

Permissions are checked **on the server** for every request, and intersected with the
company's feature flags — hiding a button in the app is only the UI half.

---

## How each requirement is met

| Requirement | Implementation |
|---|---|
| Pick a company or enter a code, remembered | `select-company` screen (list + code field); choice stored in SQLite KV, restored instantly on launch |
| "Switch company" | Profile → Switch company (with confirmation) |
| Company name, logo, colors without rebuild | `company_branding` table → session payload → runtime theme (`src/theme`), contrast-safe text colors computed on device |
| Per-company users; same email in two companies | `company_users` unique on `(company_id, email)`, bcrypt hash per row; login is always scoped by company |
| Stay logged in | 15-min JWT in memory (unique per sign-in, refused as soon as that sign-in is logged out or the account is deactivated) + rotating refresh token in SecureStore (only its hash is stored server-side; reuse of an old token revokes the family, except a short retry window when the reply was lost) |
| Items list / detail / add, isolated per company | `/v1/items` — RLS (`app.company_id`) **and** explicit `company_id` filters; client cache keyed by company id |
| Feature toggles (A has Wishlist, B doesn't, C differs) | `company_features`; tabs and fields hidden in app, endpoints return 403 when off |
| Switching logs out and clears data | server logout (`reason=switch`), react-query cache cleared, KV + SecureStore cleared, image memory & disk caches cleared, late replies for the old session ignored |
| Loading / empty / error states | skeletons, empty states with actions, error states with retry, offline banner, pull-to-refresh |
| Android & iOS | One Expo codebase; APK via EAS (`preview` profile); the iOS bundle builds and can be opened in Expo Go |

## Main technologies

| Part | Used for |
|---|---|
| TypeScript 6 (app) / 7 (API) | all code |
| Expo SDK 58.1, React Native 0.88, React 19.3 | Android and iOS app |
| Expo Router 58.1 | screens, tabs and login guards |
| Zustand 5 | session and selected company |
| TanStack Query 5 | server data: loading, caching, infinite scroll |
| Built-in `fetch` with a small wrapper (`src/lib/api.ts`) | API calls, timeouts, automatic token refresh |
| SecureStore / SQLite key-value store | refresh token / remembered company and session |
| FlashList 2, Reanimated 4, Keyboard Controller | lists, animations, forms |
| Express 5, Zod 4, jsonwebtoken, bcryptjs, Helmet | API, validation and login security |
| PostgreSQL (Supabase) with Row-Level Security | data and tenant isolation |
| Vitest + Supertest | API integration tests |

## Architecture

```
Expo app ──HTTPS/JSON──▶ Express API ──pg (TLS)──▶ Supabase Postgres
  Expo Router            helmet, rate-limit          RLS on every table
  TanStack Query         zod validation              role app_api (no bypass)
  Zustand session        JWT + refresh rotation      app.company_id / app.scope
  SecureStore / SQLite   RBAC + feature cache        audit_logs
```

**Tenant isolation is enforced twice.** Every request runs in a transaction that
switches to the restricted `app_api` role and sets `app.company_id`; Postgres RLS
policies then only expose that company's rows. Queries also filter by `company_id`
explicitly. Integration tests (`server/src/api.test.ts`, 26 tests) prove that one
company cannot read, edit or wishlist another company's data.

**Fast by design.** One `/v1/me/session` payload carries user, company, branding,
features and permissions. Lists use keyset pagination and infinite scroll. Every
screen paints from cache first and refreshes in the background; wishlist
toggles are optimistic, while a new item is confirmed by the server before its form closes. Role and feature lookups are cached in memory.

## Project layout

```
src/app/            Expo Router screens (select-company, login, (app)/(tabs), items, admin)
src/components/     design system (ui/), brand logos, tab bar, item card
src/lib/            API client, query keys & hooks, storage, formatting
src/state/          session store (boot, sign in/out, switch company, token refresh)
src/theme/          runtime theme built from company colors
server/src/         Express API (routes, auth, rbac, scope, db, services, scripts)
supabase/migrations SQL schema, reference data (roles, permissions, features), RLS
```

## Running locally

```bash
# API
cd server
cp .env.example .env        # fill in the Supabase DB password and a JWT secret
npm install
npm run db:migrate && npm run db:seed
npm run dev                 # http://localhost:4000
npm test                    # 26 integration tests (they use the database in server/.env)

# App
cd ..
cp .env.example .env        # EXPO_PUBLIC_API_URL (Render URL, or http://<your-LAN-IP>:4000)
npm install
npx expo start              # scan the QR code with Expo Go
```

Build the Android APK: `npx eas-cli build -p android --profile preview`

Deploy the API: in the Render dashboard, open `nexora-api` → Manual Deploy → Deploy latest commit.

## Assumptions

- A company code is public (like a workspace name); it only reveals the brand, never data.
- Platform admins sign in through any company's login screen; they manage other
  companies from the admin console without switching the branded company.
- Switching company always signs out — including admins — so no data from one brand
  is ever on screen under another.
- Logos are served by the API as static SVGs; a monogram is shown if one fails to load.

## What I would improve with more time

1. **Logo upload** to Supabase Storage from the admin console (today a logo URL is set through the API).
2. **Offline writes** — queue item creates while offline and sync later.
3. **Push notifications** for task assignment (Expo Notifications).
4. **SSO / magic-link login** per company, and 2FA for admins.
5. **End-to-end tests** (Maestro) for the switch-company flow on both platforms.
6. **Paid hosting** (no cold starts), CI that runs the API tests on every push, and
   OTA updates with `eas update`.
7. **Per-company custom fields** defined from the admin console instead of seeded.
8. **Dark mode** per brand and full localisation.
9. **Full edit forms** for items and employees in the app (the API supports this; today the
   app changes a task's status and assignee).
