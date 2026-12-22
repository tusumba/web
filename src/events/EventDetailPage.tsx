import { Manage } from '../account/Manage';
import { EventFriends } from '../account/Social';
import { Report } from '../account/Complaints';
import { Glyph } from '../components/Glyph';
import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ClubCover, ErrorState, Loading } from '../clubs/components';
import { eventPrice, isClubId } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { getEvent } from './api';
import { TicketPanel } from '../tickets/TicketPanel';
import { useAuth } from '../auth/AuthContext';
import { RegistrationPanel } from '../registrations/RegistrationPanel';
import { EVENT_LOAD_ERROR, EVENT_UNAVAILABLE, STATUS_LABELS, eventBack, formatDate, isEventUnavailable } from './model';

function Unavailable({back}: {back: string}) {return <div className="clubs-state" role="alert"><h1>{EVENT_UNAVAILABLE}</h1><p>Мероприятие не найдено или больше не опубликовано.</p><Link className="clubs-button" to={back}>Вернуться</Link></div>;}
function EventContent({id, back}: {id: string; back: string}) {
  const { status } = useAuth();
  const signedIn = status === 'authenticated';
  const load = useCallback((signal: AbortSignal) => getEvent(id, signal, signedIn), [id, signedIn]);
  const {resource, retry} = useResource(id + String(signedIn), load);
  if (resource.status === 'loading') return <Loading text="Загружаем мероприятие…"/>;
  if (resource.status === 'error') return isEventUnavailable(resource.error) ? <Unavailable back={back}/> : <ErrorState text={EVENT_LOAD_ERROR} retry={retry}/>;
  const event = resource.data;
  const organizer = event.organizer;
  return <>
    <section className="club-detail-hero event-summary">
      <ClubCover name={event.title} photo={event.photo_url}/>
      <div>
        <div className="event-chips">
          <span className="club-chip">{eventPrice(event)}</span>
          <span className={'event-status ' + event.status}>{STATUS_LABELS[event.status]}</span>
        </div>
        <h1>{event.title}</h1>
        <p><Glyph name="calendar"/><time dateTime={event.date}>{formatDate(event.date)}</time></p>
        <p><Glyph name="pin"/><a className="event-link" target="_blank" rel="noopener noreferrer" href={'https://yandex.ru/maps/?text='+encodeURIComponent(event.place_address)}>{event.place_address} ↗</a></p>
      </div>
    </section>
    {event.is_free ? <RegistrationPanel event={event}/> : <TicketPanel event={event}/>}
    {signedIn && <Manage event={event} refresh={retry}/>}
    <div className="club-detail-grid">
      <section className="club-panel">
        <h2>О мероприятии</h2>
        <p className="club-preserve">{event.description}</p>
      </section>
      <section className="club-panel">
        <h2>Организатор</h2>
        <p className="club-preserve">
          {organizer.type === 'club'
            ? organizer.club_id && isClubId(organizer.club_id)
              ? <Link className="event-link" to={`/clubs/${organizer.club_id}`}>{organizer.club_name || 'Секция'}</Link>
              : organizer.club_name || 'Секция'
            : 'Пользователь Tusumba'}
          {organizer.type === 'user' && organizer.user_id && <span className="event-organizer-id">ID: {organizer.user_id}</span>}
        </p>
      </section>
    </div>
    {signedIn && <EventFriends id={id}/>}
    <Report target="event" id={id}/>
  </>;
}
export function EventDetailPage() {
  const {id = ''} = useParams(); const location = useLocation(); const back = eventBack(location.state);
  return <><Link className="clubs-back" to={back}>← {back==='/account/registrations' ? 'Назад к моим записям' : back.startsWith('/clubs/') ? 'Назад к секции' : 'Назад к мероприятиям'}</Link>{isClubId(id) ? <EventContent key={id} id={id} back={back}/> : <Unavailable back={back}/>}</>;
}
