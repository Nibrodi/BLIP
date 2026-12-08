-- Блип: исходная схема. Одна база на зону: в api (Россия) живут люди, радары, монеты и копия каталога,
-- в collector (за рубежом) — каталог, доски и очередь глубокого поиска. При SERVER_ROLE=all всё в одной базе.

-- ===== Люди =====
CREATE TABLE users (
  id            bigserial PRIMARY KEY,
  tg_id         bigint UNIQUE,
  username      text,
  first_name    text,
  lang          text NOT NULL DEFAULT 'ru',
  tz            text NOT NULL DEFAULT 'Europe/Moscow',
  tz_changed_at timestamptz,
  home_country  text,                       -- ISO2, откуда человек может работать удалённо
  invited_by    bigint REFERENCES users(id),
  invite_code   text,                       -- по какому приглашению пришёл
  plus_until    timestamptz,                -- Блип+
  skin          text NOT NULL DEFAULT 'classic',
  owned_skins   text[] NOT NULL DEFAULT '{classic}',
  boosts        int NOT NULL DEFAULT 0 CHECK (boosts >= 0),
  onboarded     boolean NOT NULL DEFAULT false,
  first_search_at timestamptz,              -- нужен, чтобы засчитать приглашение только за живого друга
  banned        boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now()
);

-- ===== Монеты: журнал проводок. Баланс = сумма delta, кэш в wallets, отрицательным быть не может =====
CREATE TABLE wallets (
  user_id    bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance    int NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ledger (
  id         bigserial PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta      int NOT NULL CHECK (delta <> 0),
  kind       text NOT NULL,                 -- start, buy_stars, radar, skin, boost, deep, sched_slot, apply, interview, offer, dead, friend, game, ach, refund, admin
  ref        text,                          -- к чему относится: id радара, вакансии, заказа
  idem_key   text NOT NULL,                 -- одна и та же операция не проводится дважды
  meta       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idem_key)
);
CREATE INDEX ledger_user_kind ON ledger (user_id, kind, created_at);

