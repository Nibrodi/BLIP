/* Бот Блипа: сообщения «Радар поймал N вакансий», оплата монет звёздами (Stars), приглашения через /start.
   С ноября 2026 цифровые товары в миниапах Telegram — только за Stars (валюта XTR, provider_token пустой). */
import { post } from '../economy/ledger.js';

/* Пачки монет за звёзды. Предложение, утверждает Катерина (monetization.md): звезда ≈ $0,013 разработчику. */
export const PACKS = {
  c100: { coins: 100, stars: 50, title: '100 монет' },
  c300: { coins: 300, stars: 125, title: '300 монет' },
  c1000: { coins: 1000, stars: 350, title: '1000 монет' },
};

export function makeBot(cfg, { fetchImpl = fetch } = {}) {
  const base = `https://api.telegram.org/bot${cfg.telegram.botToken}/`;
  async function call(method, body) {
    if (!cfg.telegram.botToken) return null;
    const r = await fetchImpl(base + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    if (!d.ok) throw Object.assign(new Error(`telegram ${method}: ${d.description || r.status}`), { code: d.error_code });
    return d.result;
  }
  return {
    call,
    /* Сообщение с кнопкой «Открыть Блип» */
    async send(tgId, text, { radarId } = {}) {
      return call('sendMessage', {
        chat_id: tgId, text,
        reply_markup: { inline_keyboard: [[{ text: 'Открыть Блип', web_app: { url: cfg.publicOrigin + (radarId ? `/#radar-${radarId}` : '/') } }]] },
      });
    },
    async invoiceLink(userId, packId) {
      const p = PACKS[packId];
      if (!p) return null;
      return call('createInvoiceLink', { title: p.title, description: `${p.coins} монет для Блипа`, payload: `coins:${packId}:${userId}`, currency: 'XTR', prices: [{ label: p.title, amount: p.stars }] });
    },
  };
}

/* Вебхук бота. Проверку секрета (X-Telegram-Bot-Api-Secret-Token) делает http-слой. */
export async function handleUpdate(db, cfg, bot, update, { upsertUser }) {
  if (update.pre_checkout_query) {
    const q = update.pre_checkout_query;
    const [kind, packId, userId] = String(q.invoice_payload).split(':');
    const p = PACKS[packId];
    const u = (await db.query('SELECT id FROM users WHERE id=$1 AND tg_id=$2', [Number(userId), q.from.id])).rows[0];
    const ok = kind === 'coins' && p && u && q.currency === 'XTR' && q.total_amount === p.stars;
    await bot.call('answerPreCheckoutQuery', ok ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'Платёж не прошёл проверку, попробуй ещё раз' });
    return { preCheckout: ok };
  }
  const msg = update.message;
  if (msg?.successful_payment) {
    const sp = msg.successful_payment;
    const [, packId, userId] = String(sp.invoice_payload).split(':');
    const p = PACKS[packId];
    if (!p || sp.currency !== 'XTR' || sp.total_amount !== p.stars) return { paid: false };
    /* ключ — id платежа Telegram: повтор вебхука не зачислит монеты второй раз */
    const r = await db.tx(t => post(t, { userId: Number(userId), delta: p.coins, kind: 'buy_stars', ref: packId, key: `stars:${sp.telegram_payment_charge_id}`, meta: { stars: sp.total_amount } }));
    if (r.applied) await bot.send(msg.from.id, `Зачислено ${p.coins} монет. Спасибо!`).catch(() => {});
    return { paid: r.applied };
  }
  if (msg?.text?.startsWith('/start')) {
    const param = msg.text.split(' ')[1] || null;
    await upsertUser({ id: msg.from.id, username: msg.from.username, firstName: msg.from.first_name, lang: msg.from.language_code }, param);
    await bot.send(msg.chat.id, 'Привет! Я Блип, радар вакансий по всему миру. Открой приложение, загрузи резюме, и радар начнёт искать.').catch(() => {});
    return { start: true };
  }
  return { ignored: true };
}
