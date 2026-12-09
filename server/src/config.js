/* Все настройки сервера в одном месте. Значения берутся из переменных окружения (.env.example).
   Два открытых вопроса к Катерине переключаются здесь, без правки кода:
   - LAUNCH_REGION: ru (сервер и данные людей в России) или world;
   - AI_PROVIDER: yandex | gigachat (российские) или anthropic (зарубежный) или none. */

const env = (k, d) => (process.env[k] ?? '') === '' ? d : process.env[k];
const num = (k, d) => { const v = Number(env(k, d)); return Number.isFinite(v) ? v : d; };
const bool = (k, d) => { const v = String(env(k, d)).toLowerCase(); return v === '1' || v === 'true' || v === 'yes'; };
const list = (k, d) => String(env(k, d)).split(',').map(s => s.trim()).filter(Boolean);

const RU_PROVIDERS = new Set(['yandex', 'gigachat', 'none']);

export function loadConfig(over = {}) {
  const region = over.region ?? env('LAUNCH_REGION', 'ru');
  if (!['ru', 'world'].includes(region)) throw new Error(`LAUNCH_REGION должен быть ru или world, а не ${region}`);
  let provider = over.aiProvider ?? env('AI_PROVIDER', 'auto');
  if (provider === 'auto') provider = region === 'ru' ? 'yandex' : 'anthropic';
  if (!['yandex', 'gigachat', 'anthropic', 'none'].includes(provider)) throw new Error(`Неизвестный AI_PROVIDER: ${provider}`);

  const cfg = {
    env: env('NODE_ENV', 'development'),
    region,
    /* api — сервер для приложения (в России при region=ru), collector — сборщик за рубежом, all — всё в одном процессе */
    role: over.role ?? env('SERVER_ROLE', 'all'),
    port: num('PORT', 8080),
    databaseUrl: over.databaseUrl ?? env('DATABASE_URL', ''),
    publicOrigin: env('PUBLIC_ORIGIN', 'https://blip.example'),
    corsOrigins: list('CORS_ORIGINS', 'https://web.telegram.org'),

    telegram: {
      botToken: over.botToken ?? env('TELEGRAM_BOT_TOKEN', ''),
      webhookSecret: env('TELEGRAM_WEBHOOK_SECRET', ''),
      /* initData старше этого считаем просроченным: Telegram выдаёт его при открытии миниапа */
      initDataMaxAgeSec: num('INIT_DATA_MAX_AGE_SEC', 24 * 3600),
      /* только для разработки: вход без Telegram под этим id */
      devUserId: env('DEV_USER_ID', ''),
    },

    ai: {
      provider,
      /* Резюме и данные человека за границу не уходят, если сервер в России и нейросеть зарубежная.
         Тогда нейросеть видит только должность, уровень и список навыков без имени и контактов. */
      foreign: !RU_PROVIDERS.has(provider),
      sendResume: region === 'world' || RU_PROVIDERS.has(provider),
      yandex: { apiKey: env('YANDEX_API_KEY', ''), folderId: env('YANDEX_FOLDER_ID', ''), model: env('YANDEX_MODEL', 'yandexgpt-lite/latest'), searchUrl: env('YANDEX_SEARCH_URL', 'https://searchapi.api.cloud.yandex.net/v2/web/search') },
      gigachat: { authKey: env('GIGACHAT_AUTH_KEY', ''), scope: env('GIGACHAT_SCOPE', 'GIGACHAT_API_PERS'), model: env('GIGACHAT_MODEL', 'GigaChat') },
      anthropic: { model: env('ANTHROPIC_MODEL', 'claude-opus-5-5'), effort: env('ANTHROPIC_EFFORT', 'low'), deepEffort: env('ANTHROPIC_DEEP_EFFORT', 'medium') },
      timeoutMs: num('AI_TIMEOUT_MS', 120000),
    },

    embed: {
      /* local — свой сервер эмбеддингов (например multilingual-e5-small в text-embeddings-inference), hash — без модели */
      provider: env('EMBED_PROVIDER', 'hash'),
      url: env('EMBED_URL', ''),
      dim: num('EMBED_DIM', 256),
    },

    /* Мост между зонами: российский api забирает каталог у зарубежного сборщика */
    mirror: { collectorUrl: env('COLLECTOR_URL', ''), secret: env('MIRROR_SECRET', ''), everyMin: num('MIRROR_EVERY_MIN', 10) },

    limits: {
      radarMax: num('RADAR_MAX', 10),
      manualRunsPerDay: num('RUN_CAP', 6),
      cooldownMin: num('COOLDOWN_MIN', 10),
      jobMaxAgeDays: num('JOB_MAX_AGE_DAYS', 14),
      feedLifeDays: num('FEED_LIFE_DAYS', 3),
      perRun: num('MATCHES_PER_RUN', 20),
      candidates: num('CANDIDATES', 200),
      perCompany: num('MAX_PER_COMPANY', 2),
      schedSlotsMax: num('SCHED_SLOTS_MAX', 3),
      deletedKeepDays: num('DELETED_KEEP_DAYS', 7),
      draftKeepHours: num('DRAFT_KEEP_HOURS', 24),
      resumeMaxChars: num('RESUME_MAX_CHARS', 30000),
      tzChangeHours: num('TZ_CHANGE_HOURS', 24),
    },

    /* Цены в монетах. Совпадают с прототипом, кроме глубокого поиска (новое, предложение). */
    prices: {
      radar: num('PRICE_RADAR', 50),
      skin: num('PRICE_SKIN', 120),
      boost: num('PRICE_BOOST', 30),
      coverLetter: num('PRICE_COVER_LETTER', 25),
      deepReview: num('PRICE_DEEP_REVIEW', 80),
      schedSlot: num('PRICE_SCHED_SLOT', 1),
      cookie: num('PRICE_COOKIE', 1),
      deepSearch: num('PRICE_DEEP_SEARCH', 30),
    },

    /* Награды и потолки: на них держится защита от накрутки (docs/scenarios.md) */
    rewards: {
      start: num('START_COINS', 100),
      apply: num('REWARD_APPLY', 10), applyPerDay: num('REWARD_APPLY_PER_DAY', 10),
      interview: num('REWARD_INTERVIEW', 30), interviewPerDay: num('REWARD_INTERVIEW_PER_DAY', 3),
      offer: num('REWARD_OFFER', 100), offerPerWeek: num('REWARD_OFFER_PER_WEEK', 1),
      dead: num('REWARD_DEAD', 3), deadPerDay: num('REWARD_DEAD_PER_DAY', 5),
      friend: num('REWARD_FRIEND', 50), friendPer30d: num('REWARD_FRIEND_PER_30D', 10),
      gamePerDay: num('REWARD_GAME_PER_DAY', 3), gameHitsPerCoin: num('REWARD_GAME_HITS', 10),
      /* событие не раньше, чем через N минут после показа вакансии: отклик за 3 секунды — это клик, не отклик */
      applyMinAfterShownSec: num('APPLY_MIN_AFTER_SHOWN_SEC', 60),
    },

    deep: {
      dailyBudgetUsd: num('DEEP_DAILY_BUDGET_USD', 30),
      estCostUsd: num('DEEP_EST_COST_USD', 0.3),
      cacheHours: num('DEEP_CACHE_HOURS', 24),
      freeWhenUnder: num('DEEP_FREE_WHEN_UNDER', 3),
      freePerKeyDays: num('DEEP_FREE_PER_KEY_DAYS', 7),
      freePerUserPerDay: num('DEEP_FREE_PER_USER_DAY', 1),
      refundOnEmpty: bool('DEEP_REFUND_ON_EMPTY', true),
      nightHourUtc: num('DEEP_NIGHT_HOUR_UTC', 0),
      maxQueries: num('DEEP_MAX_QUERIES', 20),
      plusPerDay: num('DEEP_PLUS_PER_DAY', 3),
      /* цены нейросети за миллион токенов и за 1000 поисков — для учёта расходов и дневного потолка */
      usdPerMIn: num('AI_USD_PER_M_IN', 4), usdPerMOut: num('AI_USD_PER_M_OUT', 20), usdPerSearch: num('AI_USD_PER_SEARCH', 0.01),
    },

    collector: {
      userAgent: env('COLLECTOR_UA', 'BlipJobsBot/0.1 (+https://blip.example/bot)'),
      boardsPerTick: num('BOARDS_PER_TICK', 50),
      hotEveryMin: num('BOARD_HOT_MIN', 60),
      quietEveryHours: num('BOARD_QUIET_HOURS', 24),
      deadBoardAfter404: num('BOARD_404_LIMIT', 3),
      closedKeepDays: num('CLOSED_KEEP_DAYS', 30),
      keys: {
        jobtech: env('JOBTECH_KEY', ''), nav: env('NAV_TOKEN', ''), usajobs: env('USAJOBS_KEY', ''),
        usajobsEmail: env('USAJOBS_EMAIL', ''), reed: env('REED_KEY', ''), franceTravail: env('FRANCE_TRAVAIL_KEY', ''),
      },
    },

    /* Курсы валют к евро для зарплат. Обновлять раз в день из ЦБ или ЕЦБ; здесь запасные значения. */
    fx: { EUR: 1, USD: 0.92, GBP: 1.17, CHF: 1.05, SEK: 0.087, NOK: 0.085, DKK: 0.134, PLN: 0.23, CZK: 0.04, CAD: 0.68, AUD: 0.6, RUB: 0.0099, KZT: 0.0018, GEL: 0.34, AMD: 0.0024, RSD: 0.0085, TRY: 0.026, AED: 0.25, ILS: 0.25, INR: 0.011, ...over.fx },
    resumeKey: env('RESUME_KEY', ''),
    /* Сроки хранения (политика конфиденциальности, src/legal/privacy.html) */
    retention: {
      accountDays: num('KEEP_ACCOUNT_DAYS', 365),     // аккаунт и резюме — 12 месяцев без входа
      remindDays: num('KEEP_REMIND_DAYS', 14),        // за сколько дней напомнить в бот
      matchesDays: num('KEEP_MATCHES_DAYS', 90),      // найденная вакансия — 90 дней после последнего действия с ней
      eventsDays: num('KEEP_EVENTS_DAYS', 30),        // журнал действий
      goneDays: num('KEEP_GONE_DAYS', 365),           // отпечаток удалённого аккаунта
    },
    support: {
      /* /paysupport: куда писать по оплатам (обязательно для Stars) */
      contact: env('SUPPORT_CONTACT', ''),
      privacyUrl: env('PRIVACY_URL', ''),
    },
    ...over.extra,
  };
  if (cfg.env === 'production') {
    if (!cfg.telegram.botToken) throw new Error('В проде нужен TELEGRAM_BOT_TOKEN');
    if (cfg.telegram.devUserId) throw new Error('DEV_USER_ID в проде запрещён');
    if (!cfg.resumeKey || cfg.resumeKey.length < 32) throw new Error('RESUME_KEY: 32+ символа, им шифруется текст резюме');
  }
  return cfg;
}
