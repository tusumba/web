import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ClubCover, ErrorState, Loading, Pagination } from '../clubs/components';
import { eventPrice, pageCount } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { listEvents } from './api';
import { EMPTY_FILTERS, EVENT_LOAD_ERROR, STATUS_LABELS, eventSearch, filterError, formatDate, hasFilters, readFilters } from './model';
import type { EventStatus, Filters } from './model';

function FilterForm({ filters, apply }: {filters: Filters; apply: (filters: Filters) => void}) {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(Boolean(filterError(filters)));
  const count = [draft.price, draft.dateFrom, draft.dateTo, draft.place.trim(), ...draft.statuses].filter(Boolean).length;
  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft(previous => ({...previous, [key]: value})); setError('');
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const message = filterError(draft);
    setError(message);
    setExpanded(Boolean(message));
    if (!message) apply(draft);
  }
  function toggle(status: EventStatus, checked: boolean) {
    update('statuses', checked ? [...draft.statuses, status] : draft.statuses.filter(s => s !== status));
  }
  return <form className="clubs-search event-filters" onSubmit={submit} role="search" noValidate>
    <label htmlFor="event-query">Поиск по названию</label>
    <div className="clubs-search-row"><input id="event-query" type="search" placeholder="Например, концерт" maxLength={100} value={draft.query} onChange={e => update('query', e.target.value)}/>
      {(draft.query || filters.query) && <button className="clubs-outline" type="button" onClick={() => {
        setDraft({...filters, query: ''}); setError(''); apply({...filters, query: ''});
      }}>Очистить поиск</button>}
    </div>
    <button className="clubs-outline event-toggle" type="button" aria-expanded={expanded} aria-controls="event-options"
      onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Скрыть фильтры' : 'Фильтры'}{count > 0 && ' (' + count + ')'}
      <span aria-hidden="true">{expanded ? '−' : '+'}</span>
    </button>
    <div id="event-options" className={expanded ? 'event-options open' : 'event-options'}>
      <div className="event-filter-grid">
        <div><label htmlFor="event-price">Стоимость</label><select id="event-price" value={draft.price} onChange={e => update('price', e.target.value as Filters['price'])}><option value="">Любая</option><option value="free">Бесплатные</option><option value="paid">Платные</option></select></div>
        <div><label htmlFor="event-from">Дата с</label><input id="event-from" type="date" value={draft.dateFrom} onChange={e => update('dateFrom', e.target.value)}/></div>
        <div><label htmlFor="event-to">Дата по</label><input id="event-to" type="date" value={draft.dateTo} onChange={e => update('dateTo', e.target.value)}/></div>
        <div><label htmlFor="event-place">Место проведения</label><input id="event-place" placeholder="Адрес или название" maxLength={200} value={draft.place} onChange={e => update('place', e.target.value)}/></div>
      </div>
      <fieldset className="event-statuses"><legend>Статус мероприятия</legend>{(Object.keys(STATUS_LABELS) as EventStatus[]).map(status => <label key={status}><input type="checkbox" checked={draft.statuses.includes(status)} onChange={e => toggle(status, e.target.checked)}/>{STATUS_LABELS[status]}</label>)}</fieldset>
      <p className="event-hint">Без начальной даты сервер показывает мероприятия с сегодняшнего дня.</p>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="event-actions"><button className="clubs-button" type="submit">Найти мероприятия</button><button className="clubs-outline" type="button" onClick={() => {setDraft(EMPTY_FILTERS); setExpanded(false); setError(''); apply(EMPTY_FILTERS);}}>Сбросить всё</button></div>
  </form>;
}
export function EventCatalogPage() {
  const [params, setParams] = useSearchParams(); const location = useLocation();
  const key = params.toString(); const { filters, page } = readFilters(params);
  const invalid = filterError(filters);
  const load = useCallback((signal: AbortSignal) => {
    const parsed = readFilters(new URLSearchParams(key));
    if (filterError(parsed.filters)) return Promise.reject(new Error('Некорректный диапазон дат'));
    return listEvents(parsed.filters, parsed.page, signal);
  }, [key]);
  const { resource, retry } = useResource(key, load);
  function go(next: Filters, targetPage = 1) { const p = eventSearch(next, targetPage); if (p.toString() === key) retry(); else setParams(p); }
  return <>
    <section className="clubs-hero event-catalog-hero">
      <div><p className="clubs-kicker">ОТКРОЙ НОВОЕ</p><h1>Каталог мероприятий</h1>
        <p>Найди события по интересам, времени и месту.</p></div>
      <Link className="clubs-button" to="/events/new">Предложить мероприятие</Link>
    </section>
    <FilterForm key={eventSearch(filters).toString()} filters={filters} apply={next => go(next)}/>
    {invalid ? <div className="clubs-state" role="alert"><h2>{invalid}</h2><button className="clubs-button" onClick={() => go(EMPTY_FILTERS)}>Сбросить фильтры</button></div> : <>
      {resource.status === 'loading' && <Loading text="Загружаем мероприятия…"/>}
      {resource.status === 'error' && <ErrorState text={EVENT_LOAD_ERROR} retry={retry}/>}
      {resource.status === 'ready' && (() => {
        const data = resource.data; const pages = pageCount(data.total, data.size);
        if (page > pages) return <div className="clubs-state"><h2>Эта страница недоступна</h2><button className="clubs-button" onClick={() => go(filters)}>К началу результатов</button></div>;
        if (!data.items.length) return <div className="clubs-state"><h2>{hasFilters(filters) ? 'Мероприятия не найдены' : 'Пока нет мероприятий'}</h2><p>{hasFilters(filters) ? 'Измени условия поиска или сбрось фильтры.' : 'Опубликованные мероприятия появятся здесь.'}</p>{hasFilters(filters) && <button className="clubs-button" onClick={() => go(EMPTY_FILTERS)}>Показать все мероприятия</button>}</div>;
        return <><div className="clubs-results" role="status">Найдено: {data.total}</div><div className="clubs-grid">{data.items.map(event => <article className="club-card" key={event.id}>
          <ClubCover name={event.title} photo={event.photo_url}/><div className="club-card-body event-card-body"><div className="event-chips"><span className="club-chip">{eventPrice(event)}</span><span className="event-status">{STATUS_LABELS[event.status]}</span></div><h2>{event.title}</h2><p>{formatDate(event.date)}</p><p>{event.place_address}</p><Link className="clubs-outline club-open" to={`/events/${encodeURIComponent(event.id)}`} state={{eventCatalog: location.search}}>Подробнее <span aria-hidden="true">→</span></Link></div>
        </article>)}</div><Pagination page={page} pages={pages} onChange={p => go(filters,p)}/></>;
      })()}
    </>}
  </>;
}
