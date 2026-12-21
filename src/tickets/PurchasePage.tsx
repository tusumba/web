import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, Loading } from '../clubs/components';
import { isClubId as isUuid } from '../clubs/model';
import { formatMoney } from '../moderation/model';
import { getPurchase, type Purchase } from './api';
import { attempts, checkoutUrl, forget } from './attempts';

const labels = {
  pending: 'Ожидаем подтверждения оплаты',
  paid: 'Оплата прошла',
  expired: 'Покупка отменена. Билет не создан.',
  failed: 'Оплата не прошла. Попробуйте ещё раз.',
};

export function PurchasePage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const target = id ?? params.get('purchase_id') ?? attempts().find(a => a.purchaseId)?.purchaseId;
  if (!target || !isUuid(target)) return <Navigate to="/account/tickets" replace/>;
  return <div className="account-profile">
    <Link className="clubs-back" to="/account/tickets">← Мои билеты</Link>
    <h1>Покупка билетов</h1>
    <section className="club-panel">
      <PurchaseStatus key={target} id={target}/>
    </section>
  </div>;
}

export function PurchaseStatus({ id, onReset }: { id: string; onReset?: () => void }) {
  const [purchase, setPurchase] = useState<Purchase | null>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const retry = () => { setError(false); setRevision(n => n + 1); };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    async function check() {
      try {
        const data = await getPurchase(id, signal);
        if (signal.aborted) return;
        setPurchase(data);
        if (data?.status === 'pending') {
          timer = window.setTimeout(check, 2000);
        } else {
          forget(id);
        }
      } catch {
        if (!signal.aborted) setError(true);
      }
    }
    void check();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [id, revision]);

  if (error) return <ErrorState text="Не удалось проверить оплату. Повторите проверку, не оплачивая заново." retry={retry}/>;
  if (purchase === undefined) return <Loading text="Проверяем оплату…"/>;
  if (!purchase) return <div className="ticket-result">
    <p role="alert">Покупка не найдена в этом аккаунте.</p>
    {onReset && <button className="clubs-outline" onClick={onReset}>К билетам</button>}
  </div>;

  const { status, quantity, total, expires_at, event_id } = purchase;
  const pending = status === 'pending';
  const url = pending && Date.parse(expires_at) > Date.now() ? checkoutUrl(purchase.confirmation_url) : null;
  return <div className="ticket-result">
    <h2 role="status">{labels[status]}</h2>
    <p>Билетов — {quantity} · {formatMoney(total.amount)}</p>
    {pending && <p className="clubs-muted">Статус обновляется автоматически. Если вы уже оплатили, дождитесь подтверждения.</p>}
    {pending && !url && <p className="reg-hint">Ссылка на оплату пока недоступна. Дождитесь обновления статуса.</p>}
    {status === 'paid' && purchase.tickets?.map(ticket =>
      <div key={ticket.id} className="ticket-code"><span>Код билета</span><strong>{ticket.code}</strong></div>)}
    <div className="reg-actions">
      {url && <a className="clubs-button" href={url} rel="noreferrer">Перейти к оплате</a>}
      {pending && <button className="clubs-outline" onClick={retry}>Проверить статус</button>}
      {status === 'paid' && <Link className="clubs-button" to="/account/tickets">Мои билеты</Link>}
      {!pending && onReset && <button className="clubs-outline" onClick={onReset}>
        {status === 'paid' ? 'Купить ещё' : 'Попробовать ещё раз'}
      </button>}
      {!onReset && <Link className="clubs-outline" to={'/events/' + event_id}>К мероприятию</Link>}
    </div>
  </div>;
}
