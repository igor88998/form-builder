# Form Builder

Form Builder — система для створення та заповнення форм. Адмін-панель (захищена авторизацією) для CRUD форм і публічна частина для перегляду та заповнення опублікованих форм.

## Стек (відповідно до ТЗ)

| Пункт             | Вибір                              |
| ----------------- | ---------------------------------- |
| Мова              | TypeScript                         |
| Framework         | React Router 7 (наступник RemixJS) |
| Валідація         | Zod                                |
| ORM               | Prisma                             |
| БД                | PostgreSQL                         |
| Авторизація       | Session (httpOnly cookies)         |
| UI                | Tailwind CSS                       |
| API               | REST (loaders/actions)             |
| Якість коду       | ESLint, Prettier                   |
| Пакетний менеджер | npm                                |
| Збірка            | Vite                               |
| Середовище        | Docker Compose (PostgreSQL)        |
| Документація      | README.md                          |

## Що реалізовано

### Адмін-панель (приватна зона)

- **CRUD форм**: створення, редагування, видалення форм.
- **Типи полів**: `text` (label, placeholder, required, minLength, maxLength), `number` (label, placeholder, required, min, max, step), `textarea` (label, placeholder, required, minLength, maxLength, rows).
- **Редактор форм**: екран редагування з прев’ю (список полів), клік по полю відкриває сайдбар із налаштуваннями поля.
- **Збереження в БД**: структура форми зберігається в PostgreSQL через Prisma (JSONB для схеми полів).
- **Add field with AI** (бонус): у редакторі форми блок «Add field with AI» — опис поля природною мовою; через **LangChain.js** спочатку запит до OpenAI, при 429/quota — fallback на Groq; валідація через Zod, поле додається до форми.

### Публічна частина

- **Головна** (`/`): список доступних (опублікованих) форм.
- **Заповнення форми** (`/forms/:id`): відкриття опублікованої форми, заповнення, після сабміту — модальне вікно з введеними даними для підтвердження, потім збереження відповіді.

### Авторизація

- Реєстрація (`/register`), вхід (`/login`), вихід (`/logout`).
- Захищені маршрути `/admin/*`: при відсутності сесії редірект на `/login` з `redirectTo`.

## Запуск

1. **База даних (Docker Compose):**

   ```bash
   docker compose up -d db
   ```

2. **Змінні оточення:** у корені проєкту файл `.env`:
   - `DATABASE_URL` — PostgreSQL (наприклад, `postgresql://form_builder:form_builder@localhost:5432/form_builder?schema=public`).
   - `OPENAI_API_KEY` — ключ OpenAI для AI-генерації полів (опційно).

- `GROQ_API_KEY` — **безкоштовний** ключ Groq для тієї ж фічі: [console.groq.com](https://console.groq.com). Якщо OpenAI повертає 429 (quota) або ключа немає, використовується Groq.

3. **Міграції та генерація Prisma:**

   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```

4. **Запуск додатку:**
   ```bash
   npm install
   npm run dev
   ```

Додаток доступний за замовчуванням на `http://localhost:5173`.

## Назва та іконка в браузері

- **Назва застосунку** задається в `app/root.tsx`: тег `<title>Form Builder</title>` і при потребі `<meta name="description" ... />`.
- **Іконка (favicon)** у вкладці браузера:
  - За замовчуванням використовується `public/favicon.svg`.
  - Щоб поставити свою іконку: заміни файл `public/favicon.svg` на свій SVG або додай у `public/` файл `favicon.ico` і в `app/root.tsx` у масиві `links` додай рядок: `{ rel: "icon", href: "/favicon.ico" }`.
  - Після зміни перезавантаж сторінку (іноді потрібне жорстке оновлення Ctrl+F5), щоб браузер підхопив нову іконку.

## Скрипти

- `npm run dev` — режим розробки.
- `npm run build` — збірка для продакшену.
- `npm run start` — запуск зібраного сервера.
- `npm run typecheck` — перевірка типів TypeScript.
- `npm run lint` — перевірка ESLint.
- `npm run format` — форматування коду Prettier.

## Структура проєкту (архітектура)

```
app/
├── root.tsx              # Корінь: Layout, ErrorBoundary, глобальні links
├── app.css
├── routes.ts             # Оголошення маршрутів
├── routes/               # Сторінки (один файл = маршрут)
│   ├── forms._index.tsx  # Головна: список опублікованих форм
│   ├── forms.$id.tsx     # Публічна форма: заповнення + модальне підтвердження
│   ├── admin.forms._index.tsx   # Адмін: список усіх форм, CRUD
│   ├── admin.forms.new.tsx      # Адмін: створення форми
│   ├── admin.forms.$id.edit.tsx # Адмін: редактор форми (прев’ю + сайдбар)
│   ├── login.tsx
│   ├── register.tsx
│   ├── logout.tsx
│   └── 404.tsx           # Catch-all для невідомих URL
├── features/
│   ├── auth/
│   │   └── auth.server.ts  # Сесії, requireUser, verifyLogin, login/logout
│   └── forms/
│       ├── schemas/        # Zod: field.schema.ts, form.schema.ts
│       └── services/       # form.server.ts — робота з БД через Prisma
└── shared/
    └── lib/
        └── db.server.ts    # Екземпляр Prisma (PostgreSQL)
prisma/
├── schema.prisma
└── migrations/
```

- **Маршрути** — тільки в `app/routes/`; логіка loader/action, UI компонент у одному файлі.
- **Фіча forms** — схеми валідації (Zod) і серверні сервіси (Prisma) окремо від роутів; роути імпортують з `~/features/forms/`.
- **Фіча auth** — логіка авторизації в `features/auth/`; маршрути імпортують звідси.
- **Shared** — тільки спільна інфраструктура (БД); авторизація в `features/auth/`.

---

Built with React Router, Prisma, Tailwind CSS.
