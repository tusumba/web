import { Glyph } from '../components/Glyph';
import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { listClubs } from './api';
import { catalogSearch, errorMessage, MAX_QUERY, normalizeQuery, pageCount, parsePage } from './model';
import { ClubCover, ErrorState, Loading, Pagination } from './components';
import { useResource } from './useResource';

function SearchForm({ query, onSearch }: { query: string; onSearch: (value: string) => void }) {
  const [draft, setDraft] = useState(query);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSearch(draft);
  }
  return <form className="clubs-search directory-search" role="search" onSubmit={submit}>
    <label className="visually-hidden" htmlFor="club-query">Поиск по названию</label>
    <div className="clubs-search-row">
      <div className="query-box"><Glyph name="search"/><input id="club-query" type="search" maxLength={MAX_QUERY} placeholder="Например, клуб настольных игр" value={draft} onChange={e => setDraft(e.target.value)}/></div>
      <button className="clubs-button" type="submit">Найти</button>
      {(query || draft) && <button className="clubs-outline" type="button" onClick={() => {setDraft(''); onSearch('');}}>Сбросить</button>}
    </div>
  </form>;
}

export function ClubsPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const query = normalizeQuery(params.get('query') ?? '');
  const page = parsePage(params.get('page'));
  const load = useCallback((signal: AbortSignal) => listClubs(query, page, signal), [query, page]);
  const { resource, retry } = useResource(JSON.stringify([query, page]), load);
  const go = (value: string, targetPage = 1) => {
    const next = new URLSearchParams(catalogSearch(value, targetPage));
    if (next.toString() === params.toString()) retry();
    else setParams(next);
  };
  return <>
    <section className="clubs-hero city-hero">
      <h1>Каталог секций</h1>
      <p>Найди компанию для любимого занятия.</p>
    </section>
    <SearchForm key={query} query={query} onSearch={value => go(value)}/>
    {resource.status === 'loading' && <Loading/>}
    {resource.status === 'error' && <ErrorState text={errorMessage(resource.error)} retry={retry}/>}
    {resource.status === 'ready' && (() => {
      const data = resource.data;
      const pages = pageCount(data.total, data.size);
      if (page > pages) return <div className="clubs-state"><h2>Эта страница недоступна</h2><button className="clubs-button" onClick={() => go(query)}>К началу результатов</button></div>;
      if (!data.items.length) return <div className="clubs-state"><h2>{query ? 'Секции не найдены' : 'Пока нет секций'}</h2><p>{query ? 'Попробуй изменить название или сбросить поиск.' : 'Опубликованные секции появятся здесь.'}</p>{query && <button className="clubs-button" onClick={() => go('')}>Показать все секции</button>}</div>;
      return <><div className="clubs-results" role="status"><h2>{query ? 'Результаты поиска' : 'Все секции'}</h2><span>{data.total}</span></div>
        <div className="clubs-grid">{data.items.map(club => <article className="club-card" key={club.id}>
          <ClubCover name={club.name} photo={club.photo_url}/>
          <div className="club-card-body"><h2>{club.name}</h2><p>{club.description}</p><Link className="clubs-outline club-open" to={`/clubs/${encodeURIComponent(club.id)}`} state={{catalog: location.search}}>Открыть секцию <Glyph name="forward"/></Link></div>
        </article>)}</div>
        <Pagination page={page} pages={pages} onChange={p => go(query, p)}/></>;
    })()}
  </>;
}
