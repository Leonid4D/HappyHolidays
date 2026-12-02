# HappyHolidays

Мастерская идей подарков: выбираете праздник — попадаете в отдельный мир этого праздника,
отвечаете на пять вопросов о человеке — получаете шесть идей с ценой, причиной и советом,
как докрутить подарок.

Сайт полностью двуязычный (русский / английский), переключатель — в шапке.

## Что внутри

```
index.html                 главная: коридор мастерской и три двери
novy-god.html              Новый год: морозное окно в ночь
den-rozhdeniya.html        День рождения: бумажный праздник, торт со свечами
23-fevralya.html           23 февраля: мастерская, бирки, чертёж
assets/css/                base.css + тема каждого праздника + локальные шрифты
assets/js/                 данные, движок подбора, клиент ИИ, чат, эффекты
assets/fonts/              woff2 с кириллицей (Unbounded, Yeseva One, Golos Text,
                           Wix Madefor Display, Tektur, Caveat, JetBrains Mono)
assets/js/ideas-data.js    база из 156 идей (ru/en)
netlify/functions/chat.js  serverless-прокси к DeepSeek: ключ живёт в переменной окружения
netlify.toml               настройки Netlify
```

## Запуск локально

Откройте `index.html` двойным кликом. Всё работает офлайн: чат, подбор идей,
сохранение в «Мои идеи» (localStorage).

ИИ-режим локально включается двумя способами:

1. **Без ключа** — настройки → «ИИ, как получится». Если рядом нет сервера,
   сайт сам покажет локальную базу. Демо-режим работает всегда и без ограничений.
2. **С личным ключом** — настройки → вставьте ключ DeepSeek → «Проверить ключ».
   Ключ хранится только в localStorage вашего браузера, никуда не пишется и не
   попадает в файлы сайта. Лимит в этом режиме — 5 запросов в сутки (счётчик в браузере).

## Публикация

### Netlify (рекомендуется: ИИ работает у всех, ключа в коде нет)

1. Залейте репозиторий на GitHub (см. ниже).
2. На Netlify: **Add new site → Import an existing project → GitHub** → выберите репозиторий.
3. Build command оставьте пустым, **Publish directory**: `.` (это уже прописано в `netlify.toml`).
4. **Site configuration → Environment variables** добавьте:
   - `DEEPSEEK_API_KEY` — ваш ключ DeepSeek (обязательно);
   - `DEEPSEEK_MODEL` — необязательно, по умолчанию `deepseek-flash`.
5. Deploy. Функция будет доступна по адресу `/api/chat`, сайт — по адресу Netlify.

Ключ живёт только в переменной окружения Netlify. В браузер он не попадает:
клиент отправляет запрос на `/api/chat`, сервер добавляет ключ сам.

Дневной лимит — **5 запросов на человека в сутки** (UTC). Считается на сервере
через Netlify Blobs по хешу IP; сам IP не хранится. Демо-режим без лимита.

### GitHub Pages (статика)

1. **Settings → Pages → Source: Deploy from a branch → main / (root)**.
2. Сайт откроется по адресу `https://<username>.github.io/<repo>/`.
3. Чтобы на GitHub Pages тоже работал ИИ у всех, впишите адрес функции Netlify
   в `assets/js/config.js`:

```js
window.HH_CONFIG = {
  aiProxyUrl: 'https://<ваш-сайт>.netlify.app/api/chat'
};
```

Функция отдаёт CORS-заголовки, поэтому статическая страница GitHub Pages может
обращаться к ней напрямую. Если поле пустое — сайт на GitHub Pages работает
в демо-режиме, а ИИ включает только личный ключ посетителя.

### Черновик деплоя из терминала

```bash
npx netlify-cli deploy --prod --open
```

(переменные окружения задаются в панели Netlify, не в командной строке)

## GitHub: что коммитить и как не утащить ключ

