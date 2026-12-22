import { useAuth } from '../auth/AuthContext';
import { ClubAdmin } from '../account/Club';
import { Report } from '../account/Complaints';
import { useCallback, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getClub, listClubEvents, type EventCardPage } from './api';
import { errorMessage, eventPrice, isClubId, isUnavailable, NOT_FOUND } from './model';
import { formatDate } from '../events/model';
import { ClubCover, ErrorState, Loading } from './components';
import { useResource } from './useResource';

function ClubEvents({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [previous, setPrevious] = useState<EventCardPage['items']>([]);
  const [visible, setVisible] = useState(6);
  const load = useCallback((signal: AbortSignal) => listClubEvents(id, page, signal), [id, page]);
  const { resource, retry } = useResource(JSON.stringify([id, page]), load);
  const batch = resource.status === 'ready' ? resource.data : null;
  const items = [...new Map([...previous, ...(batch?.items ?? [])].map(item => [item.id, item])).values()];

  function showMore() {
    if (visible >= items.length && batch?.hasMore) {
      setPrevious(items);
      setPage(page + 1);
    }
    setVisible(Math.min(visible, items.length) + 6);
  }

  return <section className="club-panel" aria-labelledby="club-events-title">
    <h2 id="club-events-title">Ближайшие мероприятия</h2>
    {items.length > 0 && <ul className="club-events">
      {items.slice(0, visible).map(event => <li key={event.id}>
        <div>
          <Link className="event-link" to={`/events/${encodeURIComponent(event.id)}`} state={{ clubId: id }}>{event.title}</Link>
          <p>{formatDate(event.date)} · {event.place_address}</p>
        </div>
        <span className="club-chip">{eventPrice(event)}</span>
      </li>)}
    </ul>}
    {resource.status === 'loading' && <Loading text="Загружаем мероприятия…"/>}
    {resource.status === 'error' && <ErrorState text="Не удалось загрузить мероприятия. Попробуйте позже." retry={retry}/>}
    {batch && items.length === 0 && !batch.hasMore && <p className="clubs-muted">Ближайших мероприятий пока нет.</p>}
    {batch && (visible < items.length || batch.hasMore) && <button className="clubs-outline" onClick={showMore}>
      {items.length ? 'Показать ещё' : 'Проверить следующие мероприятия каталога'}
    </button>}
  </section>;
}

function ClubPageContent({ id, back }: {id: string; back: string}) {
  const signedIn = useAuth().status === 'authenticated';
  const load = useCallback((signal: AbortSignal) => getClub(id, signal, signedIn), [id,signedIn]);
  const { resource, retry } = useResource(id+String(signedIn), load);
  if (resource.status === 'loading') return <Loading text="Загружаем страницу секции…"/>;
  if (resource.status === 'error') return isUnavailable(resource.error)
    ? <div className="clubs-state" role="alert"><h1>{NOT_FOUND}</h1><p>Секция не найдена или больше не опубликована.</p><Link className="clubs-button" to={back}>В каталог</Link></div>
    : <ErrorState text={errorMessage(resource.error)} retry={retry}/>;
  const club = resource.data;
  const contacts = Object.entries(club.contacts ?? {}).filter(([, value]) => typeof value === 'string' && value.trim());
  return <>
    <section className="club-detail-hero"><ClubCover name={club.name} photo={club.photo_url}/><div><p className="clubs-kicker">СЕКЦИЯ</p><h1>{club.name}</h1></div></section>
    <div className="club-detail-grid">
      <section className="club-panel"><h2>О секции</h2><p className="club-preserve">{club.description}</p></section>
      <section className="club-panel"><h2>Встречи и контакты</h2><dl className="club-info"><dt>Место встреч</dt><dd>{club.meeting_place?.trim() || 'Не указано'}</dd><dt>Расписание</dt><dd>{club.schedule?.trim() || 'Не указано'}</dd><dt>Контакты</dt><dd>{contacts.length ? <ul className="club-contacts">{contacts.map(([channel, value]) => <li key={channel}><strong>{channel}: </strong>{value}</li>)}</ul> : 'Не указаны'}</dd></dl></section>
    </div>
    {signedIn && club.is_admin && <ClubAdmin club={club} refresh={retry}/>}
    <ClubEvents key={id} id={id}/>
    <Report target="club" id={id}/>
  </>;
}

export function ClubDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const saved = (location.state as {catalog?: unknown} | null)?.catalog;
  const back = '/clubs' + (typeof saved === 'string' && saved.startsWith('?') ? saved : '');
  return <><Link className="clubs-back" to={back}>← Назад к секциям</Link>{isClubId(id) ? <ClubPageContent key={id} id={id} back={back}/> : <div className="clubs-state" role="alert"><h1>{NOT_FOUND}</h1><p>Некорректный адрес секции.</p><Link className="clubs-button" to={back}>В каталог</Link></div>}</>;
}
