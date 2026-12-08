# HappyHolidays — карта архитектуры

> Для новых сессий: сначала этот файл, потом `README.md`. По продуктовым
> решениям — `PRODUCT.md`, по визуальному языку — `DESIGN.md`.
> Написано по состоянию на 2026-12-08 (коммит `98b7699`), ветка `main`. Если
> карта расходится с кодом — верь коду, а карту поправь отдельным коммитом.

## 0. В двух словах

Статический мультистраничный сайт «мастерская идей подарков»: хаб с шестью
дверями-праздниками, у каждого праздника своя страница, свой визуальный мир
и один общий чат-движок. Чат задаёт пять вопросов о человеке, затем отдаёт
шесть идей (локальная база или ИИ через Netlify-функцию), у идей есть цена,
причина, сохранение, «где купить», календарь, шеринг, замена одной идеи и
уточняющие вопросы.

Сборки нет: браузер грузит обычные `<script>` и CSS. Node нужен только для
тестов и подготовки `dist/` к деплою. Сайт должен работать и с `file://`,
и с обоих хостингов.

```mermaid
flowchart LR
  U[Браузер] --> P[HTML-страницы]
  P --> D[data.js: i18n, справочники, праздники]
  P --> C[chat.js: пять шагов]
  C -->|демо| E[engine.js: подбор по базе]
  C -->|ИИ| A[deepseek.js: клиент]
  A -->|POST /api/chat| F[Netlify function chat.js]
  F -->|ключ из env| DS[(DeepSeek API)]
  F --> BL[(Netlify Blobs: квоты, кэш)]
  F -->|5xx / таймаут| TG[Telegram-алерты]
  A -->|события| T[track.js]
  T --> BL2[(Blobs: статистика)]
  P -->|сохранение| LS[(localStorage hh.*)]
```

## 1. Где живёт

| Что | Значение |
|---|---|
| Репозиторий | `https://github.com/Leonid4D/HappyHolidays` (ветка `main`) |
| Локальная папка | `C:\Users\leonid\Desktop\Проекты\HappyHolidays` |
| Netlify (основной) | `https://happyholidays-leonid4d.netlify.app` |
| GitHub Pages (зеркало) | `https://leonid4d.github.io/HappyHolidays/` |
| Netlify site id | `c48af64c-7681-4a26-9159-d2920a066fd8` (team `leonid4d`) |
| ИИ-прокси и аналитика | `/api/chat`, `/api/track` на Netlify (см. `assets/js/config.js`) |

Netlify-аккаунт бесплатный: production-деплой из CLI отдаёт `403`
(`JSONHTTPError: Forbidden`), поэтому публикация идёт в два шага
(черновой деплой + `restore`) — уже автоматизировано в Actions.

## 2. Тридцать секунд до работы

```powershell
cd C:\Users\leonid\Desktop\Проекты\HappyHolidays
npm test          # 9 тестов: движок, база идей, Netlify-функция
npm run check     # node --check по всем браузерным и серверным JS
npm run dist      # собрать dist/ (93 файла) для проверки деплоя
```

Локально можно просто открыть `index.html` двойным кликом: `file://` работает,
аналитика при этом отключается, прямой режим с личным ключом ИИ доступен
в настройках. Деплой — `git push` в `main`: CI прогонит проверки, второй
workflow соберёт `dist/` и опубликует его в Netlify.

## 3. Карта файлов

