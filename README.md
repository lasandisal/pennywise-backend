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
  <img src="https://img.shields.io/badge/status-page%201%20of%2017-7C8B6A?style=flat-square" alt="Progress: Page 1 of 17" />
  <img src="https://img.shields.io/badge/money-stored%20as%20INTEGER%20MINOR%20UNITS-B5543A?style=flat-square" alt="Integer minor units" />
  <img src="https://img.shields.io/badge/theme-tea--stained%20paper-F4ECD8?style=flat-square&labelColor=3B2F2F" alt="Theme" />
</p>

<p align="center">
  <a href="#-what-lives-here">🗂️ What lives here</a> ·
  <a href="#-getting-started">🚀 Getting started</a> ·
  <a href="#-api-reference">📌 API reference</a> ·
  <a href="#-the-data-model">🧾 Data model</a> ·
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
                                                        │  MongoDB — transactions in integers │
                                                        └─────────────────────────────────────┘
```

**Division of labour**

| Layer | Responsibility |
| :--- | :--- |
| <b>Frontend</b> | Forms, state, charts, theming, currency display conversion |
| <b>Backend (this repo)</b> | Validation, business rules, persistence, error shaping |
| <b>Database</b> | Durable storage and (later) the heavy summing work |

---

## 📋 Progress — the seven pages

Honest status against the project checklist. Nothing is over-claimed here.

| # | Page | Status | Notes |
| :-: | :--- | :--: | :--- |
| 1 | Project setup | ✅ | Dev server, TypeScript build, git remote, MongoDB connection all working |
| 2 | Transaction management | ✅ | Full CRUD + filtering + pagination |
| 3 | Authentication | ⏳ | JWT + bcrypt planned — `userId` not yet on the schema |
| 4 | React → API wiring | ⏳ | Frontend scaffolded, API client pending |
| 5 | Financial calculations | ⏳ | Aggregation endpoints planned |
| 6 | Charts & currency | ⏳ | Recharts + exchange-rate proxy planned |
| 7 | Test & deploy | ⏳ | No tests yet |

> **📌 Remember:** authentication is not wired up yet — **every transaction endpoint is
> currently public.** Do not put real user data in this until `userId` ownership checks land.

---

## ✅ Shipped so far

<table>
<tr><td width="50%" valign="top">

**🧾 The Ledger — Transaction CRUD**
- `POST /api/transactions` — pin a new entry
- `GET /api/transactions` — list, filter, paginate
- `GET /api/transactions/:id` — read one entry
- `PATCH /api/transactions/:id` — correct an entry
- `DELETE /api/transactions/:id` — tear an entry out

</td><td width="50%" valign="top">

**🔍 Filter & paginate**
- Filter by `type`, `category`, `from`, `to`
- `page` and `limit` (max 100) with `totalPages`
- Sorted `date: -1`, then `_id: -1` for stable order
- `from` must be before `to` — checked, not assumed

</td></tr>
<tr><td valign="top">

**🛡️ Guarded at the edge**
- Zod schemas reject bad bodies before Mongo is touched
- `.strict()` rejects unknown keys
- `Number.isSafeInteger` on every amount
- ISO 4217 currency-code check, uppercased
- Helmet, scoped CORS, 10 kb body cap

</td><td valign="top">

**💰 Money that adds up**
- Amounts stored as **integer minor units**
- `1050` cents — never `10.50` in binary float
- `Number.isSafeInteger` guards the schema
- ISO date-time with offset required on input

</td></tr>
</table>

---

## 🧱 Project structure

```
pennywise-backend/
├── src/
│   ├── server.ts                     # entry point — waits for Mongo, then listens
│   ├── app.ts                        # middleware wiring + route mounting
│   │
│   ├── config/
│   │   └── database.ts               # Mongoose connection (fails fast without URI)
│   │
│   ├── models/
│   │   └── transaction.model.ts      # the Mongo "table" + schema rules
│   │
│   ├── validators/
│   │   └── transaction.validator.ts  # Zod schemas for body, update body & query
│   │
│   ├── controllers/
│   │   └── transaction.controller.ts # HTTP in, HTTP out — no business logic
│   │
│   ├── services/
│   │   └── transaction.service.ts    # the actual CRUD against MongoDB
│   │
│   ├── routes/
│   │   ├── health.routes.ts          # GET /api/health
│   │   └── transaction.routes.ts     # /api/transactions
│   │
│   └── middleware/
│       └── error.middleware.ts       # one error shape for the whole API
│
├── .env.example
├── package.json
└── tsconfig.json
```

> **🧩 Why the layers?** The controller never touches Mongo and the service never touches
> `req`/`res`. That split is what makes the aggregation logic unit-testable later.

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
```

