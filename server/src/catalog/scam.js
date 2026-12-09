/* Щит от скама: правила без нейросети. score 0…1; от 0,6 вакансия не попадает в выдачу, от 0,3 — с пометкой.
   Сигналы взяты из мини-игры «Скам или норм» и жалоб соискателей. */
import { ure } from '../util/re.js';

const RULES = [
  ['pay_to_work', 0.7, ure(/\b(pay|paid) (for|a) (training|starter kit|registration|equipment)\b|оплат\w* (обучени|регистрац|стартов|форм)|внести (залог|депозит|предоплат)|платное обучение|investment required|deposit required/i)],
  ['messenger_only', 0.35, ure(/\b(contact|write|text|message) (us|me)? ?(only )?(on|via|in) (telegram|whatsapp|viber|signal)\b|пиши(те)? (в|на) (телеграм|telegram|whatsapp|ватсап|вайбер)|только в (телеграм|whatsapp|директ)/i)],
  ['easy_money', 0.4, ure(/\b(easy money|earn \$?\d{3,} (a|per) (day|week) from home|no experience needed.{0,40}(\$|€)\d{3,}|financial freedom|be your own boss)\b|легкий заработок|л[её]гкие деньги|доход от \d+ ?(т|тыс|000) в (день|неделю)|без опыта.{0,30}от \d{3} ?\d{3}/i)],
  ['crypto_forex', 0.35, ure(/\b(forex|binary options|crypto(currency)? trading|arbitrage of crypto|p2p arbitrage)\b|арбитраж (крипт|трафик)|бинарн\w* опцион|форекс/i)],
  ['drop', 0.8, ure(/\b(money mule|package reshipping|reshipping|receive (and|&) (forward|resend) (packages|payments))\b|дропп?ер|обнал|приём платежей на (свою|свою личную) карт|перевод\w* денег через (свою|вашу) карт/i)],
  ['personal_data', 0.4, ure(/\b(send|provide) (a )?(copy of )?(your )?(passport|bank (card|details)|ssn|social security)\b|(пришли|отправь|предоставь)\w* (фото|скан|копию)? ?паспорт|данные (банковской )?карты/i)],
  ['vague_mlm', 0.3, ure(/\b(network marketing|mlm|multi-level|recruit (others|your friends))\b|сетевой маркетинг|приведи друзей и получай/i)],
];

export function scamCheck(job, { medianSalaryEur = null } = {}) {
  const text = `${job.title}\n${job.description || ''}`.slice(0, 12000);
  const flags = [];
  let score = 0;
  for (const [flag, w, re] of RULES) if (re.test(text)) { flags.push(flag); score += w; }
  /* Зарплата втрое выше обычной для профессии и страны */
  const sal = job.salary_min_eur || job.salary_max_eur;
  if (sal && medianSalaryEur && sal > medianSalaryEur * 3) { flags.push('salary_too_high'); score += 0.3; }
  /* Почти пустое описание у вакансии не с доски компании */
  if ((job.description || '').length < 120 && (job.source_rank ?? 5) >= 5) { flags.push('no_description'); score += 0.15; }
  /* Компания не названа */
  if (!job.company || /^(confidential|anonymous|конфиденциально|компания|работодатель)$/i.test(job.company.trim())) { flags.push('no_company'); score += 0.15; }
  return { score: Math.min(1, Math.round(score * 100) / 100), flags };
}
