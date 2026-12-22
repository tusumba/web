import { Glyph } from '../components/Glyph';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { authOrigin } from '../auth/returnPath';
import { ErrorState, Loading } from '../clubs/components';
import { isClubId as isUuid } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import type { EventDetail } from '../events/api';
import { formatMoney } from '../moderation/model';
import { registrationClosed } from '../registrations/model';
import { reserve, sale } from './api';
import { attempts, checkoutUrl, forget, remember, type Attempt } from './attempts';
import { SaleSettings } from './SaleSettings';
import { PurchaseStatus } from './PurchasePage';

const messages: Record<string, string> = {
  tickets_sold_out: 'Недостаточно доступных билетов.',
  sales_closed: 'Продажа билетов закрыта.',
  event_is_free: 'Участие стало бесплатным. Обновите страницу для записи.',
  event_not_found: 'Мероприятие недоступно.',
  idempotency_key_reused: 'Параметры покупки изменились. Проверьте свои билеты.',
  payment_provider_error: 'Оплата не прошла. Попробуйте ещё раз.',
  validation_error: 'Проверьте количество билетов.',
};

function Checkout({ event }: { event: EventDetail }) {
  const [attempt, setAttempt] = useState(() => attempts().find(a => a.eventId === event.id));
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [savedSettings, setSavedSettings] = useState(false);
  const [redirecting, setRedirecting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const load = useCallback((signal: AbortSignal) =>
    attempt || registrationClosed(event) ? Promise.resolve(null) : sale(event.id, signal), [event, attempt]);
  const { resource, retry } = useResource(attempt?.key ?? event.id, load);
  useEffect(() => {
    // При возврате кнопкой «Назад» браузер может восстановить старую страницу из bfcache.
    function restored(e: PageTransitionEvent) {
      if (e.persisted) setRedirecting(null);
    }
    window.addEventListener('pageshow', restored);
    return () => {
      request.current?.abort();
      window.removeEventListener('pageshow', restored);
    };
  }, []);

  function reset() {
    setAttempt(undefined);
    setQuantity(1);
    setMessage('');
    retry();
  }

  async function submit(order: Attempt) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage('');
    try {
      // Сохраняем до POST. При потере ответа повторяем ту же покупку, даже после F5.
      remember(order);
      setAttempt(order);
      const { data, error, response } = await reserve(order, controller.signal);
      if (controller.signal.aborted) return;
      if (!data) {
        const code = error?.error?.code ?? '';
        if (response.status >= 500 && code !== 'payment_provider_error') return setMessage('Не удалось создать билет. Обратитесь в поддержку.');
        forget(order.key);
        reset();
        setMessage(messages[code] ?? 'Не удалось создать покупку. Проверьте доступность билетов.');
        return;
      }
      if (!isUuid(data.id) || data.event_id !== order.eventId || data.quantity !== order.quantity) throw new Error();
      const saved = { ...order, amount: data.total.amount, purchaseId: data.id };
      remember(saved);
      setAttempt(saved);
      const url = checkoutUrl(data.confirmation_url);
      // При изменении цены показываем новую сумму, решение остаётся за покупателем.
      if (data.status === 'pending' && data.total.amount === order.amount &&
          Date.parse(data.expires_at) > Date.now() && url) {
        setRedirecting(url);
        window.location.assign(url);
      } else if (data.status === 'pending' && data.total.amount !== order.amount) {
        setMessage('Цена изменилась. Проверьте итоговую сумму перед оплатой.');
      }
    } catch {
      if (!controller.signal.aborted) setMessage('Не удалось получить подтверждение резерва. Повторите запрос с теми же параметрами.');
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  function controls() {
    if (busy) return <p role="status">Резервируем билеты…</p>;
    if (redirecting) return <div className="reg-actions">
      <a className="clubs-button" href={redirecting} rel="noreferrer">Перейти к оплате</a>
      <button className="clubs-outline" onClick={() => setRedirecting(null)}>Проверить статус</button>
    </div>;
    if (attempt?.purchaseId) return <PurchaseStatus id={attempt.purchaseId} onReset={reset}/>;
    if (attempt) return <div className="reg-actions">
      <span>Билетов — {attempt.quantity} · {formatMoney(attempt.amount)}</span>
      <button className="clubs-button" onClick={() => void submit(attempt)}>Повторить запрос</button>
    </div>;
    if (registrationClosed(event)) return <p>Мероприятие завершено. Продажа закрыта.</p>;
    if (resource.status === 'loading') return <Loading text="Проверяем наличие билетов…"/>;
    if (resource.status === 'error') return <ErrorState text="Не удалось загрузить билеты" retry={retry}/>;
    const settings = resource.data;
    if (!settings?.sales_open || !settings.available) return <div className="reg-actions">
      <span>{!settings ? 'Продажа билетов ещё не настроена.' : !settings.sales_open ? 'Продажа билетов закрыта.' : 'Билеты закончились.'}</span>
      <button className="clubs-outline" onClick={retry}>Обновить</button>
    </div>;
    const max = Math.min(settings.available, 10);
    const count = Math.min(quantity, max);
    const amount = settings.price.amount * count;
    return <div className="ticket-order">
      <div><strong>{formatMoney(settings.price.amount)} за билет</strong>
        <span className="ticket-caption">Доступно — {settings.available}</span>
        {event.price && event.price.amount !== settings.price.amount &&
          <span className="ticket-caption">Цена изменилась с момента публикации.</span>}</div>
      <label>Количество
        <select value={count} onChange={e => setQuantity(Number(e.target.value))}>
          {Array.from({ length: max }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
        </select>
      </label>
      <div className="ticket-total" aria-live="polite"><span>Итого</span><strong>{formatMoney(amount)}</strong></div>
      <button className="clubs-button" onClick={() => void submit({
        eventId: event.id, quantity: count, amount, key: crypto.randomUUID(),
      })}>{count === 1 ? 'Оплатить билет' : 'Оплатить билеты'}</button>
    </div>;
  }
  return <>
    {message && <p role="alert" className="reg-error">{message}</p>}
    {savedSettings && !attempt && <p role="status" className="reg-notice">Настройки продажи сохранены.</p>}
    {controls()}
    {(event.my_role === 'owner' || event.my_role === 'admin') &&
      <SaleSettings key={resource.status} event={event} editable={!attempt && !registrationClosed(event) && resource.status==='ready'}
        current={resource.status==='ready'?resource.data:null} onSaved={() => {
        setMessage(''); setSavedSettings(true); setQuantity(1); retry();
      }}/>}
    {!attempt?.purchaseId && <Link to="/account/tickets" className="reg-link">Мои билеты →</Link>}
  </>;
}

export function TicketPanel({ event }: { event: EventDetail }) {
  const { status } = useAuth();
  const origin = authOrigin(useLocation());
  return <section className="club-panel ticket-panel" aria-label="Билеты">
    <h2><Glyph name="ticket"/>Билеты</h2>
    {status === 'loading' ? <p role="status">Восстанавливаем сессию…</p>
      : status === 'authenticated' ? <Checkout key={event.id} event={event}/>
      : registrationClosed(event) ? <p>Мероприятие завершено. Продажа закрыта.</p>
      : <div className="reg-actions">
        <Link className="clubs-button" state={origin} to="/login">Войти, чтобы оплатить билет</Link>
        <Link className="clubs-outline" state={origin} to="/register">Создать аккаунт</Link>
      </div>}
  </section>;
}