```text
index.html                 хаб: 6 дверей, обратный отсчёт, «как это работает»
novy-god.html              страницы праздников (одна = один мир)
den-rozhdeniya.html
23-fevralya.html
halloween.html
8-marta.html
den-materi.html
privacy.html               политика приватности (RU/EN)
404.html
favicon.svg, site.webmanifest, robots.txt, sitemap.xml
_headers                   CSP + кэш-заголовки (Netlify static headers)
netlify.toml               functions/, redirect /api/chat, кэш assets/html
.nojekyll                  чтобы GitHub Pages не включал Jekyll

assets/
  css/fonts.css            @font-face для 53 локальных woff2
  css/base.css             токены, топбар, чат, виджеты, карточки идей, адаптив
  css/hub.css              хаб: сцена, двери, палитры всех шести миров
  css/newyear.css          миры праздников: переменные + частные детали
  css/birthday.css
  css/feb23.css
  css/halloween.css
  css/march8.css
  css/mothersday.css
  js/config.js             HH_CONFIG: aiProxyUrl, trackUrl (ключей нет)
  js/data.js               i18n-словарь HH.T, справочники, HH.HOLIDAYS, утилиты
  js/ideas-data.js         база идей №1: 156 идей (классические 3 праздника)
  js/ideas-extra.js        база идей №2: 135 идей (Хэллоуин, 8 марта, День матери)
  js/engine.js             HH.demo: детерминированный подбор идей офлайн
  js/deepseek.js           HH.ai: прокси/прямой ключ/демо, квоты, промпты, SSE
  js/chat.js               HH.chat: 5 шагов, уточнение, подборка, follow-up
  js/app.js                boot, i18n, настройки, сохранённые, хаб (6 дверей)
  js/fx.js                 снег/конфетти/свечи/искры (только тема праздника)
  js/analytics.js          HH.track: view и события без cookies
  img/og.png               OG-карточка 1200×630
  img/icon-192.png, icon-512.png, apple-touch-icon.png
  fonts/                   локальные woff2 (без внешних CDN)

netlify/functions/chat.js  serverless ИИ-прокси: ключ, квоты, кэш, стриминг
netlify/functions/track.js serverless статистика: события и сводка по ключу

scripts/build-dist.mjs     собирает dist/: все *.html + служебные + assets
tests/engine.test.mjs      подбор, база идей, все шесть праздников
tests/chat.test.mjs        функция: здоровье, лимит, кэш, стриминг, бонусы
tools/og-card.html         исходник OG-картинки (рендер вручную → assets/img)
tools/icon.html            исходник иконок
.github/workflows/ci.yml   npm run check + npm test на push/PR
.github/workflows/deploy.yml  dist → draft deploy → restore в production
README.md, PRODUCT.md, DESIGN.md, ARCHITECTURE.md
.env.local                 только локально, gitignore: STATS_KEY
```

## 4. Как страница запускается

Порядок скриптов важен, модулей нет — всё через глобальный `window.HH`.

```text
index.html (хаб):
  config → data → deepseek → fx → app → analytics
  app.boot(): setLang → applyIcons → applyI18n → настройки → HH.saved.render
              → HH.ai.probe(false) (здоровье прокси) → initHub()

страница праздника:
  config → data → ideas-data → ideas-extra → engine → deepseek → fx → chat → app → analytics
  app.boot(): ... → HH.chat.init(holidayId) → HH.fx.init(holidayId)
```

`assets/js/app.js` сам решает, хаб это или праздник: по атрибуту
`<body data-holiday="…">`. Тема — класс `theme theme-<id>` на `<body>`,
все цвета и шрифты приходят из CSS-переменных соответствующего файла темы.
`assets/js/analytics.js` подключается последним: он сразу отправляет событие `view`.

## 5. Данные

### 5.1 Праздники — `HH.HOLIDAYS` (`assets/js/data.js`, строка ~375)

Каждый праздник:

```js
{
  id: 'halloween',            // ключ в HH.HOLIDAYS, он же data-holiday
  theme: 'halloween',         // класс body + door--<theme> на хабе
  file: 'halloween.html',     // куда ведёт дверь
  name / nameGen: L(ru, en),  // имя и родительный падеж для отсчёта
  date: { month: 10, day: 31 },   // либо null + rule
  rule: 'last-sunday-november',   // плавающая дата (День матери)
  plateDate, doorNote,        // табличка и подпись на двери хаба
  heroLine, intro,            // герой и приветствие чата
  who: [{ id, label }, …]     // варианты первого вопроса
}
```

`HH.HOLIDAY_ORDER` задаёт исходный порядок. Хаб сортирует двери сам:
по ближайшей дате (`assets/js/app.js: holidayPlan` → `renderDoors`), у дня рождения
даты нет — он всегда последний. День матери считается как последнее
воскресенье ноября (`assets/js/app.js: lastSundayOfNovember`).

### 5.2 Идеи — `window.HH_IDEAS` (два файла, складываются через `concat`)

```js
{
  t:   { ru, en },                    // название
  h:   ['newyear', 'feb23'],          // для каких праздников
  b:   0,                             // 0 ≤1500 ₽, 1 1500–5000, 2 5000–12000, 3 >12000
  tags: ['outdoors', 'practical'],     // из фиксированного HH.TAGS
  who: ['parent'],                     // необязательно
  kind: 'thing',                       // thing|experience|diy|subscription|together
  d:   { ru, en },                     // почему подходит
  tip: { ru, en }                      // как персонализировать
}
```

