import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkInitData, signInitData } from '../src/auth/telegram.js';

const TOKEN = '123456:TEST-TOKEN';
const fields = (over = {}) => ({ auth_date: Math.floor(Date.now() / 1000), query_id: 'AAE', user: { id: 42, first_name: 'Катя', username: 'katya', language_code: 'ru' }, ...over });

test('подпись Telegram сходится — пускаем', () => {
  const d = checkInitData(signInitData(fields({ start_param: 'inv_abc123' }), TOKEN), TOKEN);
  assert.equal(d.user.id, 42);
  assert.equal(d.user.firstName, 'Катя');
  assert.equal(d.startParam, 'inv_abc123');
});

test('подменили пользователя — не пускаем', () => {
  const s = signInitData(fields(), TOKEN).replace('%2242%22', '%2243%22').replace('42', '43');
  assert.throws(() => checkInitData(s, TOKEN), e => e.code === 'bad_hash');
});

test('подписано чужим ботом — не пускаем', () => {
  assert.throws(() => checkInitData(signInitData(fields(), '999:OTHER'), TOKEN), e => e.code === 'bad_hash');
});

test('initData старше суток — просим открыть заново', () => {
  const s = signInitData(fields({ auth_date: Math.floor(Date.now() / 1000) - 2 * 86400 }), TOKEN);
  assert.throws(() => checkInitData(s, TOKEN), e => e.code === 'auth_expired');
});

test('пусто или без подписи — понятная ошибка', () => {
  assert.throws(() => checkInitData('', TOKEN), e => e.code === 'no_init_data');
  assert.throws(() => checkInitData('user=%7B%7D&auth_date=1', TOKEN), e => e.code === 'bad_hash');
});