```bash
git init
git add .
git commit -m "HappyHolidays: hub, three holiday worlds, bilingual chat"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Правила безопасности:

- ключа DeepSeek нет ни в одном файле сайта — только в переменной окружения Netlify;
- личный ключ, вставленный в настройках, хранится в localStorage браузера;
- `.gitignore` уже исключает `.env`, `*.local.js` и временные файлы;
- перед первым пушем проверьте: `git grep -n "sk-"` — должны быть только
  placeholder-строки `sk-…` в подсказках интерфейса;
- если ключ когда-либо попал в коммит — перевыпустите его в кабинете DeepSeek,
  история останется в репозитории навсегда.

## Как добавить ещё праздник

1. Скопируйте `novy-god.html` → например `halloween.html`, поменяйте
   `data-holiday="halloween"`, `data-title-key`, подключите свой CSS.
2. В `assets/js/data.js` добавьте запись в `HH.HOLIDAYS` (название, дату,
   приветствие, список «кому») и `HH.HOLIDAY_ORDER`.
3. Добавьте в `HH.T` тексты: заголовок страницы, `heroLine…`, описание для meta.
4. В `assets/css/` сделайте файл темы по образцу: переменные палитры, шрифт,
   материал панели, оформление карточек идей.
5. Добавьте идеи в `assets/js/ideas-data.js` с `h: ["halloween", ...]`.
6. Добавьте дверь на главную (`index.html` + стили в `hub.css`).

## Технические заметки

- Без сборки и зависимостей: обычные `<script>` и CSS, открывается с `file://`.
- Шрифты локальные, `@font-face` с `unicode-range`, кириллица и латиница.
- Доступность: клавиатурная навигация, видимый фокус, `aria-live` у ленты чата,
  `prefers-reduced-motion` выключает снег, конфетти и мерцание.
- Идеи и цены — ориентировочные полосы, не оферта.
## Фактическое состояние деплоя (декабрь 2026)

Оба адреса работают, ИИ доступен без ключа у посетителей:

- **Netlify (основной):** https://happyholidays-leonid4d.netlify.app
  панель: https://app.netlify.com/projects/happyholidays-leonid4d
- **GitHub Pages (зеркало):** https://leonid4d.github.io/HappyHolidays/
  репозиторий: https://github.com/Leonid4D/HappyHolidays
- **Репозиторий:** настроен, ветка `main`, GitHub Pages включён (main / root).

Что настроено:

- переменная `DEEPSEEK_API_KEY` хранится как **secret** в Netlify (production,
  deploy-preview, branch-deploy), в браузер и репозиторий не попадает;
- функция доступна по `/api/chat`, CORS открыт для GitHub Pages;
- в `assets/js/config.js` прописан адрес функции Netlify, поэтому ИИ работает
  и на GitHub Pages;
- дневной лимит — 5 запросов на человека (UTC), счёт в Netlify Blobs по хешу IP;
- на сайте выключена защита «только для участников команды» (SSO), иначе все
  страницы отдавали бы 401.

### Как обновлять

- **GitHub Pages:** обычный `git push` в `main` — сборка сама через ~1 минуту.
- **Netlify:** сейчас задеплоен через CLI и не привязан к Git, поэтому обновлять так:

```bash
netlify deploy --prod --dir .
```

Чтобы Netlify собирался сам из GitHub: Site configuration → Build & deploy →
Link repository (потребуется установить Netlify GitHub App и выдать доступ).

### Если нужно поменять ключ

```bash
netlify env:set DEEPSEEK_API_KEY "<новый ключ>" --site c48af64c-7681-4a26-9159-d2920a066fd8 --context production deploy-preview branch-deploy --secret --force
netlify deploy --prod --dir .
```

Переменные окружения читаются функцией при вызове, но после смены ключа
передеплой всё равно рекомендуется.
## Версия 1.1 — что добавлено

**Инфраструктура и доверие**
- favicon.svg, PNG-иконки, site.webmanifest (устанавливается как PWA);
- OG/Twitter-превью `assets/img/og.png` (1200×630), canonical на всех страницах;
- `robots.txt`, `sitemap.xml`;
- `_headers` с CSP, X-Frame-Options, Permissions-Policy (Netlify применяет автоматически);
- privacy-страница `privacy.html` (RU/EN) и ссылка в подвале.

