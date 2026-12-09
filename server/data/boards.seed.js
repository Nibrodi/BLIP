/* Несколько известных досок для первого запуска. Основной список набирает tools/boards-from-commoncrawl.mjs
   (десятки тысяч досок), дальше он растёт сам из находок глубокого поиска и ссылок людей.
   Если токен устарел, сборщик трижды получит 404 и сам уберёт доску. */
export const BOARDS_SEED = [
  ['greenhouse', 'stripe'], ['greenhouse', 'figma'], ['greenhouse', 'airbnb'], ['greenhouse', 'gitlab'],
  ['greenhouse', 'duolingo'], ['greenhouse', 'dropbox'], ['greenhouse', 'reddit'], ['greenhouse', 'discord'],
  ['greenhouse', 'n26'], ['greenhouse', 'deliveroo'], ['greenhouse', 'wolt'], ['greenhouse', 'revolut'],
  ['lever', 'spotify'], ['lever', 'palantir'], ['lever', 'mistral'],
  ['ashby', 'notion'], ['ashby', 'linear'], ['ashby', 'ramp'], ['ashby', 'deel'],
  ['smartrecruiters', 'Bosch'], ['smartrecruiters', 'Visa'],
  ['recruitee', 'bunq'], ['workable', 'blueground'],
];