-- Ответы на повторные запросы с тем же Idempotency-Key (двойной тап, повтор после обрыва сети)
CREATE TABLE idempotency (
  user_id    bigint NOT NULL,
  key        text NOT NULL,
  status     int NOT NULL,
  body       jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- ===== Профессии =====
CREATE TABLE occupations (
  key      text PRIMARY KEY,                -- свой стабильный ключ: product-designer
  esco_uri text,                            -- код ESCO, заполняет tools/import-esco.mjs
  isco     text,                            -- группа ISCO-08
  labels   jsonb NOT NULL DEFAULT '{}',     -- {"en":["Product Designer",...],"de":[...],"ru":[...]}
  skills   text[] NOT NULL DEFAULT '{}',
  related  text[] NOT NULL DEFAULT '{}'
);
-- Перевод русской (и любой) должности в профессию и названия на языках стран. Один раз на всех.
CREATE TABLE role_translations (
  norm           text PRIMARY KEY,          -- нормализованная строка, как её ввели
  occupation_key text REFERENCES occupations(key),
  titles         jsonb NOT NULL DEFAULT '{}',
  source         text NOT NULL,             -- seed, ai, user
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- ===== Радары =====
CREATE TABLE resumes (
  id         bigserial PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text_enc   text NOT NULL,                 -- текст без контактов, зашифрован (AES-256-GCM)
  skills     text[] NOT NULL DEFAULT '{}',
  level      text,
  years      int,
  embedding  real[],
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE radars (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id    text,                        -- id из прототипа (r1, r<время36>) для переноса
  position     int NOT NULL DEFAULT 0,
  state        text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','active','paused','deleted')),
  paid         boolean NOT NULL DEFAULT false,
  roles        text[] NOT NULL DEFAULT '{}',
  occupations  text[] NOT NULL DEFAULT '{}',
  search_titles jsonb NOT NULL DEFAULT '{}', -- «Ищу: Florist, Fleuriste…», человек может поправить
  level        text,
  countries    text[] NOT NULL DEFAULT '{}', -- ISO2; WW — удалёнка отовсюду
  formats      text[] NOT NULL DEFAULT '{}', -- remote, relocation, hybrid, office
  focus        text NOT NULL DEFAULT '',
  salary_min_eur int,
  sched_hours  int[] NOT NULL DEFAULT '{9}',
  resume_id    bigint REFERENCES resumes(id) ON DELETE SET NULL,
  last_manual_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  deleted_at   timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);
CREATE INDEX radars_user ON radars (user_id, state, position);

-- ===== Каталог =====
CREATE SEQUENCE jobs_rev;
CREATE TABLE boards (
  id          bigserial PRIMARY KEY,
  platform    text NOT NULL,                -- greenhouse, lever, ashby, smartrecruiters, recruitee, workable
  token       text NOT NULL,
  company     text,
  found_by    text NOT NULL DEFAULT 'seed', -- seed, crawl, deep, user
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','quiet','dead')),
  next_at     timestamptz NOT NULL DEFAULT now(),
  last_ok_at  timestamptz,
  last_count  int NOT NULL DEFAULT 0,
  last_change_at timestamptz,
  fails       int NOT NULL DEFAULT 0,
  etag        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (platform, token)
);
CREATE INDEX boards_due ON boards (status, next_at);

CREATE TABLE jobs (
  id            bigserial PRIMARY KEY,
  rev           bigint NOT NULL DEFAULT nextval('jobs_rev'),
  source        text NOT NULL,
  source_id     text NOT NULL,
  source_rank   int NOT NULL DEFAULT 5,     -- 1 доска компании … 9 перепечатка: при дубле остаётся меньший
  url           text NOT NULL,
  company       text NOT NULL DEFAULT '',
  company_norm  text NOT NULL DEFAULT '',
  title         text NOT NULL,
  title_norm    text NOT NULL DEFAULT '',
  description   text NOT NULL DEFAULT '',
  countries     text[] NOT NULL DEFAULT '{}',
  cities        text[] NOT NULL DEFAULT '{}',
  remote        text NOT NULL DEFAULT 'no' CHECK (remote IN ('no','yes','hybrid')),
  remote_regions text[] NOT NULL DEFAULT '{}', -- откуда можно работать удалённо: WW, EU, US, DE…
  relocation    boolean NOT NULL DEFAULT false,
  salary_min_eur int,
  salary_max_eur int,
  salary_text   text,
  seniority     text,                       -- intern, junior, middle, senior, lead, head
  occupation_key text,
  lang          text,
  tags          text[] NOT NULL DEFAULT '{}',
  posted_at     timestamptz,
  seen_at       timestamptz NOT NULL DEFAULT now(),
  closed_at     timestamptz,
  scam_score    real NOT NULL DEFAULT 0,
  scam_flags    text[] NOT NULL DEFAULT '{}',
  fingerprint   text NOT NULL DEFAULT '',
  dup_of        bigint REFERENCES jobs(id) ON DELETE SET NULL,
  embedding     real[],
  tsv           tsvector,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_id)
);
CREATE INDEX jobs_live ON jobs (posted_at DESC) WHERE closed_at IS NULL AND dup_of IS NULL;
CREATE INDEX jobs_occ ON jobs (occupation_key) WHERE closed_at IS NULL AND dup_of IS NULL;
CREATE INDEX jobs_fp ON jobs (fingerprint);
CREATE INDEX jobs_rev_idx ON jobs (rev);
CREATE INDEX jobs_tsv ON jobs USING gin (tsv);
CREATE INDEX jobs_countries ON jobs USING gin (countries);

-- ===== Выдача радаров =====
CREATE TABLE radar_runs (
  id         bigserial PRIMARY KEY,
  radar_id   uuid NOT NULL REFERENCES radars(id) ON DELETE CASCADE,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('manual','sched','deep','boost')),
  slot       text,                          -- для расписания: 2026-12-08T09 в поясе человека
  found      int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (radar_id, slot)
);
CREATE INDEX radar_runs_user_day ON radar_runs (user_id, kind, created_at);

CREATE TABLE radar_matches (
  id         bigserial PRIMARY KEY,
  radar_id   uuid NOT NULL REFERENCES radars(id) ON DELETE CASCADE,
  job_id     bigint NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  run_id     bigint REFERENCES radar_runs(id) ON DELETE SET NULL,
  score      int NOT NULL,
  zone       text NOT NULL CHECK (zone IN ('high','mid','low')),
  parts      jsonb NOT NULL DEFAULT '{}',
  why        text NOT NULL DEFAULT '',
  missing    text NOT NULL DEFAULT '',
  found_at   timestamptz NOT NULL DEFAULT now(),
  shown_at   timestamptz,
  opened_at  timestamptz,
  fav        boolean NOT NULL DEFAULT false,
  hidden_reason text,
  status     text NOT NULL DEFAULT 'new' CHECK (status IN ('new','applied','interview','offer','rejected')),
  status_at  timestamptz,
  dead_reported_at timestamptz,
  UNIQUE (radar_id, job_id)
);
CREATE INDEX radar_matches_feed ON radar_matches (radar_id, found_at DESC);

-- Реакции для подстройки весов и личных предпочтений
CREATE TABLE events (
  id         bigserial PRIMARY KEY,
  user_id    bigint NOT NULL,
  radar_id   uuid,
  match_id   bigint,
  kind       text NOT NULL,
  meta       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_radar ON events (radar_id, kind);

-- ===== Глубокий поиск =====
CREATE TABLE deep_searches (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  radar_id    uuid REFERENCES radars(id) ON DELETE SET NULL,
  key         text NOT NULL,                -- профессия|страна: одинаковые запросы за сутки не повторяем
  reason      text NOT NULL CHECK (reason IN ('free_empty','paid','plus')),
  price       int NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','deferred','running','done','failed','cached')),
  run_after   timestamptz NOT NULL DEFAULT now(),
  cost_usd    numeric(8,4) NOT NULL DEFAULT 0,
  found       int NOT NULL DEFAULT 0,
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  started_at  timestamptz,
  finished_at timestamptz
);
CREATE INDEX deep_key ON deep_searches (key, finished_at);
CREATE INDEX deep_queue ON deep_searches (status, run_after);

-- ===== Друзья и игры =====
CREATE TABLE invites (
  code        text PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  joined_user_id bigint REFERENCES users(id) ON DELETE SET NULL,
  joined_at   timestamptz,
  rewarded_at timestamptz
);
CREATE TABLE game_rounds (
  id         bigserial PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_id     bigint NOT NULL UNIQUE,        -- одна игра на один настоящий запуск поиска
  hits       int NOT NULL,
  coins      int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ===== Служебное =====
CREATE TABLE settings (k text PRIMARY KEY, v jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
