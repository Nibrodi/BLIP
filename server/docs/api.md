# API сервера Блипа

Все ответы JSON. Адрес `https://<домен>`, версия в пути `/v1`.

## Вход

Каждый запрос из миниапа несёт строку `Telegram.WebApp.initData`:

```
Authorization: tma <initData>
```

Сервер проверяет подпись ботом и возраст (сутки). Первый вход заводит человека и даёт стартовые 100 монет. Для разработки при `DEV_USER_ID`: `Authorization: dev <число>`.

## Повтор без двойного списания

Всё, что стоит монет или создаёт сущность, требует заголовок `Idempotency-Key` (8–80 символов, например `crypto.randomUUID()`). Повтор с тем же ключом возвращает сохранённый ответ и ничего не списывает. Отмечены ниже знаком **🔑**.

## Ошибки

```json
{ "error": { "code": "not_enough_coins", "message": "Нужно 50 монет, у тебя 20", "need": 50, "have": 20, "action": "earn" } }
```

`message` можно показывать человеку как есть. `action` подсказывает, какую кнопку дать:

| action | Кнопка в приложении |
|---|---|
| `earn` | «Где заработать» (задания, друзья) или «Купить монеты» |
| `finish_setup` | вернуться к настройке радара, поле из `missing` |
| `pick_countries` | открыть выбор стран |
| `upload_resume` | загрузить резюме этого радара |
| `edit_or_pause` | «Изменить радар» или «Поставить на паузу» |
| `manage_radars` | список радаров с удалением |
| `use_boost` | «Искать сейчас с бустом» |
| `wait` | показать `nextAt` («Следующий поиск в 14:20») |
| `schedule` | включить автопоиск |
| `confirm_delete` | шторка «Стереть все данные? Вернуть будет нельзя» |

Частые коды: `auth_expired` (открыть миниап заново), `not_enough_coins` 402, `cooldown` и `day_cap` 429, `radar_limit` и `last_radar` 409, `restore_expired` 410, `radar_incomplete` 422, `ai_off` 503, `rate` 429.

## Человек

| Метод | Адрес | Что делает |
|---|---|---|
| GET | `/v1/me` | профиль, баланс, цены, лимиты, радары |
| PATCH | `/v1/me` | `{ tz, homeCountry, onboarded }`; пояс меняется раз в сутки |
| DELETE | `/v1/me/resumes` | удалить все резюме |
| DELETE | `/v1/me` | «Удалить мои данные»: `{ confirm: true }`, без него `need_confirm` с `action: confirm_delete`. Стирает всё, кроме записей о покупках |
| POST | `/v1/import/prototype` 🔑 | `{ profile }` из localStorage прототипа: перенос радаров (один раз, монеты не переносятся) |

## Радары

| Метод | Адрес | Что делает |
|---|---|---|
| GET | `/v1/radars` | все радары, включая удалённые за 7 дней |
| POST | `/v1/radars` 🔑 | создать черновик `{ roles, countries, formats, level, focus, salaryMinEur, clientId }`; если черновик уже есть, вернёт его |
| PATCH | `/v1/radars/:id` | изменить те же поля и `personalized` («Подбор под резюме»: `false` — только по должностям, без оценки, лента по дате) |
| POST | `/v1/radars/:id/activate` 🔑 | закончить настройку: первый бесплатно, дальше 50 монет |
| POST | `/v1/radars/:id/pause` | `{ paused: true \| false }` |
| DELETE | `/v1/radars/:id` | черновик стирается, радар уходит в удалённые на 7 дней |
| POST | `/v1/radars/:id/restore` 🔑 | вернуть удалённый |
| PUT | `/v1/radars/order` | `{ ids: [...] }` порядок вкладок |
| PUT | `/v1/radars/:id/schedule` | `{ hours: [9, 18] }` часы автопоиска по поясу человека; ответ `extraPerDay` — сколько монет в день |
| PUT | `/v1/radars/:id/resume` | `{ text }` резюме текстом (от 80 символов); контакты вырезаются, текст шифруется |
| POST | `/v1/radars/:id/search` 🔑 | ручной поиск `{ boost }`; ответ `{ runId, found, matches, nextAt, hints?, deep? }` |
| GET | `/v1/radars/:id/feed` | лента (`?archived=1` — старше 3 дней) |
| GET | `/v1/radars/:id/deep` | предложение глубокого поиска: цена или «бесплатно», статус идущего |
| POST | `/v1/radars/:id/deep` 🔑 | заказать глубокий поиск |
| POST | `/v1/radars/:id/review` 🔑 | глубокий разбор резюме (80 монет); в схеме «Россия + Claude» выключен, ответ `ai_off` |

Поля радара: `id, clientId, state (draft | active | paused | deleted), paid, personalized, roles, occupations, searchTitles, level, countries, formats, focus, salaryMinEur, schedHours, hasResume, lastManualAt, deletedAt, missing`.

Страны — коды ISO (`DE`, `GE`), «Удалёнка отовсюду» — `WW`. Сервер принимает и русские названия из прототипа («Германия»). Форматы `remote, relocation, hybrid, office` (или «Удалёнка», «Релокация», «Гибрид», «Офис»).

## Вакансии в ленте

| Метод | Адрес | Что делает |
|---|---|---|
| POST | `/v1/matches/:id/react` | `{ action: open \| fav \| unfav \| hide \| unhide \| status \| dead, status, reason }`; ответ `{ coins, achievements }` |
| POST | `/v1/matches/:id/letter` 🔑 | сопроводительное письмо (25 монет); в схеме «Россия + Claude» выключено, ответ `ai_off` |

Карточка: `id, company, title, url, score, zone (high | mid | low), match («Высокое» | «Среднее» | «Низкое»), why, missing, countries, cities, remote, relocation, salary { minEur, maxEur, text }, level, postedAt, foundAt, fav, hidden, status, statusRu, closed, warn`.

Статусы `new, applied, interview, offer, rejected` = «Новая», «Откликнулась» (в приложении «Отклик»), «Собеседование», «Оффер», «Отказ». Можно присылать и русские.

## Монеты, магазин, друзья

| Метод | Адрес | Что делает |
|---|---|---|
| GET | `/v1/wallet` | баланс и история |
| POST | `/v1/shop/buy` 🔑 | `{ item: "boost" \| "skin:neon" \| "skin:sonar" \| "skin:pink" \| "skin:rainbow" }` |
| POST | `/v1/shop/stars` | `{ pack: "c100" \| "c300" \| "c1000" }` → ссылка на оплату звёздами (`Telegram.WebApp.openInvoice`) |
| POST | `/v1/games/reward` | `{ runId, hits }` награда мини-игры во время поиска |
| GET, POST, DELETE | `/v1/invites`, `/v1/invites/:code` 🔑 | приглашения: ссылка `t.me/<бот>?startapp=inv_<code>` |
| GET | `/v1/achievements` | полученные ачивки |

## Служебное

- `GET /health` — жив ли сервер, роль, регион, нейросеть.
- `POST /telegram/webhook` — обновления бота, заголовок `X-Telegram-Bot-Api-Secret-Token`. Команды: `/start`, `/paysupport`, `/privacy`, `/deletedata` (с кнопкой подтверждения).
- `POST /internal/catalog/changes`, `POST /internal/deep`, `POST /internal/translate` — мост между зонами, подпись `x-blip-sig` (HMAC общим `MIRROR_SECRET`).

Лимиты: 600 запросов в минуту с адреса, 120 в минуту на человека.