Сейчас: 156 + 135 = **291 идея**, у каждого праздника ≥ 45. Новые идеи
дописываются в `assets/js/ideas-extra.js` (append), формат тот же.
Тест `tests/engine.test.mjs` проверяет валидность полей и наличие идей у каждого
праздника из `HOLIDAY_ORDER`.

### 5.3 Справочники и константы (`assets/js/data.js`)

| Что | Где | Значения |
|---|---|---|
| Шаги чата | `assets/js/chat.js: QUESTIONS`, `HH.TOTAL_STEPS = 5` | кому → возраст → увлечения (до 3 + свой) → бюджет → вайб (до 2) |
| Возраст | `HH.AGES` (~332) | `0-12`, `13-17`, `18-25`, `26-35`, `36-50`, `51+` |
| Бюджет | `HH.BUDGETS` (~342) | 0…3, подписи с ценами |
| Вайб | `HH.VIBES` (~355) | `surprise`, `useful`, `handmade`, `together` + подходящие `kind` |
| Теги | `HH.TAGS` (~298) | 28 тегов (`tech`, `cooking`, `plants`, `travel`, …) |
| Типы | `HH.KINDS` (~363) | вещь / впечатление / своими руками / подписка / время вместе |

### 5.4 Локализация

- `L(ru, en)` — статическая пара строк; `HH.tr(obj)` выбирает язык.
- `HH.T` — словарь интерфейса; `HH.t('key', {параметры})` подставляет значения.
- Язык хранится в `localStorage['hh.lang']`, переключается RU/EN в топбаре;
  `switchLang` перерисовывает хаб (`HH.hub.render`) и чат (`HH.chat.relocalize`).
- Разметка: `data-i18n="key"` для текста, `data-i18n-ph` для placeholder,
  `data-i18n-aria` для aria-label; `<body data-title-key / data-desc-key>`
  задаёт `<title>` и meta description (см. `assets/js/app.js: applyTitles`).
- Русский/английский должны совпадать по смыслу и длине: вёрстка проверена
  на 320 px.

### 5.5 Что лежит в браузере (`localStorage`)

| Ключ | Кто пишет | Зачем |
|---|---|---|
| `hh.lang` | `assets/js/data.js` | язык |
| `hh.ai` | `assets/js/deepseek.js` | режим `auto/demo`, личный ключ (если «запомнить»), модель |
| `hh.ai.quota` | `assets/js/deepseek.js` | локальная квота для прямого режима с ключом |
| `hh.cid` | `assets/js/deepseek.js` | анонимный id браузера для лимита и приглашений |
| `hh.saved` | `assets/js/app.js` | сохранённые идеи (доступны на всех страницах) |
| `hh.feedback` | `assets/js/chat.js` | лайки/дизлайки: теги и типы идей для следующих подборок |

Сервер эти данные не получает; в запрос к функции уходит только `client`
(хеш-совместимый анонимный id) и необязательный `ref` из `?ref=`.

## 6. Поток чата и подбор

```text
5 шагов вопросов
      │
      ├─ режим demo ──────────────────────────────┐
      │                                           │
      ├─ режим ИИ и остаток ≥ 2 ─ уточняющий вопрос модели (1 запрос)
      │        │ ответ/пропуск                    │
      │        └───────────────┐                   │
      │                        ▼                   ▼
      └──────────────────► генерация: HH.ai.ideas() → 6 идей (или demo)
                               │ ошибка/нет лимита → demo-подборка
                               ▼
                      карточки: сохранить, лайк, купить, календарь,
                      поделиться, «не зашло — заменить»
                               ↓
                      follow-up: чипы + свой вопрос; ответ стримится,
                      если доступен ИИ, иначе локальный ответ
```

- **Демо-движок** (`assets/js/engine.js: draw`) — скоринг: увлечения, бюджет, вайб,
  возраст, штраф за неподходящее «кому», поощрение лайкнутых тегов/типов,
  штраф за дизлайкнутые, затем разнообразие (повтор тега/типа) и seed,
  чтобы набор был стабильным в рамках одного показа.
- **ИИ** (`assets/js/deepseek.js: ideas`) — возвращает JSON с `intro` и `ideas`;
  `normalizeIdeas` чистит поля, `passesFilter` режет запрещённые темы
  (военная тематика на 23 февраля), затем карточки рендерятся тем же кодом.
