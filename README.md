<p align="center">
  <h1>📒 <em>Pennywise</em> · API</h1>
  <p><em>~ a pocket ledger, kept like a diary ~</em><br>
  The <b>Express&nbsp;+&nbsp;MongoDB</b> backend behind the <a href="https://github.com/lasandisal/pennywise-frontend">Pennywise</a> scrapbook.</p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-7.0-3B2F2F?style=for-the-badge&logo=typescript&logoColor=F4ECD8" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5.3-5B7C8D?style=for-the-badge&logo=express&logoColor=F4ECD8" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%209.11-7C8B6A?style=for-the-badge&logo=mongodb&logoColor=F4ECD8" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Validation-Zod%204-B5543A?style=for-the-badge&logo=zod&logoColor=F4ECD8" alt="Zod" />
  <img src="https://img.shields.io/badge/Node-%3E%3D18-D9A441?style=for-the-badge&logo=nodedotjs&logoColor=3B2F2F" alt="Node 18+" />
  <img src="https://img.shields.io/badge/license-ISC-D9A441?style=for-the-badge" alt="License" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/money-stored%20as%20INTEGER%20MINOR%20UNITS-B5543A?style=flat-square" alt="Integer minor units" />
  <img src="https://img.shields.io/badge/theme-tea--stained%20paper-F4ECD8?style=flat-square&labelColor=3B2F2F" alt="Theme" />
  <img src="https://img.shields.io/badge/voice-gemini--3.8--flash-7C8B6A?style=flat-square" alt="Gemini voice parser" />
</p>

<p align="center">
  <a href="https://docs.google.com/videos/d/1Vna6yeOrJYkXf_RyhPPGlaaT9_OcxYTr2AeTBzW61S0/play?usp=sharing">
    <img src="https://img.shields.io/badge/watch%20demo-Google%20Drive-4285F4?style=for-the-badge&logo=googledrive&logoColor=white" alt="Demo video" />
  </a>
  <a href="https://drive.google.com/file/d/1llY_EJdU4OSOPtvxvn_FLprOsIn9caED/view?usp=sharing">
    <img src="https://img.shields.io/badge/read%20documentation-Google%20Drive-34A853?style=for-the-badge&logo=googledrive&logoColor=white" alt="Project documentation" />
  </a>
</p>

<p align="center">
  <a href="#-what-lives-here">🗂️ What lives here</a> ·
  <a href="#-features">✨ Features</a> ·
  <a href="#-what-i-learned">🎓 What I learned</a> ·
  <a href="#-getting-started">🚀 Getting started</a> ·
  <a href="#-api-reference">📌 API reference</a> ·
  <a href="#-data-models">🧾 Data models</a> ·
  <a href="#-voice-to-ledger">🎙️ Voice-to-ledger</a> ·
  <a href="#-roadmap">🧭 Roadmap</a>
</p>

<br>

> ### 📌 *Pennywise*
> A pocket ledger for the modern scrapbooker —
> **every coin recorded, every month pressed between the pages.**
>
> Most people know roughly what they earn and have a vague sense of where it goes.
> Spreadsheets feel like homework; bank apps feel cold. This API is the half of Pennywise
> that makes tracking a small, pleasant daily habit, like writing one line in a diary.

---

## 🗂️ What lives here

