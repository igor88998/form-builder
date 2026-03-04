# Form Builder

Form Builder is a web app for creating and filling dynamic forms. It has an admin panel (protected by auth) for form CRUD and a public area to view and submit published forms.

## Tech stack

| Item           | Choice                          |
| -------------- | ------------------------------- |
| Language      | TypeScript                      |
| Framework     | React Router 7 (Remix successor)|
| Validation    | Zod                             |
| ORM           | Prisma                          |
| Database      | PostgreSQL                      |
| Auth          | Session (httpOnly cookies)      |
| UI            | Tailwind CSS                    |
| API           | REST (loaders/actions)          |
| Code quality  | ESLint, Prettier                |
| Package manager | npm                           |
| Build         | Vite                            |
| Environment   | Docker Compose (PostgreSQL)     |
| Docs          | README.md                       |

## What’s included

### Admin panel (private)

- **Form CRUD**: create, edit, delete forms.
- **Field types**: `text` (label, placeholder, required, minLength, maxLength), `number` (label, placeholder, required, min, max, step), `textarea` (label, placeholder, required, minLength, maxLength, rows).
- **Form editor**: edit screen with preview (field list); clicking a field opens a sidebar with its settings.
- **Persistence**: form structure is stored in PostgreSQL via Prisma (JSONB for the field schema).
- **Add field with AI** (bonus): in the form editor, an “Add field with AI” block — describe the field in natural language; **LangChain.js** calls OpenAI first, falls back to Groq on 429/quota; response is validated with Zod and the field is added to the form.

### Public area

- **Home** (`/`): list of published forms.
- **Fill form** (`/forms/:id`): open a published form, fill it, then a confirmation modal shows the entered data before saving the submission.

### Auth

- Register (`/register`), login (`/login`), logout (`/logout`).
- Routes under `/admin/*` are protected; missing session redirects to `/login` with `redirectTo`.

## Getting started

1. **Database (Docker Compose):**

   ```bash
   docker compose up -d db
   ```

2. **Environment variables** — in the project root, create or edit `.env`:
   - `DATABASE_URL` — PostgreSQL connection string (e.g. `postgresql://form_builder:form_builder@localhost:5432/form_builder?schema=public`).
   - `OPENAI_API_KEY` — optional; used for AI-generated fields.
   - `GROQ_API_KEY` — **free** key for the same feature: [console.groq.com](https://console.groq.com). Used when OpenAI returns 429 (quota) or when no OpenAI key is set.

3. **Prisma generate and migrate:**

   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```

4. **Run the app:**

   ```bash
   npm install
   npm run dev
   ```

   The app is available at `http://localhost:5173` by default.

## App name and favicon

- **App title** is set in `app/root.tsx`: `<title>Form Builder</title>` and optionally `<meta name="description" ... />`.
- **Favicon** (browser tab icon):
  - Default: `public/favicon.svg`.
  - To use your own: replace `public/favicon.svg` with your SVG, or add `public/favicon.ico` and in `app/root.tsx` add to the `links` array: `{ rel: "icon", href: "/favicon.ico" }`.
  - Reload the page (or hard refresh with Ctrl+F5) so the browser picks up the new icon.

## Scripts

- `npm run dev` — development server.
- `npm run build` — production build.
- `npm run start` — run the built server.
- `npm run typecheck` — TypeScript type check.
- `npm run lint` — ESLint.
- `npm run format` — Prettier.

## Project structure

```
app/
├── root.tsx              # Root: Layout, ErrorBoundary, global links
├── app.css
├── routes.ts             # Route definitions
├── routes/               # Pages (one file per route)
│   ├── forms._index.tsx  # Home: list of published forms
│   ├── forms.$id.tsx     # Public form: fill + confirmation modal
│   ├── admin.forms._index.tsx   # Admin: list of all forms, CRUD
│   ├── admin.forms.new.tsx      # Admin: create form
│   ├── admin.forms.$id.edit.tsx # Admin: form editor (preview + sidebar)
│   ├── login.tsx
│   ├── register.tsx
│   ├── logout.tsx
│   └── 404.tsx           # Catch-all for unknown URLs
├── features/
│   ├── auth/
│   │   └── auth.server.ts  # Sessions, requireUser, verifyLogin, login/logout
│   └── forms/
│       ├── schemas/        # Zod: field.schema.ts, form.schema.ts
│       ├── services/       # form.server.ts — DB via Prisma
│       └── ai.server.ts    # LangChain.js: OpenAI / Groq for AI fields
└── shared/
    └── lib/
        └── db.server.ts    # Prisma client (PostgreSQL)
prisma/
├── schema.prisma
└── migrations/
```

- **Routes** live in `app/routes/`; each file holds loader/action logic and the page component.
- **Forms feature** — Zod schemas and Prisma services in `~/features/forms/`; routes import from there.
- **Auth feature** — auth logic in `features/auth/`; routes import from there.
- **Shared** — only shared infra (DB); auth lives under `features/auth/`.

---

Built with React Router, Prisma, Tailwind CSS.