| Variable | Required | Default | What it does |
| :--- | :--: | :--- | :--- |
| `MONGODB_URI` | ✅ | — | Connection string. The server refuses to boot without it. |
| `PORT` | — | `5000` | Port the API listens on. |
| `CORS_ORIGIN` | — | `http://localhost:5173` | The **only** allowed browser origin. |

> **⚠️ Small snag:** `.env.example` currently ships `CLIENT_URL`, but `app.ts` reads
> `CORS_ORIGIN`. Until that is reconciled, set **`CORS_ORIGIN`** — otherwise the app
> silently falls back to the default origin. (`JWT_SECRET`, `JWT_EXPIRES_IN` and
> `EXCHANGE_API_KEY` arrive with the auth and rates pages.)

---

## 📌 API reference

Base URL `http://localhost:5000/api`

> **🔓 Currently open.** Every route below is unauthenticated until the auth page lands —
> the `Authorization: Bearer <token>` header will be required from `/api/auth/*` onwards.

### Health

| Method | Endpoint | Purpose | Auth |
| :---: | :--- | :--- | :--: |
| `GET` | `/api/health` | Liveness probe | — |

### Transactions — *the ledger*

| Method | Endpoint | Purpose |
| :---: | :--- | :--- |
| `POST` | `/api/transactions` | Pin a new entry |
| `GET` | `/api/transactions` | List entries (filter + paginate) |
| `GET` | `/api/transactions/:id` | Read one entry |
| `PATCH` | `/api/transactions/:id` | Correct an entry |
| `DELETE` | `/api/transactions/:id` | Tear an entry out |

### Query parameters — `GET /api/transactions`

| Param | Type | Default | Notes |
| :--- | :--- | :--- | :--- |
| `type` | `income` \| `expense` | — | |
| `category` | string | — | Exact match, 1–50 chars |
| `from` | ISO datetime | — | Inclusive lower bound |
| `to` | ISO datetime | — | Inclusive upper bound |
| `page` | int ≥ 1 | `1` | |
| `limit` | int 1–100 | `20` | |

---

### ✏️ Pin a new entry

```bash
curl -X POST http://localhost:5000/api/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "type": "expense",
    "amountMinor": 5000,
    "currency": "USD",
    "category": "Food",
    "description": "Sunday market",
    "date": "2026-10-18T00:00:00.000Z"
  }'
```

**`201 Created`**
```json
{
  "success": true,
  "data": {
    "_id": "6710f3a9c2e14b0012ab34cd",
    "type": "expense",
    "amountMinor": 5000,
    "currency": "USD",
    "category": "Food",
    "description": "Sunday market",
    "date": "2026-10-18T00:00:00.000Z",
    "createdAt": "2026-10-18T09:12:44.301Z",
    "updatedAt": "2026-10-18T09:12:44.301Z"
  }
}
```

### 📖 Flip through the ledger

```bash
curl "http://localhost:5000/api/transactions?type=expense&category=Food&page=1&limit=20"
```