- **Замена одной идеи** (`assets/js/chat.js: replaceIdea`) — отдельный запрос
  `HH.ai.oneIdea`, исключая уже показанные названия; в демо — `drawOne`.
- **«Не зашло»** пишет теги в `hh.feedback.dislikeTags`, «Нравится» —
  в `likeTags/likeKinds`; те же сигналы уходят в промпт ИИ.
- **Saved/календарь/шеринг** — только браузер: `hh.saved`, `.ics` через
  Blob, Web Share или копирование; ссылка шеринга содержит `?ref=<cid>`.

Состояние чата живёт в замыкании `assets/js/chat.js` (`state`): `step`, `phase`
(`steps|clarify|thinking|results`), `answers`, `feedback`, `ideas`, `busy`.

## 7. ИИ: три режима и два транспорта

| Режим | Условие | Транспорт | Лимит |
|---|---|---|---|
| `auto` (по умолчанию) | прокси доступен | `POST /api/chat` на Netlify | 5/сутки на браузер + бонусы |
| `auto` + личный ключ | пользователь ввёл ключ | напрямую `api.deepseek.com` | локальный счётчик `hh.ai.quota` |
| `demo` | выбран в настройках или ИИ недоступен | локальная база идей | без лимита |

Прокси-запрос (`assets/js/deepseek.js: modelRequest`): тело `messages`, `temperature`,
`max_tokens`, `response_format`, `stream`, плюс `client` и `ref`.
Функция отвечает JSON или SSE; браузер читает `X-HH-Remaining/Limit/Reset`
и обновляет счётчик. Ошибки классифицируются (`parse`, `network`,
`timeout`, `quota`, `limit`) — чат показывает понятное сообщение и/или
переходит в демо.

Промпты лежат в `assets/js/deepseek.js: promptFor` (RU/EN), уточняющий вопрос —
`clarify`, один вопрос по готовой подборке — `followup/followupStream`.
Ключ модели: `DEEPSEEK_MODEL`, по умолчанию `deepseek-flash`.

## 8. Серверные функции

### `netlify/functions/chat.js`

- `POST /api/chat` — единственный вход к ИИ. Ключ только здесь
  (`DEEPSEEK_API_KEY`), клиент его не видит.
- `GET /api/chat?health=1&cid=…&ref=…` — здоровье, лимит и остаток.
- `GET /api/chat?alert=test&key=<STATS_KEY>` — тест Telegram-алерта.

Что важно знать:

- принимает только сценарии HappyHolidays (system-промпт обязан содержать
  `HappyHolidays`), тело ≤ 48 КБ, ≤ 12 сообщений, ≤ 9000 символов;
- лимит: 5/сутки (env `AI_DAILY_LIMIT`), ключ — анонимный id браузера + хеш
  IP; UTC-сутки, сброс в 03:00 МСК; неудачный вызов возвращает запрос;
  отдельный rate limit 20/мин на IP;
- приглашение `?ref=` даёт +1 запрос приглашённому и пригласившему (макс +2);
- кэш одинаковых JSON-подборок — 7 дней (Netlify Blobs), попадание в кэш
  не тратит лимит; стриминговые запросы не кэшируются;
- алерты в Telegram при 5xx/таймауте, анти-спам 1 сообщение / 10 минут;
- CORS `*` — поэтому GitHub Pages может звать функцию с другого домена;
- при недоступности Blobs работает in-memory fallback (квоты сбрасываются
  при холодном старте — это осознанный компромисс для тестов).

### `netlify/functions/track.js`

- `POST /api/track` `{event, page, lang, …}` — счётчики без cookies.
- `GET /api/track?stats=1&key=<STATS_KEY>` — сводка за 7 дней.
- Хранит `stats:<день>:view|event:<имя>|uv:<хеш>`; по IP только короткий
  хеш на сутки. Rate limit 120/мин.

## 9. Деплой и инфраструктура

```text
git push main
   ├─ CI        (check + test) ──────────────► зелёный/красный статус
   └─ Deploy    node scripts/build-dist.mjs
                netlify deploy --dir dist --json  ← черновой
                POST …/deploys/{id}/restore       ← публикация в production
GitHub Pages  отдельно: репозиторий как есть, .nojekyll, без сборки
```

```mermaid
flowchart LR
  G[git push main] --> CI[CI: check + test]
  G --> DP[Deploy: build-dist]
  DP --> DRAFT[черновой деплой]
  DRAFT -->|POST restore| PROD[production Netlify]
  G --> GP[GitHub Pages: как есть]
```

