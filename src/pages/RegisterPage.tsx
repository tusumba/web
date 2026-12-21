import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { returnPath } from '../auth/returnPath';
import { RegistrationError, REGISTER_FALLBACK, toRegisterRequest, validateRegistration } from '../auth/registration';
import type { FieldErrors, RegistrationForm, RegistrationField } from '../auth/registration';
import './registration.css';

const initialForm: RegistrationForm = { email: '', nickname: '', password: '', confirmPassword: '' };
const fieldOrder: RegistrationField[] = ['email', 'nickname', 'password', 'confirmPassword'];

export function RegisterPage() {
  const { status, register } = useAuth();
  const location = useLocation();
  const destination = returnPath(location.state);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const formRef = useRef<HTMLFormElement>(null);

  if (status === 'authenticated') return <Navigate to={destination} state={location.state?.previous} replace />;
  if (status === 'loading') return <main className="loading" role="status">Восстанавливаем сессию…</main>;

  function update(field: RegistrationField, value: string) {
    setForm(previous => ({ ...previous, [field]: value }));
    setErrors(previous => {
      const next = { ...previous };
      delete next[field];
      if (field === 'password') delete next.confirmPassword;
      return next;
    });
    setMessage('');
  }

  function focusError(next: FieldErrors) {
    const field = fieldOrder.find(key => next[key]);
    if (field) formRef.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const next = validateRegistration(form);
    setErrors(next);
    setMessage('');
    if (Object.keys(next).length) {
      focusError(next);
      return;
    }
    request.current = new AbortController();
    setSubmitting(true);
    try {
      await register(toRegisterRequest(form), request.current.signal);
    } catch (reason) {
      if (reason instanceof RegistrationError) {
        setErrors(reason.fields);
        setMessage(reason.message);
      } else setMessage(REGISTER_FALLBACK);
    } finally {
      request.current = null;
      setSubmitting(false);
    }
  }

  const description = (field: RegistrationField, hint?: string) =>
    [hint, errors[field] ? `register-${field}-error` : undefined].filter(Boolean).join(' ') || undefined;
  const fieldError = (field: RegistrationField) => errors[field] && (
    <span className="registration-field-error" id={`register-${field}-error`} role="alert">{errors[field]}</span>
  );

  return (
    <main className="auth-layout registration-layout">
      <section className="auth-aside" aria-label="О Tusumba">
        <div className="brand brand-inverse"><span className="brand-icon" /> tusumba</div>
        <div className="aside-text">
          <p className="eyebrow">ЖИВИ ЯРЧЕ КАЖДЫЙ ДЕНЬ</p>
          <h1>Здесь начинаются новые истории.</h1>
          <p>Открой для себя мероприятия, секции и новые знакомства. Создай аккаунт и стань частью Tusumba.</p>
          <div className="aside-card"><strong>Найди компанию по интересам</strong><span>Секции, встречи и новые знакомства</span></div>
        </div>
        <span className="aside-footer">TUSUMBA / СОБЫТИЯ И СЕКЦИИ</span>
      </section>
      <section className="auth-main">
        <div className="mobile-brand brand"><span className="brand-icon" /> tusumba</div>
        <div className="form-wrap">
          <p className="eyebrow teal">ДАВАЙ ЗНАКОМИТЬСЯ</p>
          <h2>Создай аккаунт</h2>
          <p className="muted intro">Сохраняй мероприятия и записывайся на любимые занятия.</p>
          <form ref={formRef} onSubmit={event => void submit(event)} noValidate aria-busy={submitting}>
            <div className="registration-field">
              <label htmlFor="register-email">Электронная почта</label>
              <input id="register-email" name="email" type="email" value={form.email} onChange={event => update('email', event.target.value)} placeholder="name@example.com" autoComplete="email" maxLength={254} required disabled={submitting} aria-invalid={Boolean(errors.email)} aria-describedby={description('email')} />
              {fieldError('email')}
            </div>
            <div className="registration-field">
              <label htmlFor="register-nickname">Ник</label>
              <input id="register-nickname" name="nickname" value={form.nickname} onChange={event => update('nickname', event.target.value)} placeholder="Например, tusumba_user" autoComplete="username" maxLength={32} required disabled={submitting} aria-invalid={Boolean(errors.nickname)} aria-describedby={description('nickname', 'nickname-hint')} />
              <span className="registration-help" id="nickname-hint">3–32 символа: латиница, цифры, . _ -</span>
              {fieldError('nickname')}
            </div>
            <div className="registration-field">
              <label htmlFor="register-password">Пароль</label>
              <div className="password-field">
                <input id="register-password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={event => update('password', event.target.value)} placeholder="Придумай пароль" autoComplete="new-password" required disabled={submitting} aria-invalid={Boolean(errors.password)} aria-describedby={description('password', 'password-hint')} />
                <button type="button" disabled={submitting} onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>{showPassword ? 'Скрыть' : 'Показать'}</button>
              </div>
              <span className="registration-help" id="password-hint">От 8 до 128 символов</span>
              {fieldError('password')}
            </div>
            <div className="registration-field">
              <label htmlFor="register-confirm">Повтори пароль</label>
              <div className="password-field">
                <input id="register-confirm" name="confirmPassword" type={showConfirm ? 'text' : 'password'} value={form.confirmPassword} onChange={event => update('confirmPassword', event.target.value)} placeholder="Повтори пароль" autoComplete="new-password" required disabled={submitting} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={description('confirmPassword')} />
                <button type="button" disabled={submitting} onClick={() => setShowConfirm(value => !value)} aria-label={showConfirm ? 'Скрыть повтор пароля' : 'Показать повтор пароля'}>{showConfirm ? 'Скрыть' : 'Показать'}</button>
              </div>
              {fieldError('confirmPassword')}
            </div>
            {message && <p role="alert" className="form-error">{message}</p>}
            <button type="submit" className="primary-button" disabled={submitting}>{submitting ? 'Создаём аккаунт…' : 'Зарегистрироваться'}</button>
          </form>
          <p className="auth-switch"><Link to="/events">Мероприятия</Link> · <Link to="/clubs">Секции</Link></p>
          <p className="auth-switch">Уже есть аккаунт? <Link to="/login" state={{ from: destination, previous: location.state?.previous }}>Войти</Link></p>
        </div>
      </section>
    </main>
  );
}
