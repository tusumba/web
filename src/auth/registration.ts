import type { TokenPair } from './sessionManager';

export type RegisterRequest = { email: string; nickname: string; password: string };
export type RegistrationForm = RegisterRequest & { confirmPassword: string };
export type RegistrationField = keyof RegistrationForm;
export type FieldErrors = Partial<Record<RegistrationField, string>>;
export type RegistrationResult = {
  data?: TokenPair;
  error?: unknown;
  response: { status: number };
};

export const REGISTER_FALLBACK = 'Не удалось зарегистрироваться. Попробуйте позже.';
export const REQUIRED_MESSAGE = 'Заполните обязательные поля.';
export const EMAIL_MESSAGE = 'Введите корректный email.';
export const DUPLICATE_MESSAGE = 'Пользователь с такими данными уже зарегистрирован.';

export function toRegisterRequest(form: RegistrationForm): RegisterRequest {
  return { email: form.email.trim(), nickname: form.nickname.trim(), password: form.password };
}

export function validateRegistration(form: RegistrationForm): FieldErrors {
  const { email, nickname, password } = toRegisterRequest(form);
  const errors: FieldErrors = {};
  if (!email) errors.email = REQUIRED_MESSAGE;
  else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) errors.email = EMAIL_MESSAGE;
  if (!nickname) errors.nickname = REQUIRED_MESSAGE;
  else if (nickname.length < 3 || nickname.length > 32 || !/^[A-Za-z0-9_.-]+$/u.test(nickname)) {
    errors.nickname = 'Ник: от 3 до 32 символов, латиница, цифры, точка, дефис или подчёркивание.';
  }
  if (!password) errors.password = REQUIRED_MESSAGE;
  else if (Array.from(password).length < 8 || Array.from(password).length > 128) {
    errors.password = 'Пароль должен содержать от 8 до 128 символов.';
  }
  if (!form.confirmPassword) errors.confirmPassword = REQUIRED_MESSAGE;
  else if (password !== form.confirmPassword) errors.confirmPassword = 'Пароли не совпадают.';
  return errors;
}

export class RegistrationError extends Error {
  constructor(message: string, public readonly fields: FieldErrors = {}) {
    super(message);
    this.name = 'RegistrationError';
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

export function registrationError(status: number, payload: unknown): RegistrationError {
  const error = record(record(payload)?.error);
  if (status === 409) return new RegistrationError(DUPLICATE_MESSAGE);
  if (status === 422) {
    const fields: FieldErrors = {};
    if (Array.isArray(error?.details)) {
      for (const raw of error.details) {
        const detail = record(raw);
        const field = detail?.field;
        if ((field === 'email' || field === 'nickname' || field === 'password') &&
            typeof detail?.message === 'string' && detail.message.trim()) fields[field] = detail.message;
      }
    }
    const message = typeof error?.message === 'string' && error.message.trim()
      ? error.message : 'Проверьте введённые данные.';
    return new RegistrationError(message, fields);
  }
  return new RegistrationError(REGISTER_FALLBACK);
}

/** Identity returns an AuthResponse (201) containing a complete token pair. */
export async function registerAccount(
  body: RegisterRequest,
  send: (body: RegisterRequest) => Promise<RegistrationResult>,
  acceptTokens: (pair: TokenPair) => void,
): Promise<void> {
  let result: RegistrationResult;
  try {
    result = await send(body);
  } catch {
    throw new RegistrationError(REGISTER_FALLBACK);
  }
  if (result.response.status !== 201 || !result.data) {
    throw registrationError(result.response.status, result.error);
  }
  const pair = result.data;
  if (typeof pair.access_token !== 'string' || !pair.access_token ||
      typeof pair.refresh_token !== 'string' || !pair.refresh_token ||
      !Number.isFinite(pair.expires_in) || pair.expires_in <= 0) {
    throw new RegistrationError(REGISTER_FALLBACK);
  }
  try {
    acceptTokens(pair);
  } catch {
    throw new RegistrationError(REGISTER_FALLBACK);
  }
}
