import { test } from 'vitest';
import assert from 'node:assert/strict';
import { DUPLICATE_MESSAGE, EMAIL_MESSAGE, REGISTER_FALLBACK, REQUIRED_MESSAGE, RegistrationError, registerAccount, registrationError, toRegisterRequest, validateRegistration } from './registration';
import { SessionManager, REFRESH_STORAGE_KEY } from './sessionManager';
import type { RegistrationForm, RegisterRequest } from './registration';

const form: RegistrationForm = { email: 'user@example.org', nickname: 'test_user', password: 'pass1234', confirmPassword: 'pass1234' };
const body = toRegisterRequest(form);
const pair = { access_token: 'access-test', refresh_token: 'refresh-test', expires_in: 900 };

test('valid form: request excludes confirmation and preserves password', () => {
  const input = { ...form, email: ' user@example.org ', nickname: ' test_user ', password: ' abc1234 ', confirmPassword: ' abc1234 ' };
  assert.deepEqual(validateRegistration(input), {});
  assert.deepEqual(toRegisterRequest(input), { email: 'user@example.org', nickname: 'test_user', password: ' abc1234 ' });
});
test('empty required fields', () => {
  assert.deepEqual(validateRegistration({ email: '', nickname: '', password: '', confirmPassword: '' }), {
    email: REQUIRED_MESSAGE, nickname: REQUIRED_MESSAGE, password: REQUIRED_MESSAGE, confirmPassword: REQUIRED_MESSAGE,
  });
});
test('invalid email and length limit', () => {
  for (const email of ['broken', 'a@@b.org', 'a b@example.org', 'a'.repeat(250) + '@x.org']) {
    assert.equal(validateRegistration({ ...form, email }).email, EMAIL_MESSAGE);
  }
});
test('nickname length and permitted symbols', () => {
  for (const nickname of ['ab', 'имя', 'a@b', 'a b', 'a'.repeat(33)]) assert.ok(validateRegistration({ ...form, nickname }).nickname);
  for (const nickname of ['A_1', 'a.b-c', 'a'.repeat(32)]) assert.equal(validateRegistration({ ...form, nickname }).nickname, undefined);
});
test('password length and mismatch', () => {
  for (const password of ['1234567', 'x'.repeat(129)]) assert.ok(validateRegistration({ ...form, password, confirmPassword: password }).password);
  assert.equal(validateRegistration({ ...form, confirmPassword: 'pass0000' }).confirmPassword, 'Пароли не совпадают.');
  assert.equal(validateRegistration({ ...form, password: 'x'.repeat(128), confirmPassword: 'x'.repeat(128) }).password, undefined);
});
test('409 duplicate is displayed without falsely identifying email or nickname', () => {
  const e = registrationError(409, { error: { code: 'user_already_exists', message: 'duplicate' } });
  assert.equal(e.message, DUPLICATE_MESSAGE);
  assert.deepEqual(e.fields, {});
});
test('422 displays server field details and message', () => {
  const e = registrationError(422, { error: { message: 'Введите корректный email.', details: [{ field: 'email', message: 'Неверная почта' }, { field: 'nickname', message: 'Ник занят' }, { field: 'unknown', message: 'ignore' }] } });
  assert.equal(e.message, EMAIL_MESSAGE);
  assert.deepEqual(e.fields, { email: 'Неверная почта', nickname: 'Ник занят' });
});
test('malformed error and internal server error have safe fallbacks', () => {
  assert.equal(registrationError(500, { error: { message: 'internal stack' } }).message, REGISTER_FALLBACK);
  assert.equal(registrationError(422, null).message, 'Проверьте введённые данные.');
});
test('201 automatically accepts tokens in the existing session manager', async () => {
  const values = new Map<string, string>();
  const session = new SessionManager({ baseUrl: '', storage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } }, fetcher: async () => { throw new Error('Unexpected refresh'); } });
  const sent: RegisterRequest[] = [];
  await registerAccount(body, async request => { sent.push(request); return { data: pair, response: { status: 201 } }; }, tokens => session.acceptTokens(tokens));
  assert.deepEqual(sent, [body]);
  assert.equal(session.hasActiveAccess(), true);
  assert.equal(session.hasSession(), true);
  assert.equal(values.get(REFRESH_STORAGE_KEY), pair.refresh_token);
  assert.equal([...values.values()].includes(body.password), false);
});
test('409 never accepts tokens', async () => {
  let accepted = false;
  await assert.rejects(registerAccount(body, async () => ({ response: { status: 409 }, error: { error: { code: 'user_already_exists' } } }), () => { accepted = true; }), (error: unknown) => error instanceof RegistrationError && error.message === DUPLICATE_MESSAGE);
  assert.equal(accepted, false);
});
test('network failure never accepts tokens', async () => {
  await assert.rejects(registerAccount(body, async () => { throw new Error('network'); }, () => assert.fail('Unexpected token write')), { message: REGISTER_FALLBACK });
});
test('invalid or missing token pair never accepts tokens', async () => {
  for (const data of [undefined, { ...pair, refresh_token: '' }, { ...pair, expires_in: 0 }]) {
    await assert.rejects(registerAccount(body, async () => ({ data, response: { status: 201 } }), () => assert.fail('Unexpected token write')), { message: REGISTER_FALLBACK });
  }
});
