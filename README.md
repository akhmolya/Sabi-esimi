# Сәбиге есім

Жабық отбасылық кеңістік для совместного выбора имени малыша. React + TypeScript + Vite, Tailwind CSS, Supabase Auth/Postgres/RLS/Realtime/Storage и Edge Functions.

## Палитра и арт-дирекция

- Дневное небо: градиент `#B6E3FF` → `#DDF2FF` → `#F5FBFF`, насыщенный синий `#2476B9`, тёмно-синий `#193551`, солнечное золото `#E9B83F`.
- Ночное небо: `#0A1B31` → `#132C48`, светлые вставки `#78C8F3`, текст `#F4F8FC`, золото `#F2C14E`.
- Светлые карточки, объёмные округлые края, мягкие голубые тени и направленные блики; текст и элементы управления остаются на переднем плане.
- Literata для имён и заголовков, Noto Sans для интерфейса; оба шрифта содержат казахскую кириллицу.
- Шаг отступов 4/8 px, контент до 1100 px, увеличенные радиусы карточек и контролов.
- Основной знак — объёмный шаңырақ; солнце и золото используются точечно.

## Анимации

Переходы, каскады карточек, общие переходы имени, сравнение и финальное раскрытие
используют Framer Motion с пружинными переходами. Облака двигаются только через
transform/opacity; при `prefers-reduced-motion` 2D-облака и камера неподвижны.
R3F/Drei загружаются лениво только для входа/приглашения и финального раскрытия;
при слабом устройстве или недоступном WebGL показывается CSS 2D-сцена.
Системная настройка
`prefers-reduced-motion` учитывается по умолчанию. Организатор может временно
включить анимации в «Баптаулар» переключателем «Анимацияларды мәжбүрлеп қосу»;
выбор сохраняется в браузере на этом устройстве.

Страница `/dev/animations` доступна только организатору и содержит повторяемые
демонстрации переходов, карточек, счётчика, скелетона и финального раскрытия.
При отладке текущее значение `useReducedMotion()` выводится в консоль браузера.

## Структура

```text
src/
  App.tsx                 Маршруты, закрытые страницы и семейные сценарии
  i18n.ts                 Тексты интерфейса на kk и ru
  index.css               Токены дизайна, Tailwind и адаптивные стили
  lib/supabase.ts         Типы и клиент Supabase
supabase/
  config.toml             Выключенная публичная регистрация и JWT настройки функций
  migrations/             Схема, RLS, RPC и Storage policies
  functions/              register, invite, reset-password и setup Edge Functions
  seed.sql                8 казахских имён для разработки
public/
  manifest.webmanifest    Метаданные устанавливаемого PWA
  shanyrak.svg            Собственный знак приложения
  sw.js                   Кэш только оболочки приложения, без API-ответов
```

`src/i18n.ts` — источник всех локализованных интерфейсных строк. Английского
языка в пользовательском интерфейсе нет; язык по умолчанию — казахский.

## 1. Создать проект Supabase

1. Создайте проект в Supabase и сохраните Project URL и anon/public key.
2. В **Authentication → Providers → Email** оставьте вход по паролю включённым,
   отключите **Allow new users to sign up** и подтверждение email.
3. В **Authentication → URL Configuration** добавьте URL локального приложения
   и адрес production-сайта в Redirect URLs.
4. Скопируйте `.env.example` в `.env.local` и укажите только публичные значения:

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```

   `service_role` key нельзя добавлять в `.env.local`, клиент, Git или настройки
   Vercel/Netlify. Он используется только серверной средой Supabase Edge Functions.

## 2. Применить базу и Edge Functions

Установите Supabase CLI, затем из корня проекта выполните:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_ID
supabase db push
supabase secrets set ALLOWED_ORIGINS=https://YOUR_PROJECT.vercel.app
supabase functions deploy register
supabase functions deploy validate-invite
supabase functions deploy validate-setup
supabase functions deploy create-invite
supabase functions deploy reset-password
```

`ALLOWED_ORIGINS` — список origin через запятую. Локальные адреса
`http://localhost:5173` и `http://127.0.0.1:5173` разрешены автоматически.
После деплоя задайте production-домен Vercel; дополнительные домены можно
перечислить через запятую. Например, в PowerShell:

```powershell
npx.cmd supabase secrets set "ALLOWED_ORIGINS=https://YOUR_PROJECT.vercel.app,https://family.example.com"
```

Это можно задать и в Supabase Dashboard → Edge Functions → Secrets.
Переменные `SUPABASE_URL`, `SUPABASE_ANON_KEY` и `SUPABASE_SERVICE_ROLE_KEY`
доступны Edge Functions от Supabase. Проверяйте, что секретный ключ доступен
только в Supabase Functions secrets, а не в браузере.

`supabase/config.toml` выключает signup на уровне Supabase Auth; также проверьте
переключатель публичной регистрации в Dashboard. Это независимый от интерфейса
защитный слой.

Регистрация по приглашению создаёт Auth-пользователя через Admin API, затем
передаёт создание профиля и использование приглашения одной SQL-функции с
блокировкой строки. Если SQL-операция не проходит, функция удаляет созданного
Auth-пользователя. Auth Admin API и Postgres не поддерживают общую транзакцию,
поэтому предусмотрена компенсация ошибки.

## 3. Создать первого организатора

После миграции откройте `http://localhost:5173/setup`. Функция проверит, что
профилей ещё нет; первый аккаунт становится организатором. SQL-блокировка
гарантирует, что только один параллельный запрос сможет выполнить bootstrap.
После регистрации `/setup` больше не откроет форму.

После этого запустите `supabase/seed.sql` через SQL Editor, если нужны примеры
имён для разработки. Seed добавляет записи только при наличии первого профиля
и не создаёт фиктивные учётные записи.

## 4. Локальная разработка

```sh
npm install
npm run dev
npm run build
npm run lint
```

Рекомендуется Node.js 22.12+ (проектный Vite использует Rolldown). На Windows,
если PowerShell блокирует `npm.ps1`, используйте `npm.cmd`.

## 5. Деплой

Для Vercel импортируйте репозиторий, задайте `VITE_SUPABASE_URL` и
`VITE_SUPABASE_ANON_KEY`, оставьте команду сборки `npm run build` и каталог
`dist`. `vercel.json` перенаправляет запросы SPA на `index.html`.

Для Netlify используйте build command `npm run build`, publish directory `dist`
и правило SPA rewrite `/* /index.html 200`. Установите эти же две публичные
переменные сборки. После деплоя добавьте production URL в Supabase Auth
Redirect URLs и в секрет `ALLOWED_ORIGINS`.

## Безопасность и данные

- Все публичные таблицы имеют RLS; доступ даётся только активным участникам.
- Приглашения хранят только SHA-256 хэш токена; открытый token показывается один
  раз при создании ссылки.
- Оценки можно прочитать только владельцу; карточки получают только агрегат.
- Этапы, ограничения сравнений, голосование и регистрация проверяются на сервере.
- Edge Functions проверяют организаторскую роль перед выдачей приглашения,
  сбросом пароля и управлением участниками.
- Realtime включён для событий и предложений. API-ответы не кладутся в PWA-кэш.
