-- Данные человека: удаление аккаунта, сроки хранения, выключатель «Подбор под резюме» (149-ФЗ ст. 10.2-2).

-- пригласивший может удалить аккаунт: у друга просто пропадает ссылка на него
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_invited_by_fkey;
ALTER TABLE users ADD CONSTRAINT users_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE SET NULL;
-- когда отправили напоминание «через 2 недели сотрём данные»
ALTER TABLE users ADD COLUMN reminded_at timestamptz;

-- Покупки за звёзды храним по налоговым срокам и после удаления аккаунта, уже без связи с человеком
CREATE TABLE payments (
  charge_id  text PRIMARY KEY,               -- telegram_payment_charge_id
  user_id    bigint REFERENCES users(id) ON DELETE SET NULL,
  pack       text NOT NULL,
  stars      int NOT NULL,
  coins      int NOT NULL,
  paid_at    timestamptz NOT NULL DEFAULT now()
);

-- Необратимый отпечаток Telegram id удалённого аккаунта (HMAC с секретом сервера).
-- Нужен только затем, чтобы «удалить аккаунт → зайти заново» не давало стартовые монеты и награду за друга.
CREATE TABLE gone_accounts (
  tg_hash    text PRIMARY KEY,
  gone_at    timestamptz NOT NULL DEFAULT now()
);

-- Подбор под резюме можно выключить: тогда поиск только по должностям, без оценки, лента по дате
ALTER TABLE radars ADD COLUMN personalized boolean NOT NULL DEFAULT true;
ALTER TABLE radar_matches ALTER COLUMN score DROP NOT NULL;
ALTER TABLE radar_matches ALTER COLUMN zone DROP NOT NULL;

CREATE INDEX events_created ON events (created_at);
CREATE INDEX users_last_seen ON users (last_seen_at);