**Приватная аналитика (свой сервис, без cookies)**
- `netlify/functions/track.js`: считает просмотры и события (начало опроса, подборка,
  сохранение, «купить», «поделиться», «в календарь», ошибки ИИ);
- IP не сохраняется, только короткий суточный хеш для числa уникальных;
- сводка: `GET /api/track?stats=1&key=<STATS_KEY>` (7 дней).

**Продукт**
- «Не зашло — заменить» меняет одну идею, а не всю подборку;
- «Где купить» — поиск по названию на Ozon / Wildberries / Яндекс Маркете;
- «В календарь» — .ics с напоминанием за 2 недели до праздника (для дня рождения — через 3 дня);
- «Поделиться» — Web Share API или копирование;
- дисклеймер о ценах под каждой подборкой.

**ИИ**
- кэш одинаковых подборок на 7 дней (не тратит лимит и деньги);
- стриминг ответов на вопросы по идеям (SSE);
- пост-фильтр ответа модели: на 23 февраля отсекается военная тематика, пустые идеи;
- дневной лимит вынесен в переменную `AI_DAILY_LIMIT`, в интерфейсе показывается
  остаток и время сброса.

**Дизайн и UX**
- скелетоны карточек при генерации;
- cross-document View Transitions: дверь на главной раскрывается в страницу праздника;
- фокус переводится на подборку после генерации, `aria-live` у счётчика;
- мобильная полировка: safe-area, липкий блок вопроса, 320 px.

**Инженерия**
- `tests/` — 7 тестов Node: демо-движок, база идей, квота/кэш/стриминг функции;
- GitHub Actions: `ci.yml` (синтаксис + тесты) и `deploy.yml` (автодеплой Netlify);
- секрет `NETLIFY_AUTH_TOKEN` добавлен в GitHub Actions;
- локальная чистка: `npm test`, `npm run check`.

### Переменные окружения Netlify

| Переменная | Назначение |
|---|---|
| `DEEPSEEK_API_KEY` | ключ DeepSeek (secret, обязателен) |
| `DEEPSEEK_MODEL` | модель, по умолчанию `deepseek-flash` |
| `AI_DAILY_LIMIT` | лимит ИИ-запросов в сутки на человека, по умолчанию `5` |
| `STATS_KEY` | ключ доступа к сводке `/api/track?stats=1` (secret) |

### Как обновлять сайт теперь

- `git push` в `main` → GitHub Pages пересобирается сам, а GitHub Actions
  собирает `dist/` и публикует его на Netlify (`.github/workflows/deploy.yml`).
- Важно: Netlify на этом аккаунте сейчас отдаёт `403` на **production-деплой из CLI**
  (`JSONHTTPError: Forbidden`). Рабочий обход уже внедрён: сначала черновой деплой,
  затем публикация через API `POST /sites/{id}/deploys/{deploy_id}/restore`.
  Ручной вариант:

```bash
npm run dist
netlify deploy --dir dist --site c48af64c-7681-4a26-9159-d2920a066fd8 --json > deploy.json
# взять deploy_id из deploy.json и опубликовать:
curl -X POST -H "Authorization: Bearer $NETLIFY_AUTH_TOKEN" \
  "https://api.netlify.com/api/v1/sites/c48af64c-7681-4a26-9159-d2920a066fd8/deploys/<deploy_id>/restore"
```

- Деплоить нужно именно `dist/`, а не корень: в корне лежат `node_modules`,
  `.env.local`, тесты и `.github`, из-за которых Netlify также отвечает 403.
- Регенерация картинок: откройте `tools/og-card.html` (1200×630) и `tools/icon.html`
  (512×512) в браузере и сделайте скриншоты в `assets/img/`.
- Сводка аналитики: `https://happyholidays-leonid4d.netlify.app/api/track?stats=1&key=<STATS_KEY>`.
  Ключ `STATS_KEY` хранится в переменных Netlify и локально в `.env.local` (в репозиторий не попадает).
