import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorState, Loading, Pagination } from '../clubs/components';
import { pageCount, parsePage } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { formatDateTime, formatMoney } from '../moderation/model';
import { formatDate } from '../events/model';
import { attempts } from './attempts';
import { myTickets, ticketInfo, type Ticket } from './api';

function TicketCard({ ticket }: { ticket: Ticket }) {
  const load = useCallback((signal: AbortSignal) => ticketInfo(ticket.id, signal), [ticket.id]);
  const { resource, retry } = useResource(ticket.id, load);
  const event = resource.status === 'ready' ? resource.data.event : null;
  return <article className="club-panel ticket-card">
    {resource.status === 'loading' && <p role="status">Загружаем мероприятие…</p>}
    {resource.status === 'error' && <button className="clubs-outline" onClick={retry}>Загрузить данные мероприятия</button>}
    {event && <>
      <h2>{event.title}</h2>
      <p>{formatDate(event.date)} · {event.place_address}</p>
    </>}
    {resource.status === 'ready' && !event && <h2>Билет на мероприятие</h2>}
    <p>{formatMoney(ticket.price.amount)} · Куплен {formatDateTime(ticket.purchased_at)}</p>
    <details className="ticket-code">
      <summary>Показать код билета</summary>
      <strong>{ticket.code}</strong>
    </details>
    <Link className="clubs-outline" to={'/events/' + ticket.event_id}>Открыть мероприятие</Link>
  </article>;
}

export function MyTicketsPage() {
  const [params, setParams] = useSearchParams();
  const page = parsePage(params.get('page'));
  const load = useCallback((signal: AbortSignal) => myTickets(page, signal), [page]);
  const { resource, retry } = useResource(String(page), load);
  const unfinished = attempts();
  return <div className="account-profile">
    <Link className="clubs-back" to="/account">← К аккаунту</Link>
    <div className="reg-list-top">
      <h1>Мои билеты</h1>
      <button className="clubs-outline" onClick={retry}>Обновить</button>
    </div>
    {unfinished.map(a => <section key={a.key} className="club-panel reg-actions">
      <span>Билетов — {a.quantity} · {formatMoney(a.amount)}</span>
      <Link className="clubs-outline" to={a.purchaseId ? '/purchases/' + a.purchaseId : '/events/' + a.eventId}>
        {a.purchaseId ? 'Проверить оплату' : 'Вернуться к покупке'}
      </Link>
    </section>)}
    {resource.status === 'loading' && <Loading text="Загружаем билеты…"/>}
    {resource.status === 'error' && <ErrorState text="Не удалось загрузить билеты" retry={retry}/>}
    {resource.status === 'ready' && <>
      {!resource.data.items.length && <div className="clubs-state">
        <h2>{resource.data.total ? 'На этой странице нет билетов' : 'Купленных билетов пока нет'}</h2>
        <Link className="clubs-button" to="/events?is_free=false">Выбрать мероприятие</Link>
      </div>}
      {resource.data.items.map(ticket => <TicketCard key={ticket.id} ticket={ticket}/>)}
      <Pagination page={page} pages={pageCount(resource.data.total, resource.data.size)}
        onChange={next => setParams(next > 1 ? { page: String(next) } : {})}/>
    </>}
  </div>;
}