- `scripts/build-dist.mjs` кладёт в `dist/` **все `*.html` из корня**
  (раньше список был фиксированным, и новые праздники не попадали в деплой —
  см. раздел «Грабли»), служебные файлы и `assets/`.
- Кэш: `assets/*` — `max-age=600, must-revalidate` (имена без хешей!),
  `*.html` — `max-age=0, must-revalidate`. Менять только осознанно.
- `_headers`: CSP (`script-src 'self'`, без inline), `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- `netlify.toml`: redirect `/api/chat` → функция, кэш-заголовки, functions.
- OG/иконки: исходники в `tools/og-card.html` и `tools/icon.html`,
  результат — `assets/img/*`; после правок перегенерировать вручную.
- `sitemap.xml` содержит 8 URL (хаб, 6 праздников, privacy).
- Аналитика: `assets/js/analytics.js` → `/api/track`; сводка — по `STATS_KEY`
  из `.env.local` / Netlify env.

## 10. Тесты и проверки

```powershell
npm run check   # синтаксис всех JS (быстро, ловит опечатки)
npm test        # 9 тестов, node --test
npm run dist    # проверить, что сборка не падает и страницы на месте
```

`tests/engine.test.mjs` грузит браузерные скрипты в VM-песочницу
(`window`, `localStorage`-заглушки) и проверяет: размер/валидность базы,
шесть идей в рамках праздника и бюджета, учёт увлечений, возрастные
ограничения, замену, стабильность seed, наличие идей у всех шести
праздников. `tests/chat.test.mjs` импортирует функцию как ESM, подменяет
`fetch` к DeepSeek и проверяет здоровье, prompt-guard, кэш, лимит, возврат
при ошибке, раздельные квоты браузеров и бонус за приглашение.

Перед «готово» в задачах с UI — открыть страницу в браузере и посмотреть
глазами (демо-подборка работает без ключа: настройки → «Локальная база»).

## 11. Как добавить новый праздник (частый сценарий)

1. **Конфиг:** в `assets/js/data.js` добавить объект в `HH.HOLIDAYS`
   (см. 5.1) и id в `HH.HOLIDAY_ORDER`. Плавающая дата — `date: null`
   и `rule`; новое правило добавляется в `assets/js/app.js: nextOccurrence`.
2. **Тексты:** в `HH.T` добавить `…Name`, `title…`, `desc…`, `heroLine…`,
   `…Date` для RU и EN (плюс `who`-подписи в самом празднике).
3. **Страница:** скопировать любую страницу праздника, заменить
   `data-holiday`, `data-title-key`, `data-desc-key`, класс темы,
   `<link>` на новый CSS, сцену/асид и `<title>`/canonical/OG.
   Скрипты оставить тем же порядком (см. раздел 4) — `assets/js/ideas-extra.js`
   подключается после `assets/js/ideas-data.js`.
4. **Тема:** новый файл `assets/css/<id>.css`: переменные (`--bg`, `--ink`,
   `--accent`, `--card-bg`, `--font-display`…) и частные детали. Палитра
   двери — в `assets/css/hub.css` (`door--<theme>`), `view-transition-name` должен
   совпасть с героем страницы (`hh-…`). При необходимости — новый шрифт
   в `assets/fonts` + `assets/css/fonts.css` (локально, без CDN).
5. **Идеи:** 40+ двуязычных объектов в `assets/js/ideas-extra.js`; теги только из
   `HH.TAGS`, `b` 0…3, `kind` из пяти, `h` — новый id.
6. **Инфраструктура:** URL в `sitemap.xml`; canonical/OG в новой странице;
   проверка `npm test` (тест «у каждого праздника есть идеи» упадёт,
   если забыть идеи), `npm run check`, `npm run dist`.
7. **Публикация:** `git push`; дождаться зелёных CI/Deploy; открыть
   страницу и хаб на Netlify и GitHub Pages (хаб сам подхватит дверь).

Новые двери появляются на хабе автоматически; руками `index.html`
править не нужно.

## 12. Как добавить идею / фичу ИИ / сменить модель

- **Идея:** одна строка-объект в `assets/js/ideas-extra.js` (или `assets/js/ideas-data.js`,
  если это старые праздники); продублировать `d` и `tip` на двух языках.
- **Новая фича ИИ:** интерфейс в `assets/js/deepseek.js` (новый метод в `api`),
  состояние/UI в `assets/js/chat.js`, тексты в `HH.T`, при серверных ограничениях —
  в `assets/js/chat.js` функции. Лимиты и кэш не забывать.
- **Модель:** `DEEPSEEK_MODEL` в Netlify env (по умолчанию
  `deepseek-flash`); при смене проверить `health` и один живой запрос.

## 13. Грабли, на которые уже наступали

| Симптом | Причина | Что делать |
|---|---|---|
| Новая страница отдаёт 404 | `dist` собирался по фиксированному списку | проверить `scripts/build-dist.mjs` (сейчас копирует все `*.html`), передеплоить |
| `403 JSONHTTPError: Forbidden` на production-деплое | ограничение Netlify-аккаунта | черновой деплой + `restore` (уже в Actions), не чинить «в лоб» |
| Новый сайт отдаёт 401 | у сайта включён `sso_login` | `PATCH /api/v1/sites/{id}` `{sso_login:false}` |
| Правки не видны у посетителей | ассеты кэшировались как `immutable` | `max-age=600, must-revalidate`; имена файлов без хешей |
| Дверь на хабе «погасла» | класс двери строится из `theme`, палитра по старому имени | палитра в `assets/css/hub.css` строго `door--<theme>` |
| CSP-ошибка про `kaspersky-labs.com` | инжект антивируса в браузере | это не наш код, CSP намеренно режет inline/чужие скрипты |
| `api.telegram.org` не открывается локально | сеть РФ/провайдер | проверять алерты через функцию на Netlify, не из браузера |
| 429 с `X-HH-Code: DAILY_LIMIT` | дневной лимит | показать сброс (`X-HH-Reset`), демо-режим без лимита |
| 429 без кода | rate limit 20/мин | подождать минуту |
| Blobs-лимиты «сбрасываются» | холодный старт без Blobs | локальная разработка/тесты, не продакшен |
| Аналитика молчит на `file://` | `assets/js/analytics.js` не шлёт вне http(s) | это норма; проверять на Netlify |
| LF/CRLF warning при коммите | Windows + git autocrlf | безвредно, не «чинить» массово |

## 14. Секреты и доступы

- `.env.local` — **только локально**, в git не попадает (есть в `.gitignore`):
  `STATS_KEY` для сводки аналитики и теста алерта.
- Netlify env (production): `DEEPSEEK_API_KEY` (secret),
  `AI_DAILY_LIMIT=5`, `STATS_KEY` (secret), `TELEGRAM_BOT_TOKEN` (secret),
  `TELEGRAM_CHAT_ID`; опционально `DEEPSEEK_MODEL`.
- GitHub Actions secret: `NETLIFY_AUTH_TOKEN`.
- В репозитории ключей нет и быть не должно; проверка —
  поиск `sk-…`/токенов по коду перед коммитом.
- Ротация: DeepSeek — новый ключ в env + redeploy; Telegram — `/revoke`
  у @BotFather + новый env; `STATS_KEY` — заменить в двух местах
  (Netlify env и локальный `.env.local`).

## 15. Где остановились и что дальше

Готово: 6 праздников, 291 идея, RU/EN, ИИ через прокси без ключей в браузере,
лимиты с бонусом за приглашение, кэш, стриминг follow-up, сохранение,
календарь, шеринг, privacy-аналитика, Telegram-алерты, CI и автодеплой.

Техдолг и риски: лимит на браузер обходится очисткой localStorage (осознанно);
нет аккаунтов и серверной истории — сохранённые идеи только в браузере;
аналитика минимальная (без воронки по кнопкам «где купить»); Netlify на
бесплатном плане с обходом 403; внешнего мониторинга доступности нет.
Кандидаты: 14 февраля, выпускной, новоселье, история подарков, SEO-страницы.

## 16. Чек-лист новой сессии

1. Прочитать `ARCHITECTURE.md` (этот файл), затем `README.md`; по задаче —
   `PRODUCT.md` / `DESIGN.md`.
2. `git status` и `git log --oneline -5` — понять, не оставлено ли незакоммиченное.
3. `npm test` и `npm run check` — убедиться, что база здорова.
4. Для UI — открыть `index.html` и страницу праздника локально, глазами
   проверить хаб/чат на 1440 и 390 px.
5. После правок: `npm run dist`, `git push`, дождаться CI/Deploy, проверить
   живые URL; в отчёте указать проверку и точку отката (коммит).
6. Большая работа — в конце dry-run `temp-safe-clean` и короткий отчёт
   по `%TEMP%`.
