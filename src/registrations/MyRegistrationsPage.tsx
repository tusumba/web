import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClubCover, ErrorState, Loading, Pagination } from '../clubs/components';
import { pageCount, parsePage } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { getEvent } from '../events/api';
import { formatDate, isEventUnavailable } from '../events/model';
import { listRegistrations } from './api';
import type { Registration } from './api';
import { LIST_ERROR, REGISTRATION_PAGE_SIZE, registrationError, SOURCE_LABELS, STATUS_LABELS, VISIBILITY_LABELS } from './model';

function RegistrationCard({item}: {item: Registration}) {
  const load = useCallback((signal: AbortSignal)=>getEvent(item.event_id, signal), [item.event_id]);
  const {resource, retry} = useResource(item.event_id,load);
  return <article className="club-card reg-card">
    {resource.status==='ready'?<ClubCover name={resource.data.title} photo={resource.data.photo_url}/>:<ClubCover name="Мероприятие"/>}
    <div className="club-card-body"><div className="reg-tags"><span className="club-chip">{STATUS_LABELS[item.status]}</span><span className="event-status">{VISIBILITY_LABELS[item.visibility]}</span></div>
      {resource.status==='ready'?<><h2>{resource.data.title}</h2><p>{formatDate(resource.data.date)} · {resource.data.place_address}</p></>:resource.status==='loading'?<p role="status">Загружаем мероприятие…</p>:isEventUnavailable(resource.error)?<><h2>Мероприятие недоступно</h2><p>Запись сохранена в вашем аккаунте.</p></>:<><h2>Не удалось загрузить мероприятие</h2><button className="clubs-outline" onClick={retry}>Повторить</button></>}
      <p className="reg-source">{SOURCE_LABELS[item.source]}</p>
      {resource.status==='ready'&&<Link className="clubs-outline club-open" to={`/events/${item.event_id}`} state={{fromRegistrations:true}}>Открыть мероприятие</Link>}
    </div>
  </article>;
}
export function MyRegistrationsPage() {
  const [params,setParams] = useSearchParams();
  const page = parsePage(params.get('page'));
  const load = useCallback((signal: AbortSignal)=>listRegistrations(page, REGISTRATION_PAGE_SIZE, signal), [page]);
  const {resource,retry} = useResource(String(page),load);
  function changePage(next: number) { setParams(next>1?{page:String(next)}:{}); }
  return <>
    <Link className="clubs-back" to="/account">← К аккаунту</Link>
    <section className="clubs-hero"><p className="clubs-kicker">ЛИЧНЫЙ КАБИНЕТ</p><h1>Мои записи</h1><p>Мероприятия, на которые вы записались или отметили интерес.</p></section>
    <div className="reg-list-top"><Link className="clubs-button" to="/account/tickets">Мои билеты</Link><Link className="clubs-outline" to="/events">Каталог мероприятий</Link><button className="clubs-outline" type="button" onClick={retry}>Обновить</button></div>
    {resource.status==='loading'?<Loading text="Загружаем записи…"/>:resource.status==='error'?<ErrorState text={registrationError(resource.error, LIST_ERROR)} retry={retry}/>:<>
      <p className="clubs-results">Записей: {resource.data.total}</p>
      {resource.data.items.length?<div className="clubs-grid">{resource.data.items.map(item=><RegistrationCard key={item.id} item={item}/>)}</div>:<div className="clubs-state"><h2>{resource.data.total?'На этой странице нет записей':'У вас пока нет записей'}</h2><p>{resource.data.total?'Вернитесь к предыдущим страницам.':'Выберите бесплатное мероприятие в каталоге и запишитесь.'}</p><Link className="clubs-button" to="/events">Найти мероприятие</Link></div>}
      {page>pageCount(resource.data.total,resource.data.size)?<button className="clubs-outline" onClick={()=>changePage(pageCount(resource.data.total,resource.data.size))}>К последней странице</button>:<Pagination page={page} pages={pageCount(resource.data.total,resource.data.size)} onChange={changePage}/>}
    </>}
  </>;
}