**`200 OK`**
```json
{
  "success": true,
  "items": [ { "_id": "6710f3…", "amountMinor": 5000, "…": "…" } ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

### ✂️ Tear an entry out

```bash
curl -X DELETE http://localhost:5000/api/transactions/6710f3a9c2e14b0012ab34cd
```

**`204 No Content`** — and `404` if the entry is not there.

---

## 🧾 The data model

One collection so far. `userId` arrives with authentication.

```ts
{
  type:        'income' | 'expense'   // required, enum
  amountMinor: number                  // required, min 1, SAFE INTEGER
  currency:    string                  // required, 'ABC' — ISO 4217, uppercased
  category:    string                  // required, ≤ 50 chars
  description?: string                 // optional, ≤ 500 chars
  date:        Date                    // required
  createdAt / updatedAt                // automatic
}
```

> ### 🧠 *Why `amountMinor` and not `amount`?*
> In JavaScript, `0.1 + 0.2` gives `0.30000000000000004`, because decimals are stored as
> binary floating-point. Add up enough expenses and the error shows up in your balance.
>
> So Pennywise stores **integer minor units** — `$10.50` is `1050` — and converts only at
> the edges: `Math.round(parseFloat(value) * 100)` on the way in, `(cents / 100).toFixed(2)`
> on the way out. Storing the currency *alongside* the amount is what lets the same ledger
> hold entries in USD, LKR and EUR without ever touching stored data during conversion.

**Suggested categories** — *Expense:* Food, Rent, Utilities, Transport, Entertainment, Health,
Shopping, Other. *Income:* Salary, Freelance, Gift, Other.

---

## ✅ Validation rules

Enforced by Zod **and** re-checked by the Mongoose schema — the edge and the database
always agree.

| Field | Rule |
| :--- | :--- |
| `type` | Required. Exactly `income` or `expense`. |
| `amountMinor` | Required on create. Integer, `> 0`, passes `Number.isSafeInteger`. |
| `currency` | Required on create. 3 letters, trimmed, uppercased to ISO 4217. |
| `category` | Required on create. Trimmed, 1–50 characters. |
| `description` | Optional. Trimmed, ≤ 500 characters. |
| `date` | Required on create. ISO 8601 **with offset**, parsed to `Date`. |
| *any body* | `.strict()` — unknown keys are rejected, not ignored. |
| *update body* | At least one field must be present. |

### 🚦 Response & error shapes

| Status | When | Body |
| :---: | :--- | :--- |
| `200` | Read succeeded | `{ "success": true, "data": … }` |
| `201` | Created | `{ "success": true, "data": … }` |
| `204` | Deleted | *empty* |
| `400` | Zod or Mongoose validation failed | `{ "success": false, "message": "…" }` |
| `404` | No such entry / unknown route | `{ "success": false, "message": "…" }` |
| `409` | Duplicate key (`11000`) | `{ "success": false, "message": "…" }` |
| `500` | Anything unexpected | `{ "success": false, "message": "An unexpected server error occurred" }`

> One error shape for the whole API — the frontend only ever has to read `success` and `message`.

---

## 🛡️ Security notes

Already in place:
- **Helmet** sets the standard HTTP security headers.
- **CORS** is scoped to a single origin, not `*`.
- **Body limit** of 10 kb blocks accidental (or deliberate) oversized payloads.
- **Fail-fast config** — no silent defaults for the database URI.
- **Generic 500s** — stack traces and internal details never reach the client.
- **Zod at the edge** — nothing unvalidated reaches MongoDB.

Coming with the auth page:
- bcrypt password hashing (cost factor ≥ 10)
- JWT signed with a strong `JWT_SECRET`
- **Ownership on every read, update and delete** — always filter by `userId` from the
  verified token, never from the request body
- Rate limiting on auth routes
- Never logging passwords, tokens or full request bodies

---

## 📜 Scripts

| Script | What it does |
| :--- | :--- |
| `npm run dev` | Hot-reloading dev server via `tsx watch` |
| `npm run build` | Type-checks and compiles TypeScript to `dist/` |
| `npm start` | Runs the compiled server — `node dist/server.js` |
| `npm run typecheck` | *(add if desired)* `tsc --noEmit` |

The build is `tsc` with **`strict`**, `noUncheckedIndexedAccess` and `noImplicitOverride`
switched on — so the compiler catches the mistakes that would otherwise show up as wrong
balances later.

---

## 🧭 Roadmap

| Version | Planned additions |
| :--- | :--- |
| **1.0** | ✅ Transaction CRUD &nbsp;·&nbsp; ⏳ Auth &nbsp;·&nbsp; ⏳ Dashboard stats &nbsp;·&nbsp; ⏳ Charts &nbsp;·&nbsp; ⏳ Currency conversion |
| **1.1** | Category budgets with progress "ink bars", CSV export of the ledger |
| **1.2** | Recurring transactions, custom categories |
| **2.0** | Savings goals ("jars"), PDF month-end summary styled as a journal spread, receipt photos as scrapbook clippings |

Endpoint-shaped goals for the backend:
- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET /api/stats/summary` · `GET /api/stats/by-category` · `GET /api/stats/monthly-trend`
- `PATCH /api/users/currency` · `GET /api/rates?base=USD` *(cached proxy)*

> **📌 Remember:** stored data is never changed by currency conversion — it happens only at
> display time, in the frontend.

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
| **Aggregation pipeline** | A sequence of MongoDB stages (`$match`, `$group`, `$sort`) that turns documents into summarised results. |
| **Minor units** | The smallest denomination of a currency — cents, pence, rupees. Integers, so arithmetic is exact. |
| **ISO 4217** | The three-letter standard for currency codes: `USD`, `EUR`, `LKR`. |
| **Zod** | A TypeScript-first schema library that validates at runtime and infers types at compile time. |
| **Helmet** | Express middleware that sets secure HTTP headers by default. |

---

<p align="center">
  <sub>
    <b>pennywise-backend</b> · part of <a href="https://github.com/lasandisal/pennywise-backend">Pennywise</a>
    · <a href="https://github.com/lasandisal/pennywise-frontend">pennywise-frontend</a><br>
    <em>Pennywise: small entries, kept faithfully, add up to a story.</em>
  </sub>
</p>