Pennywise is a **two-repository MERN project**. This repository is the API; the journal
pages themselves are rendered by the [frontend](https://github.com/lasandisal/pennywise-frontend).

```
   ┌──────────────────────────┐        JSON over HTTP        ┌──────────────────────────┐
   │  pennywise-frontend      │  ────────────────────────▶   │  pennywise-backend  ◀── you are here
   │  React 19 · Vite 8       │   ◀────────────────────────   │  Express 5 · Mongoose 9  │
   │  Tailwind 4 · TypeScript │                               │  Zod 4 · TypeScript 7    │
   └──────────────────────────┘                               └────────────┬─────────────┘
                                                                           │ documents
                                                         ┌──────────────────▼──────────────────┐
                                                         │  MongoDB — transactions & investments │
                                                         └─────────────────────────────────────┘
```

**Division of labour**

| Layer | Responsibility |
| :--- | :--- |
| <b>Frontend</b> | Forms, state, charts, theming, currency conversion, voice recording UI |
| <b>Backend (this repo)</b> | Validation, business rules, persistence, error shaping, LLM orchestration |
| <b>Database</b> | Durable storage: transactions, investments, users, refresh sessions |

---

## ✨ Features

| Feature | Endpoints | Description |
| :--- | :--- | :--- |
| **🧾 The Ledger** | `POST/GET/PATCH/DELETE /api/transactions` | Full CRUD for income/expense entries, with filtering and pagination |
| **🔐 Authentication** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout` | JWT access tokens + HttpOnly refresh cookies, rotation with reuse detection |
| **🎙️ Voice-to-ledger** | `POST /api/voice/parse`, `GET /api/voice/status` | Browser speech → transcript → LLM draft → pre-fills the pin form. Backed by Gemini (configurable via `LLM_FALLBACK_CONFIGS`), with response caching and circuit breakers |
| **💰 Investments vault** | `POST/GET/PATCH/DELETE /api/investments` | Savings pots, funds, stocks — stored as integer minor units, never mixed into the monthly ledger |
| **🏷️ Scrapbook stickers** | `GET /api/stickers` | Computed stamps: first pin, ten entries, 7-day / 30-day streaks, first holding, savings pot |

## 🎓 What I learned

Building the backend taught me how to design a dependable API rather than only
implementing individual endpoints:

- **Runtime validation with Zod** — I learned that TypeScript types disappear at
  runtime, so external input still needs validation. Zod schemas validate request
  bodies and query parameters at the API boundary, reject unknown fields, transform
  values such as currency codes, and infer useful TypeScript types.
- **Layered API design** — I learned to keep routes focused on HTTP concerns,
  controllers focused on request/response handling, services focused on business
  rules, and models focused on persistence.
- **LLM-assisted product features** — I learned how an LLM can turn natural-language
  voice input into a structured `ReceiptDraft` that the user can review. I also
  learned that prompts must define the task, expected JSON shape, allowed categories,
  dates, currencies, and safe handling of untrusted transcript content.
- **LLM provider abstraction** — I learned how to support OpenAI-compatible providers
  and Gemini through one configuration layer, with provider detection and fallback
  endpoints instead of coupling the application to one vendor.
- **Reliable AI integrations** — I learned to add timeouts, response caching, mock
  mode for development, explicit error mapping, and circuit breakers so an external
  model outage does not make the whole API unpredictable.
- **Authentication and session security** — I learned how short-lived JWT access
  tokens, HttpOnly refresh cookies, refresh-token rotation, reuse detection, and
  session revocation work together.
- **Secure API defaults** — I learned how Helmet, restricted CORS, body-size limits,
  fail-fast configuration, generic server errors, and authorization middleware
  reduce common attack and reliability risks.
- **Financial data modelling** — I learned why money should be stored as positive
  integer minor units with an ISO 4217 currency code, instead of floating-point
  decimals that can introduce rounding errors.
- **MongoDB with Mongoose** — I learned how to model transactions, investments,
  users, and refresh sessions, keep investments separate from ledger totals, and
  calculate derived sticker achievements instead of storing redundant state.
- **Timezone-aware business rules** — I learned that streaks and relative dates must
  use the user's local timezone and the timestamp supplied by the client, rather
  than assuming the server's timezone.
- **TypeScript compiler discipline** — I learned how strict compiler settings such as
  `noUncheckedIndexedAccess` expose unsafe assumptions before they become incorrect
  balances or broken responses.

---

## 🚀 Getting started

**Prerequisites** — Node.js 18+, npm, and a MongoDB instance (local `mongod` or a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
# 1 · install
npm install

# 2 · environment
cp .env.example .env      # then fill in the values below

# 3 · run with hot reload
npm run dev
```

The server connects to MongoDB **first** and only then starts listening — if the database
is unreachable you get a clear startup failure, not a wall of request errors.

```
Pennywise API running on port 5000
Connected to MongoDB successfully.
```

### 🔧 Environment variables

Create `.env` in this directory:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/pennywise
CORS_ORIGIN=http://localhost:5173

# Authentication (required)
JWT_SECRET=0123456789abcdef0123456789abcdef   # 32+ characters
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SAME_SITE=lax          # lax (dev) or none (cross-site prod)
COOKIE_SECURE=false           # false (dev) or true (prod/HTTPS)

# LLM — voice & receipt parser
OPENAI_API_KEY=your-google-gemini-api-key    # or any OpenAI-compatible key
OPENAI_MODEL=gemini-3.8-flash                # model name
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta   # Gemini endpoint
LLM_TIMEOUT_MS=90000

# For Gemini, use a Google AI Studio / Google Cloud API key for a project that
# has the Generative Language API enabled and available quota. The `OPENAI_`
# variable names are retained for compatibility; they do not change which
# provider validates the key.

# Optional LLM fallbacks (used if the primary is down)
# LLM_FALLBACK_CONFIGS='[
#   {"apiKey":"sk-or-v1-...","model":"gpt-4o-mini","baseUrl":"https://openrouter.ai/api/v1","type":"openai","label":"openrouter"}
# ]'

# Demo mode (no LLM key required)
RECEIPT_MOCK=true          # returns synthetic drafts instead of calling the LLM
NODE_ENV=development
```

| Variable | Required | Default | What it does |
| :--- | :--: | :--- | :--- |
| `MONGODB_URI` | ✅ | — | MongoDB connection string |
| `PORT` | — | `5000` | API listen port |
| `CORS_ORIGIN` | — | `http://localhost:5173` | The only allowed browser origin |
| `JWT_SECRET` | ✅ | — | Signing secret, 32+ characters |
| `JWT_EXPIRES_IN` | — | `15m` | Access-token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | — | `7` | Refresh-session lifetime in days |
| `COOKIE_SAME_SITE` | — | `lax` | `lax` / `strict` / `none` |
| `COOKIE_SECURE` | — | `false` | `true` requires HTTPS |
| `OPENAI_API_KEY` | — | — | Provider API key; must be a Google Gemini key when `OPENAI_BASE_URL` points to Gemini |
| `OPENAI_MODEL` | — | `gpt-4o-mini` | Model name |
| `OPENAI_BASE_URL` | — | `https://api.openai.com/v1` | Provider base URL; set to `https://generativelanguage.googleapis.com/v1beta` for Gemini |
| `LLM_TIMEOUT_MS` | — | `90000` | Per-request timeout in ms |
| `LLM_FALLBACK_CONFIGS` | — | — | JSON array of backup LLM endpoints |
| `RECEIPT_MOCK` | — | `false` | `true` enables stub readings without an LLM key (dev only) |
| `NODE_ENV` | — | — | `development` or `production` |

---

## 📌 API reference

Base URL `http://localhost:5000/api`

All routes under `/api/*` (except `/api/health`, `/api/voice/status`, `/api/auth/*`) require a valid `Authorization: Bearer <token>` header. The token comes from `/api/auth/login` or `/api/auth/register`; the refresh cookie silently renews it when it expires.

### Health

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `GET` | `/api/health` | Liveness probe | — |

### Auth — *session management*

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `POST` | `/api/auth/register` | Create account + start session | — |
| `POST` | `/api/auth/login` | Sign in + start session | — |
| `GET` | `/api/auth/me` | Current user profile | ✅ |
| `POST` | `/api/auth/refresh` | Rotate access token via refresh cookie | — (cookie) |
| `POST` | `/api/auth/logout` | Revoke current session | — (cookie) |

### Transactions — *the ledger*

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `POST` | `/api/transactions` | Pin a new entry | ✅ |
| `GET` | `/api/transactions` | List entries (filter + paginate) | ✅ |
| `GET` | `/api/transactions/:id` | Read one entry | ✅ |
| `PATCH` | `/api/transactions/:id` | Correct an entry | ✅ |
| `DELETE` | `/api/transactions/:id` | Tear an entry out | ✅ |

**Query parameters — `GET /api/transactions`**

| Param | Type | Default | Notes |
| :--- | :--- | :--- | :--- |
| `type` | `income` \| `expense` | — | |
| `category` | string | — | Exact match |
| `from` | ISO datetime | — | Inclusive lower bound |
| `to` | ISO datetime | — | Inclusive upper bound |
| `page` | int ≥ 1 | `1` | |
| `limit` | int 1–100 | `20` | |

### Voice-to-ledger

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `POST` | `/api/voice/parse` | Parse a spoken transcript into a draft entry | ✅ |
| `GET` | `/api/voice/status` | LLM availability (`configured`, `mocked`) | — |

**`POST /api/voice/parse` body:**

```json
{
  "transcript": "I spent 1,500 rupees on dinner last night",
  "asOf": "2026-10-20T20:00:00+05:30",
  "locale": "en-LK"
}
```

- `transcript` — the sentence to parse (spoken or typed)
- `asOf` — the speaker's **local** ISO datetime with offset, so "yesterday" resolves correctly
- `locale` — browser locale (e.g. `en-LK`), so "rupees" maps to LKR

Returns a `ReceiptDraft` (type, amountMinor, currency, category, merchant, date, note) that the frontend pre-fills into the pin form. Nothing is saved until the user clicks **Pin**.

### Investments — *the vault*

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `POST` | `/api/investments` | Create a holding | ✅ |
| `GET` | `/api/investments` | List all holdings | ✅ |
| `GET` | `/api/investments/:id` | Read one holding | ✅ |
| `PATCH` | `/api/investments/:id` | Correct a holding | ✅ |
| `DELETE` | `/api/investments/:id` | Remove a holding | ✅ |

Investments live in their own collection and are **never** summed into the monthly income/expense ledger. Buying an ETF is not an expense unless you also pin a ledger entry yourself.

### Stickers — *scrapbook stamps*

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `GET` | `/api/stickers` | Computed stamp state (earned / locked) | ✅ |

**Query parameters — `GET /api/stickers`**

| Param | Type | Default | Notes |
| :--- | :--- | :--- | :--- |
| `timeZone` | IANA zone (e.g. `Asia/Colombo`) | `UTC` | Used for streak-day boundaries |

Stickers are computed on the fly from transactions + investments — no separate unlock table:

| Sticker | Earned when |
| :--- | :--- |
| `first_pin` | ≥ 1 transaction |
| `ten_entries` | ≥ 10 transactions |
| `seven_day_streak` | ≥ 7 consecutive calendar days with an entry |
| `thirty_day_streak` | ≥ 30 consecutive calendar days with an entry |
| `first_holding` | ≥ 1 investment |
| `savings_pot` | ≥ 1 investment with `kind: "savings"` |

---

## 🧾 Data models

### Transaction

```ts
{
  _id: string
  userId: string              // from verified JWT, never from body
  type: 'income' | 'expense'
  amountMinor: number         // integer minor units, > 0, safe integer
  currency: string            // ISO 4217, 3 letters uppercased
  category: string            // ≤ 50 chars
  description?: string        // ≤ 500 chars
  date: Date                  // ISO datetime with offset
  createdAt, updatedAt: Date  // automatic
}
```

### Investment

```ts
{
  _id: string
  userId: string
  name: string                // "Emergency fund", "S&P ETF", "NSB savings"
  kind: 'savings' | 'fund' | 'stock' | 'other'
  amountMinor: number         // integer minor units, cost put in
  currentMinor: number        // integer minor units, current worth (defaults to cost)
  currency: string            // ISO 4217
  openedAt: Date
  note?: string               // ≤ 500 chars
  createdAt, updatedAt: Date  // automatic
}
```

> ### 🧠 *Why `amountMinor` and not `amount`?*
> In JavaScript, `0.1 + 0.2` gives `0.30000000000000004`, because decimals are stored as
> binary floating-point. Add up enough expenses and the error shows up in your balance.
>
> So Pennywise stores **integer minor units** — `$10.50` is `1050` — and converts only at
> the edges: `Math.round(value * 100)` on the way in, `(cents / 100).toFixed(2)` on the
> way out. Storing the currency alongside the amount lets the same ledger hold USD, LKR
> and EUR without touching stored data during conversion.

---

## 🎙️ Voice-to-ledger

The voice flow is:

1. **Browser** records speech via `SpeechRecognition` / `webkitSpeechRecognition` (Chrome/Edge)
2. **Frontend** sends `{ transcript, asOf, locale }` to `POST /api/voice/parse`
3. **Backend** calls the LLM (Gemini by default) with a voice-specific prompt:
   - relative dates resolved from `asOf` ("last night", "this morning")
   - spoken numbers ("fifteen hundred" → 1500)
   - default type `expense` unless clearly paid/received
   - returns a `ReceiptDraft`
4. **Frontend** pre-fills the pin form; nothing is saved until the user clicks **Pin**

### Resilience

- **Fallback providers**: `LLM_FALLBACK_CONFIGS` lets you list backup endpoints (OpenRouter, Together, etc.) that are tried if the primary fails
- **Response caching**: identical prompts (common phrases like "I spent Rs 50 on dinner") are cached for 5 minutes — no API call on repeat
- **Circuit breakers**: after 3 consecutive failures an endpoint is locked out for 60 seconds; one trial request is allowed after cooldown
- **Mock mode**: `RECEIPT_MOCK=true` returns synthetic drafts without any LLM key (development only, never in production)

---

## 📜 Scripts

| Script | What it does |
| :--- | :--- |
| `npm run dev` | Hot-reloading dev server via `tsx watch` |
| `npm run build` | Type-checks and compiles TypeScript to `dist/` |
| `npm start` | Runs the compiled server — `node dist/server.js` |

The build is `tsc` with **`strict`**, `noUncheckedIndexedAccess` and `noImplicitOverride`
switched on — so the compiler catches the mistakes that would otherwise show up as wrong
balances later.

---

## 🛡️ Security notes

- **Helmet** sets standard HTTP security headers
- **CORS** is scoped to a single origin, never `*`
- **Refresh tokens** are HttpOnly cookies, rotated on every use, with reuse detection that revokes all sessions on theft
- **Access tokens** are short-lived JWTs (default 15 minutes)
- **Body limit** of 10 kb blocks oversized payloads
- **Fail-fast config** — no silent defaults for database URI or JWT secret
- **Generic 500s** — stack traces never reach the client
- **Zod at the edge** — nothing unvalidated reaches MongoDB

---

## 🧭 Roadmap

| Version | Planned additions |
| :--- | :--- |
| **1.0** | ✅ Transaction CRUD · ✅ Auth · ✅ Voice-to-ledger · ✅ Investments vault · ✅ Scrapbook stickers |
| **1.1** | Category budgets with progress "ink bars", CSV export of the ledger |
| **1.2** | Recurring transactions, custom categories |
| **2.0** | Savings goals ("jars"), PDF month-end summary styled as a journal spread, receipt photos as scrapbook clippings |

---

## 🤝 Contributing

1. Branch off `main` with a descriptive name.
2. Keep the layering — controllers handle HTTP, services handle data.
3. Validate at the edge, and mirror the rule in the schema.
4. Never store money as a floating-point decimal.

---

## 📖 Glossary

| Term | Meaning |
| :--- | :--- |
| **Minor units** | The smallest denomination of a currency — cents, pence, rupees. Integers, so arithmetic is exact. |
| **ISO 4217** | The three-letter standard for currency codes: `USD`, `EUR`, `LKR`. |
| **Zod** | A TypeScript-first schema library that validates at runtime and infers types at compile time. |
| **Circuit breaker** | Temporarily locks out a failing LLM provider so the app doesn't keep waiting on dead timeouts. |
| **ReceiptDraft** | The shared JSON shape (type, amountMinor, currency, category, date, note) used by both voice and receipt parsing. |

---

<p align="center">
  <sub>
    <b>pennywise-backend</b> · part of <a href="https://github.com/lasandisal/pennywise-backend">Pennywise</a>
    · <a href="https://github.com/lasandisal/pennywise-frontend">pennywise-frontend</a><br>
    <em>Pennywise: small entries, kept faithfully, add up to a story.</em>
  </sub>
</p>