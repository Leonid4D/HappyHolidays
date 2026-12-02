/* HappyHolidays — конфигурация праздников, шагов и двуязычные тексты.
   Всё состояние сайта — в браузере. Порядок ключей в T: { ru, en }. */
window.HH = window.HH || {};

(function (HH) {
  'use strict';

  var L = function (ru, en) { return { ru: ru, en: en }; };

  /* ---------------------------------------------------------------- язык */
  var LANG_KEY = 'hh.lang';

  HH.lang = function () {
    try {
      var stored = localStorage.getItem(LANG_KEY);
      if (stored === 'ru' || stored === 'en') return stored;
    } catch (e) { /* приватный режим */ }
    var nav = (navigator.language || 'ru').slice(0, 2).toLowerCase();
    return nav === 'ru' ? 'ru' : 'en';
  };

  HH.setLang = function (lang) {
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
  };

  HH.tr = function (obj) {
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[HH.lang()] || obj.ru || '';
  };

  HH.t = function (key, params) {
    var entry = HH.T[key];
    if (!entry) return key;
    var text = HH.tr(entry);
    if (params) {
      Object.keys(params).forEach(function (k) {
        text = text.split('{' + k + '}').join(String(params[k]));
      });
    }
    return text;
  };

  /* ------------------------------------------------------------- падежи */
  HH.plural = function (n, forms) {
    var lang = HH.lang();
    if (lang === 'ru') {
      var n10 = n % 10, n100 = n % 100;
      if (n10 === 1 && n100 !== 11) return forms.ru[0];
      if (n10 >= 2 && n10 <= 4 && !(n100 >= 12 && n100 <= 14)) return forms.ru[1];
      return forms.ru[2];
    }
    return n === 1 ? forms.en[0] : forms.en[1];
  };

  /* Склонение: 29 -> "29 дней", 1 -> "1 день" */
  HH.daysText = function (n) { return n + ' ' + HH.daysWord(n); };

  /* Только слово: "день", "дня", "дней" / "day", "days" */
  HH.daysWord = function (n) {
    var one = L('день', 'day');
    var few = L('дня', 'days');
    var many = L('дней', 'days');
    var word;
    if (HH.lang() === 'ru') {
      var n10 = n % 10, n100 = n % 100;
      if (n10 === 1 && n100 !== 11) word = one;
      else if (n10 >= 2 && n10 <= 4 && !(n100 >= 12 && n100 <= 14)) word = few;
      else word = many;
    } else {
      word = n === 1 ? one : few;
    }
    return HH.tr(word);
  };

  /* --------------------------------------------------------------- слова */
  HH.T = {
    brand: L('HappyHolidays', 'HappyHolidays'),
    brandNote: L('мастерская идей подарков', 'the gift-idea workshop'),
    allHolidays: L('Все праздники', 'All holidays'),
    settings: L('Настройки ИИ', 'AI settings'),
    close: L('Закрыть', 'Close'),
    save: L('Сохранить', 'Save'),
    cancel: L('Отмена', 'Cancel'),
    yes: L('Понятно', 'Got it'),
    languageLabel: L('Язык', 'Language'),

    /* хаб */
    hubTitle: L('Что подарить?', 'What should I give?'),
    hubLead: L('Выберите праздник — внутри пять коротких вопросов о человеке и шесть идей с ценой и объяснением. Без регистрации и без «топ-100 подарков».',
      'Pick a holiday — five short questions about the person, then six ideas with a price and a reason. No sign-up, no "100 best gifts" list.'),
    hubHowTitle: L('Как это устроено', 'How it works'),
    hubHow1: L('Открываете дверь праздника — попадаете в его мир, а не в общий каталог.', 'You open a holiday’s door and land in its world, not in a generic catalogue.'),
    hubHow2: L('Чат спрашивает про человека: кому, сколько лет, что любит, какой бюджет.', 'The chat asks about the person: who it’s for, their age, what they love, your budget.'),
    hubHow3: L('Забираете шесть идей. Свои — в «Мои идеи», остальные можно перегенерировать.', 'You take six ideas. Keep the ones you like, reshuffle the rest.'),
    soonTitle: L('Готовятся в мастерской', 'Coming to the workshop'),
    soonList: L('14 февраля · выпускной · новоселье · первый день школы', '14 February · graduation · housewarming · first day of school'),
    footerNote: L('Без регистрации, рекламы и рассылок. Идеи подбираются под человека, а не под витрину.',
      'No sign-up, ads or mailing lists. Ideas are matched to a person, not to a shop window.'),
    footerMode: L('ИИ-режим: локальная база или DeepSeek — переключается в настройках.',
      'AI mode: local library or DeepSeek — switchable in settings.'),
    openDoor: L('Открыть', 'Open'),
    mechLine: L('5 вопросов о человеке → 6 идей с ценой и причиной', '5 questions about a person → 6 ideas with prices and reasons'),
    skipToDoors: L('Перейти к праздникам', 'Skip to the holidays'),
    skipToChat: L('Перейти к диалогу', 'Skip to the chat'),
    nyName: L('Новый год', 'New Year'),
    bdName: L('День рождения', 'Birthday'),
    f23Name: L('23 февраля', '23 February'),
    nyDate: L('31 декабря', '31 December'),
    bdDate: L('в любой день', 'any day'),
    f23Date: L('мастерская', 'the workshop'),
    nearestLabel: L('Ближайший праздник', 'Next holiday'),
    countdownTo: L('{days} до {holiday}', '{days} to {holiday}'),
    daysTo: L('{word} до {holiday}', '{word} to {holiday}'),
    countdownToday: L('Сегодня — {holiday}', 'Today is {holiday}'),
    anyDay: L('в любой день', 'any day'),
    doorNoteNY: L('семья, друзья, коллеги', 'family, friends, colleagues'),
    doorNoteBD: L('подарок одному человеку', 'a gift for one person'),
    doorNote23: L('техника, инструмент, походы', 'gear, tools, the outdoors'),

    /* настройки: транспорт и лимит */
    modeAuto: L('ИИ, как получится', 'AI, best available'),
    modeAutoDesc: L('Сначала серверный ИИ, затем ваш ключ. Если нет ни того, ни другого — локальная база идей.',
      'Server AI first, then your own key. Neither available — local idea library.'),
    keyOptional: L('Личный ключ — необязательно. Нужен, только если сайт открыт без ИИ-сервера.',
      'Personal key — optional. Only needed when the site runs without the AI server.'),
    serverLabel: L('ИИ-сервер', 'AI server'),
    serverOn: L('подключён — ИИ работает без ключа у всех', 'connected — AI works for everyone, no key needed'),
    serverOff: L('не найден — работает локальная база или личный ключ', 'not found — local library or your own key is used'),
    quotaSettings: L('Лимит: 5 запросов к ИИ в сутки на человека. Подборка и вопрос по идеям считаются одинаково. Демо-режим без ограничений.',
      'Limit: 5 AI requests per person per day. An idea set and a follow-up both count as one. Demo mode is unlimited.'),
    quotaShort: L('ИИ: {n} из {m} запросов на сегодня', 'AI: {n} of {m} requests left today'),
    quotaNone: L('ИИ-лимит на сегодня исчерпан', 'Daily AI limit used up'),
    quotaReset: L('сброс в {time}', 'resets at {time}'),
    quotaExhausted: L('Лимит запросов к ИИ на сегодня исчерпан. Собираю идеи из локальной базы — они бесплатны и без ограничений. Лимит обновится после полуночи UTC.',
      'The daily AI limit is used up. I’m pulling ideas from the local library — free and unlimited. The limit resets after midnight UTC.'),
    ideasLangNote: L('Эти идеи ИИ написал на языке, на котором их запросили. Переключите язык до подборки, чтобы получить текст на другом.',
      'These AI ideas stay in the language they were requested in. Switch the language before generating for another one.'),

    /* шаги */
    stepOf: L('Шаг {n} из {m}', 'Step {n} of {m}'),
    next: L('Дальше', 'Next'),
    back: L('Назад', 'Back'),
    skip: L('Пропустить', 'Skip'),
    send: L('Отправить', 'Send'),
    whoQ: L('Кому выбираем подарок?', 'Who is the gift for?'),
    namePlaceholder: L('Имя — необязательно', 'Their name (optional)'),
    ageQ: L('Сколько лет?', 'How old is the person?'),
    interestsQ: L('Что человек любит?', 'What do they love?'),
    interestsHint: L('До четырёх увлечений — или допишите своё', 'Up to four interests — or type your own'),
    interestsCustom: L('Например, горные лыжи и джаз', 'e.g. downhill skiing and jazz'),
    budgetQ: L('На какую сумму ориентируемся?', 'What’s the budget?'),
    vibeQ: L('Что важно в подарке?', 'What matters in the gift?'),
    vibeHint: L('Можно выбрать два варианта', 'Pick up to two'),
    notesPlaceholder: L('Что у человека уже есть? Что дарить нельзя?', 'Anything they already own? Anything to avoid?'),
    addOwn: L('Свой вариант', 'Add my own'),

    /* чат */
    thinking: L('Собираю идеи', 'Thinking up ideas'),
    thinking1: L('Сопоставляю увлечения и бюджет', 'Matching interests and budget'),
    thinking2: L('Отсеиваю то, что дарят всем подряд', 'Cutting what everyone gives anyway'),
    thinking3: L('Докручиваю поводы «почему зайдёт»', 'Sharpening the reasons why it fits'),
    thinkingApi: L('Спрашиваю DeepSeek', 'Asking DeepSeek'),
    resultsSummary: L('Вот шесть идей: {who} · {ages} · бюджет {budget}. Если идея не зашла — не берите, обновите подборку.',
      'Here are six ideas: {who} · {ages} · budget {budget}. If one falls flat, skip it and reshuffle.'),
    resultsSummaryNamed: L('Вот шесть идей ({name}). {who} · {ages} · бюджет {budget}. Если идея не зашла — не берите, обновите подборку.',
      'Here are six ideas for {name}: {who} · {ages} · budget {budget}. If one falls flat, skip it and reshuffle.'),
    resultsEmpty: L('Под такие условия ничего не нашлось. Ослабьте бюджет или уберите пару увлечений — соберу заново.',
      'Nothing fits those filters. Loosen the budget or drop a couple of interests and I’ll try again.'),
    whyLabel: L('Почему зайдёт', 'Why it works'),
    tipLabel: L('Как докрутить', 'Make it personal'),
    priceLabel: L('Цена', 'Price'),
    saveIdea: L('В мои идеи', 'Save idea'),
    savedIdea: L('Сохранено', 'Saved'),
    regenerate: L('Другие идеи', 'Different ideas'),
    startOver: L('Начать заново', 'Start over'),
    copyAll: L('Скопировать список', 'Copy the list'),
    copied: L('Список скопирован', 'List copied'),
    savedToast: L('Идея в «Моих идеях»', 'Saved to My ideas'),
    removedToast: L('Убрали из «Моих идей»', 'Removed from My ideas'),
    followupTitle: L('Спросите про эти идеи', 'Ask about these ideas'),
    followupPlaceholder: L('Например: а что из этого можно успеть за неделю?', 'e.g. which of these can I get in a week?'),
    followupChip1: L('Что дешевле?', 'What’s cheaper?'),
    followupChip2: L('Где это купить?', 'Where do I buy it?'),
    followupChip3: L('А если не зайдёт?', 'And if it flops?'),
    followupChip4: L('Ещё вариант', 'One more idea'),
    followupDemoNote: L('Подробные ответы на свободные вопросы даёт режим DeepSeek. В демо-режиме отвечаю по правилам.',
      'Free-form answers come from DeepSeek mode. In demo mode I answer by simple rules.'),
    demoBadge: L('демо', 'demo'),
    apiBadge: L('DeepSeek', 'DeepSeek'),

    /* сохранённое */
    savedTitle: L('Мои идеи', 'My ideas'),
    savedRemove: L('Убрать', 'Remove'),
    savedAria: L('Сохранённые идеи', 'Saved ideas'),
    chatAria: L('Диалог с помощником по подаркам', 'Gift assistant chat'),
    progressAria: L('Прогресс вопросов', 'Question progress'),
    today: L('сегодня', 'today'),
    titleHub: L('HappyHolidays — что подарить на праздник', 'HappyHolidays — what to give for the holiday'),
    titleNewYear: L('Новый год — идеи подарков · HappyHolidays', 'New Year gift ideas · HappyHolidays'),
    titleBirthday: L('День рождения — идеи подарков · HappyHolidays', 'Birthday gift ideas · HappyHolidays'),
    titleFeb23: L('23 февраля — идеи подарков · HappyHolidays', '23 February gift ideas · HappyHolidays'),
    descHub: L('Мастерская идей подарков: выберите праздник, ответьте на пять вопросов о человеке — получите шесть идей с ценой и причиной.',
      'A workshop of gift ideas: pick a holiday, answer five questions about the person — get six ideas with prices and reasons.'),
    descNewYear: L('Шесть идей подарков на Новый год для близкого человека: с ценой, объяснением и советом, как докрутить.',
      'Six New Year gift ideas for someone close: with prices, reasons and personalisation tips.'),
    descBirthday: L('Шесть идей подарков на день рождения: под конкретного человека, бюджет и увлечения.',
      'Six birthday gift ideas tailored to one person, their budget and interests.'),
    descFeb23: L('Шесть идей подарков на 23 февраля: техника, инструмент, походы — без галстуков и носков.',
      'Six gift ideas for 23 February: gear, tools, the outdoors — no ties, no socks.'),
    doorsAria: L('Праздники мастерской', 'Workshop holidays'),
    mechShort: L('5 вопросов · 6 идей', '5 questions · 6 ideas'),
    heroLineNY: L('Шесть идей, которые успеют до 31 декабря', 'Six ideas in time for the 31st'),
    heroLineBD: L('Подарок одному человеку, а не всему списку гостей', 'One gift for one person, not the whole guest list'),
    heroLineF23: L('Что подарить для дела, а не для галочки', 'Something they’ll use, not another pair of socks'),
    heroLineHalloween: L('Шесть идей, от которых не хочется убегать', 'Six ideas you won’t want to run from'),
    heroLineM8: L('Подарок, а не обязательный букет', 'A gift, not an obligatory bouquet'),
    heroLineMD: L('Подарок маме, а не «что-нибудь к чаю»', 'A gift for mum, not “something for tea”'),
    halloweenName: L('Хэллоуин', 'Halloween'),
    march8Name: L('8 марта', '8 March'),
    mothersdayName: L('День матери', 'Mother’s Day'),
    hwDate: L('31 октября', '31 October'),
    m8Date: L('8 марта', '8 March'),
    mdDate: L('последнее воскресенье ноября', 'last Sunday of November'),
    titleHalloween: L('Хэллоуин — идеи подарков · HappyHolidays', 'Halloween gift ideas · HappyHolidays'),
    titleMarch8: L('8 марта — идеи подарков · HappyHolidays', '8 March gift ideas · HappyHolidays'),
    titleMothersday: L('День матери — идеи подарков · HappyHolidays', 'Mother’s Day gift ideas · HappyHolidays'),
    descHalloween: L('Шесть идей подарков на Хэллоуин: атмосферные, смешные и уютно-жуткие — с ценой и причиной.',
      'Six Halloween gift ideas: atmospheric, funny and cosily eerie — with prices and reasons.'),
    descM8: L('Шесть идей подарков на 8 марта: не только цветы — под конкретного человека, бюджет и увлечения.',
      'Six gift ideas for 8 March: more than flowers, tailored to the person, budget and interests.'),
    descMD: L('Шесть идей подарков на День матери: забота и внимание вместо открытки и цветов.',
      'Six Mother’s Day gift ideas: care and attention instead of a card and flowers.'),
    stamped: L('В заказ', 'Ordered'),
    cakeCaption: L('свеча за каждый ответ', 'one candle per answer'),
    privacyLink: L('Конфиденциальность', 'Privacy'),
    priceNote: L('Цены — ориентировочные полосы, не оферта. Проверяйте стоимость перед покупкой.',
      'Prices are rough ranges, not an offer. Check the price before buying.'),
    replaceIdea: L('Не зашло — заменить', 'Not for me — replace'),
    replaced: L('Заменили эту идею', 'Idea replaced'),
    noReplacement: L('Больше идей под эти условия не осталось — попробуйте «Другие идеи».',
      'No more ideas for these filters — try “Different ideas”.'),
    buyWhere: L('Где купить', 'Where to buy'),
    addCalendar: L('В календарь', 'Add to calendar'),
    remindIn: L('Напомнить: {when}', 'Remind me: {when}'),
    remindDate: L('за 2 недели до праздника', 'two weeks before the holiday'),
    remindSoon: L('через 3 дня', 'in 3 days'),
    calendarWhat: L('Купить подарок: {title}', 'Buy a gift: {title}'),
    shareIdea: L('Поделиться', 'Share'),
    shareText: L('Идея подарка: {title}. Собрано в HappyHolidays', 'Gift idea: {title}. Made with HappyHolidays'),
    shareCopied: L('Ссылка и идея скопированы', 'Link and idea copied'),
    likeIdea: L('Нравится', 'Like'),
    likedIdea: L('Нравится', 'Liked'),
    clarifyLabel: L('Один уточняющий вопрос от ИИ', 'One quick question from the AI'),
    clarifySkip: L('Пропустить и собрать идеи', 'Skip and generate ideas'),
    clarifyOwn: L('Или свой ответ', 'Or type your own'),
    clarifyFailed: L('Уточнение не получилось — собираю идеи сразу', 'Could not clarify — generating ideas now'),
    savedEmpty: L('Пока пусто. Нажимайте «В мои идеи» на карточке — всё сохранится в этом браузере.',
      'Empty so far. Tap "Save idea" on a card — it stays in this browser.'),
    savedClear: L('Очистить', 'Clear'),
    savedCountOne: L('{n} идея', '{n} idea'),
    savedCountFew: L('{n} идеи', '{n} ideas'),
    savedCountMany: L('{n} идей', '{n} ideas'),

    /* настройки */
    settingsTitle: L('Настройки ИИ', 'AI settings'),
    settingsIntro: L('Демо-режим работает всегда и офлайн: идеи берутся из локальной базы по правилам подбора. ИИ-режим отправляет запрос модели — через серверный прокси сайта (ключ не нужен) или с вашим личным ключом. Лимит — 5 запросов в сутки на человека.',
      'Demo mode always works, offline: ideas come from a local library with matching rules. AI mode sends your brief to the model — through the site’s server proxy (no key needed) or with your own key. Limit: 5 requests per person per day.'),
    modeDemo: L('Демо-режим', 'Demo mode'),
    modeDemoDesc: L('Без ключа и интернета. Идеи из локальной базы.', 'No key, no internet. Ideas from the local library.'),
    modeApi: L('DeepSeek API', 'DeepSeek API'),
    modeApiDesc: L('Ключ хранится только в этом браузере.', 'The key stays in this browser only.'),
    apiKeyLabel: L('API-ключ', 'API key'),
    apiKeyPlaceholder: L('sk-…', 'sk-…'),
    modelLabel: L('Модель', 'Model'),
    checkKey: L('Проверить ключ', 'Check the key'),
    checking: L('Проверяю…', 'Checking…'),
    keyOk: L('Ключ рабочий. Найдено моделей: {n}.', 'Key works. Models found: {n}.'),
    keyFail: L('Ключ не принят: {msg}', 'The key was rejected: {msg}'),
    keyEmpty: L('Введите ключ', 'Enter a key first'),
    saveSettings: L('Сохранить', 'Save'),
    settingsSaved: L('Настройки сохранены', 'Settings saved'),
    privacyNote: L('Ключ не уходит никуда, кроме api.deepseek.com, и не попадает в файлы сайта. Если сайт откроют другие люди — очистите поле.',
      'The key goes nowhere but api.deepseek.com and never into the site files. If others open this copy, clear the field.'),
    rememberKey: L('Помнить ключ в этом браузере', 'Remember the key in this browser'),

    /* ошибки */
    errNoKey: L('Ключ DeepSeek не задан — показываю локальные идеи.', 'No DeepSeek key set — showing local ideas.'),
    errApi: L('DeepSeek не ответил ({msg}). Показываю локальные идеи.', 'DeepSeek didn’t answer ({msg}). Showing local ideas.'),
    errParse: L('Ответ модели не разобрался как список идей. Показываю локальные.', 'The model’s reply wasn’t a clean idea list. Showing local ideas.'),
    errNetwork: L('Нет связи с api.deepseek.com. Проверьте интернет и ключ.', 'Can’t reach api.deepseek.com. Check the connection and the key.'),
    retry: L('Повторить', 'Retry')
  };

  /* ------------------------------------------------------------- увлечения */
  HH.TAGS = {
    tech:        L('техника и гаджеты', 'tech & gadgets'),
    games:       L('видеоигры', 'video games'),
    music:       L('музыка', 'music'),
    books:       L('книги и чтение', 'books & reading'),
    art:         L('рисование и творчество', 'drawing & making art'),
    cooking:     L('готовка и кулинария', 'cooking & baking'),
    sport:       L('спорт и фитнес', 'sport & fitness'),
    outdoors:    L('походы и природа', 'hiking & the outdoors'),
    fishing:     L('рыбалка', 'fishing'),
    cars:        L('авто и мото', 'cars & motorbikes'),
    diy:         L('мастерская и инструмент', 'workshop & tools'),
    home:        L('дом и уют', 'home & cosiness'),
    beauty:      L('красота и уход', 'beauty & self-care'),
    fashion:     L('одежда и стиль', 'clothes & style'),
    coffee:      L('кофе и чай', 'coffee & tea'),
    wine:        L('вино и напитки', 'wine & drinks'),
    travel:      L('путешествия', 'travel'),
    photo:       L('фото и видео', 'photo & video'),
    pets:        L('животные', 'pets'),
    plants:      L('растения и сад', 'plants & gardening'),
    boardgames:  L('настольные игры', 'board games'),
    collect:     L('коллекционирование', 'collecting'),
    cinema:      L('кино и сериалы', 'films & series'),
    anime:       L('аниме и гик-культура', 'anime & geek culture'),
    selfcare:    L('отдых и релакс', 'rest & relaxation'),
    gourmet:     L('деликатесы и гурманство', 'foodie treats'),
    eco:         L('экология и осознанность', 'eco & conscious living'),
    practical:   L('полезное для быта', 'practical home stuff')
  };

  HH.TAG_IDS = Object.keys(HH.TAGS);

  /* -------------------------------------------------------------- возраст */
  HH.AGES = [
    { id: '0-12',  label: L('до 12 лет', 'under 12') },
    { id: '13-17', label: L('13–17 лет', '13–17') },
    { id: '18-25', label: L('18–25 лет', '18–25') },
    { id: '26-35', label: L('26–35 лет', '26–35') },
    { id: '36-50', label: L('36–50 лет', '36–50') },
    { id: '51+',   label: L('больше 50', 'over 50') }
  ];

  /* --------------------------------------------------------------- бюджет */
  HH.BUDGETS = [
    { id: 0, label: L('до 1 500 ₽', 'up to ₽1,500') },
    { id: 1, label: L('1 500 – 5 000 ₽', '₽1,500 – 5,000') },
    { id: 2, label: L('5 000 – 12 000 ₽', '₽5,000 – 12,000') },
    { id: 3, label: L('больше 12 000 ₽', 'over ₽12,000') }
  ];

  HH.BUDGET_LABEL = function (b) {
    var found = HH.BUDGETS.filter(function (x) { return x.id === b; })[0];
    return found ? HH.tr(found.label) : '';
  };

  /* ---------------------------------------------------------- что важно */
  HH.VIBES = [
    { id: 'surprise', label: L('Хочется удивить', 'I want to surprise them'), kinds: ['experience', 'together'] },
    { id: 'useful',   label: L('Нужно что-то полезное', 'Something useful'), kinds: ['thing', 'subscription'] },
    { id: 'handmade', label: L('Готов(а) сделать руками', 'I can make it myself'), kinds: ['diy'] },
    { id: 'together', label: L('Подарить время вместе', 'Time spent together'), kinds: ['together', 'experience'] }
  ];

  /* ---------------------------------------------------------------- типы */
  HH.KINDS = {
    thing:        L('вещь', 'a thing'),
    experience:   L('впечатление', 'an experience'),
    diy:          L('своими руками', 'made by hand'),
    subscription: L('подписка', 'a subscription'),
    together:     L('время вместе', 'time together')
  };

  /* -------------------------------------------------------------- шаги */
  HH.TOTAL_STEPS = 5;

  /* ---------------------------------------------------------- праздники */
  HH.HOLIDAYS = {
    newyear: {
      id: 'newyear',
      theme: 'newyear',
      file: 'novy-god.html',
      name: L('Новый год', 'New Year'),
      nameGen: L('Нового года', 'New Year'),
      date: { month: 12, day: 31 },
      plateDate: L('31 декабря', '31 December'),
      doorNote: L('семья, друзья, коллеги', 'family, friends, colleagues'),
      heroLine: L('Шесть идей, которые успеют до 31 декабря', 'Six ideas in time for the 31st'),
      intro: L('Здравствуйте! Гирлянда уже мигает, а подарка нет — сейчас придумаем. Ответьте на пять вопросов о человеке, и я соберу шесть идей с ценой и объяснением, почему они зайдут.',
        'Hello! The fairy lights are up and the gift isn’t. Answer five questions about the person and I’ll bring six ideas with a price and a reason they fit.'),
      who: [
        { id: 'partner',    label: L('Партнёру или партнёрше', 'Partner') },
        { id: 'parent',     label: L('Маме или папе', 'Mum or dad') },
        { id: 'friend',     label: L('Другу или подруге', 'A friend') },
        { id: 'colleague',  label: L('Коллеге', 'A colleague') },
        { id: 'child',      label: L('Ребёнку', 'A child') },
        { id: 'grandparent',label: L('Бабушке или дедушке', 'Grandparent') },
        { id: 'sibling',    label: L('Брату или сестре', 'Sibling') }
      ]
    },

    birthday: {
      id: 'birthday',
      theme: 'birthday',
      file: 'den-rozhdeniya.html',
      name: L('День рождения', 'Birthday'),
      nameGen: L('дня рождения', 'the birthday'),
      date: null,
      plateDate: L('в любой день', 'any day'),
      doorNote: L('подарок одному человеку', 'a gift for one person'),
      heroLine: L('Подарок одному человеку, а не всему списку гостей', 'One gift for one person, not the whole guest list'),
      intro: L('Здравствуйте! День рождения — праздник одного человека, поэтому и подарок должен быть про него, а не про «что было в магазине». Пять вопросов — и шесть идей.',
        'Hello! A birthday belongs to one person, so the gift should be about them, not about what the shop happened to have. Five questions, six ideas.'),
      who: [
        { id: 'partner',     label: L('Партнёру или партнёрше', 'Partner') },
        { id: 'friend',      label: L('Другу или подруге', 'A friend') },
        { id: 'parent',      label: L('Маме или папе', 'Mum or dad') },
        { id: 'child',       label: L('Ребёнку', 'A child') },
        { id: 'grandparent', label: L('Бабушке или дедушке', 'Grandparent') },
        { id: 'sibling',     label: L('Брату или сестре', 'Sibling') },
        { id: 'colleague',   label: L('Коллеге', 'A colleague') }
      ]
    },

    feb23: {
      id: 'feb23',
      theme: 'feb23',
      file: '23-fevralya.html',
      name: L('23 февраля', '23 February'),
      nameGen: L('23 февраля', '23 February'),
      date: { month: 2, day: 23 },
      plateDate: L('мастерская', 'the workshop'),
      doorNote: L('техника, инструмент, походы', 'gear, tools, the outdoors'),
      heroLine: L('Что подарить для дела, а не для галочки', 'Something they’ll use, not another pair of socks'),
      intro: L('Здравствуйте! 23 февраля — повод подарить что-то для дела, а не для галочки. Ответьте на пять вопросов, и я соберу шесть идей, которые не отправятся в шкаф.',
        'Hello! The 23rd of February is a good excuse for a gift they’ll use, not another formality. Five questions, and I’ll bring six ideas that won’t end up in a cupboard.'),
      who: [
        { id: 'partner',    label: L('Мужу или партнёру', 'Husband or partner') },
        { id: 'parent',     label: L('Отцу', 'Dad') },
        { id: 'friend',     label: L('Другу', 'A friend') },
        { id: 'colleague',  label: L('Коллеге', 'A colleague') },
        { id: 'sibling',    label: L('Брату', 'Brother') },
        { id: 'child',      label: L('Сыну', 'Son') }
      ]
    },

    halloween: {
      id: 'halloween',
      theme: 'halloween',
      file: 'halloween.html',
      name: L('Хэллоуин', 'Halloween'),
      nameGen: L('Хэллоуина', 'Halloween'),
      date: { month: 10, day: 31 },
      plateDate: L('31 октября', '31 October'),
      doorNote: L('атмосфера, костюмы, тыквы', 'atmosphere, costumes, pumpkins'),
      heroLine: L('Шесть идей, от которых не хочется убегать', 'Six ideas you won’t want to run from'),
      intro: L('Здравствуйте! Хэллоуин — повод подарить что-то атмосферное: тёмное, смешное или уютно-жуткое. Пять вопросов о человеке — и шесть идей с ценой и причиной.',
        'Hello! Halloween is a good reason for something atmospheric: dark, funny or cosily eerie. Five questions about the person and six ideas with prices and reasons.'),
      who: [
        { id: 'partner',   label: L('Партнёру или партнёрше', 'Partner') },
        { id: 'friend',    label: L('Другу или подруге', 'A friend') },
        { id: 'child',     label: L('Ребёнку', 'A child') },
        { id: 'colleague', label: L('Коллеге', 'A colleague') },
        { id: 'sibling',   label: L('Брату или сестре', 'Sibling') },
        { id: 'parent',    label: L('Маме или папе', 'Mum or dad') }
      ]
    },

    march8: {
      id: 'march8',
      theme: 'march8',
      file: '8-marta.html',
      name: L('8 марта', '8 March'),
      nameGen: L('8 марта', '8 March'),
      date: { month: 3, day: 8 },
      plateDate: L('8 марта', '8 March'),
      doorNote: L('весна, внимание, цветы', 'spring, attention, flowers'),
      heroLine: L('Подарок, а не обязательный букет', 'A gift, not an obligatory bouquet'),
      intro: L('Здравствуйте! 8 марта — это не про «успеть купить цветы», а про внимание к человеку. Пять вопросов — и шесть идей, которые не сведутся к букету.',
        'Hello! The 8th of March isn’t about grabbing flowers in time — it’s about noticing the person. Five questions, six ideas that won’t come down to a bouquet.'),
      who: [
        { id: 'parent',      label: L('Маме', 'Mum') },
        { id: 'partner',     label: L('Партнёрше или жене', 'Partner or wife') },
        { id: 'friend',      label: L('Подруге', 'A friend') },
        { id: 'colleague',   label: L('Коллеге', 'A colleague') },
        { id: 'grandparent', label: L('Бабушке', 'Grandmother') },
        { id: 'sibling',     label: L('Сестре', 'Sister') }
      ]
    },

    mothersday: {
      id: 'mothersday',
      theme: 'mothersday',
      file: 'den-materi.html',
      name: L('День матери', 'Mother’s Day'),
      nameGen: L('Дня матери', 'Mother’s Day'),
      date: null,
      rule: 'last-sunday-november',
      plateDate: L('последнее воскресенье ноября', 'last Sunday of November'),
      doorNote: L('маме — заботу, не формальность', 'care for mum, not formality'),
      heroLine: L('Подарок маме, а не «что-нибудь к чаю»', 'A gift for mum, not “something for tea”'),
      intro: L('Здравствуйте! День матери — последнее воскресенье ноября. Тут легко скатиться к открытке и цветам, поэтому давайте соберём что-то про неё: пять вопросов — шесть идей.',
        'Hello! Mother’s Day falls on the last Sunday of November. It’s easy to settle for a card and flowers, so let’s make something about her: five questions, six ideas.'),
      who: [
        { id: 'parent',      label: L('Маме', 'Mum') },
        { id: 'grandparent', label: L('Бабушке', 'Grandmother') },
        { id: 'partner',     label: L('Жене или партнёрше', 'Wife or partner') }
      ]
    }
  };

  HH.HOLIDAY_ORDER = ['newyear', 'birthday', 'feb23', 'halloween', 'march8', 'mothersday'];

  /* ------------------------------------------------------- тексты подсказок */
  HH.VIBE_BY_ID = {};
  HH.VIBES.forEach(function (v) { HH.VIBE_BY_ID[v.id] = v; });

  HH.AGE_BY_ID = {};
  HH.AGES.forEach(function (a) { HH.AGE_BY_ID[a.id] = a; });

  HH.ideaToText = function (idea) {
    var lines = [];
    lines.push('— ' + HH.tr(idea.t) + ' (' + HH.tr(HH.KINDS[idea.kind]) + ', ' + HH.BUDGET_LABEL(idea.b) + ')');
    lines.push('  ' + HH.tr(idea.why || idea.d));
    if (idea.tip) lines.push('  ' + HH.t('tipLabel') + ': ' + HH.tr(idea.tip));
    return lines.join('\n');
  };
})(window.HH);
