import { Glyph } from '../components/Glyph';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorState, Loading, Pagination } from '../clubs/components';
import { pageCount, parsePage } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { getPeople, updateFriendship, type Action, type Person, type View } from './api';
import './friends.css';

const titles = { friends: 'Мои друзья', incoming: 'Входящие', outgoing: 'Исходящие', search: 'Результаты поиска' };
const empty = {
  friends: 'В списке пока нет друзей.', incoming: 'Входящих заявок нет.',
  outgoing: 'Вы пока не отправляли заявок.', search: 'Никого не нашли. Проверьте ник или введите его часть.',
};
const success = { send: 'Заявка отправлена', accept: 'Теперь вы друзья', decline: 'Заявка отклонена' };
const actions = { send: 'Добавить в друзья', accept: 'Принять', decline: 'Отклонить' };
const choices = { send: ['send'], decide: ['accept', 'decline'] } as const;
const base = '/account/friends';

function url(view: View, query = '', page = 1) {
  const params = new URLSearchParams();
  if (view === 'search') params.set('query', query);
  else if (view !== 'friends') params.set('tab', view);
  if (page > 1) params.set('page', String(page));
  return params.size ? base + '?' + params : base;
}

function SearchForm({ query, search }: { query: string; search: (value: string) => void }) {
  const [draft, setDraft] = useState(query);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(query);
    setInvalid(false);
  }, [query]);
  function update(text: string) {
    setDraft(text);
    setInvalid(false);
    if (!text && query) search('');
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = draft.trim();
    if (!value && query) return search('');
    if (value.length < 2) { setInvalid(true); return; }
    setDraft(value);
    search(value);
  }
  return <form role="search" className="friends-search clubs-search" onSubmit={submit}>
    <label className="visually-hidden" htmlFor="friend-nickname">Найти по нику</label>
    <div className="clubs-search-row">
      <div className="query-box"><Glyph name="search"/><input id="friend-nickname" type="search" autoComplete="off" maxLength={32} placeholder="Найти по нику"
        aria-invalid={invalid} aria-describedby={invalid ? 'friend-error' : undefined}
        value={draft} onChange={event => update(event.target.value)}/></div>
      <button className="clubs-button">Найти</button>
      {query && <Link className="clubs-outline" to={base}>Сбросить</Link>}
    </div>
    {invalid && <p className="friends-error" role="alert" id="friend-error">Введите хотя бы два символа ника.</p>}
  </form>;
}

export function FriendsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const tab = params.get('tab');
  const value = params.get('query')?.trim() ?? '';
  const query = value.length >= 2 && value.length <= 32 ? value : '';
  const view: View = query ? 'search' : tab === 'incoming' || tab === 'outgoing' ? tab : 'friends';
  const page = parsePage(params.get('page'));
  const key = url(view, query, page);
  const load = useCallback((signal: AbortSignal) => getPeople(view, query, page, signal), [view, query, page]);
  const { resource, retry } = useResource(key, load);
  const submitting = useRef(false);
  const [pending, setPending] = useState<{ id: string; action: Action }>();
  const [notice, setNotice] = useState<{ key: string; message: string; error?: boolean }>();

  function go(next: string) {
    setNotice(undefined);
    if (next === key) retry();
    else navigate(next);
  }

  async function act(person: Person, action: Action) {
    if (submitting.current) return;
    submitting.current = true;
    setPending({ id: person.key, action });
    setNotice(undefined);
    try {
      const { data, response, error } = await updateFriendship(person, action);
      if (data) {
        setNotice({ key, message: success[action] + ' · ' + person.user.nickname });
      } else if (response.status === 409 || response.status === 404) {
        setNotice({ key, message: 'Данные изменились. ' + (error?.error?.message || (response.status === 404 ? 'Заявка не найдена.' : action==='send'?'Проверьте актуальный список.':'Заявка уже обработана.')), error: true });
      } else {
        throw new Error();
      }
      retry();
    } catch {
      setNotice({ key, message: 'Не удалось сохранить изменение. Попробуйте ещё раз.', error: true });
    } finally {
      submitting.current = false;
      setPending(undefined);
    }
  }

  const data = resource.status === 'ready' ? resource.data : null;
  const pages = data ? pageCount(data.total, data.size) : 1;
  if (data && page > pages) return <Navigate replace to={url(view, query, pages)}/>;
  return <div className="friends-page">
    <h1>Друзья</h1>
    <SearchForm query={query} search={text => go(text ? url('search', text) : base)}/>
    <nav className="friends-tabs" aria-label="Друзья и заявки">
      {(['friends', 'incoming', 'outgoing'] as const).map(item =>
        <Link key={item} to={url(item)} aria-current={item === view ? 'page' : undefined}
          onClick={() => {
            setNotice(undefined);
            if (item === view && page === 1) retry();
          }}>{titles[item]}</Link>)}
    </nav>
    {notice?.key === key && <p className={notice.error ? 'friends-error' : 'friends-ok'}
      role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    {resource.status === 'loading' && <Loading text="Загружаем список…"/>}
    {resource.status === 'error' && <ErrorState retry={retry}
      text={view === 'friends' ? 'Не удалось загрузить друзей' : view === 'search' ? 'Не удалось выполнить поиск' : 'Не удалось загрузить заявки'}/>}
    {data && <section className="club-panel">
      <h2>{titles[view]} <span className="friends-count">{data.total}</span></h2>
      {!data.items.length ? <p className="clubs-muted">{empty[view]}</p> :
        <ul className="account-friends">
          {data.items.map(person => <li key={person.key}>
            <div className="friend-who">
              <span className="friend-avatar" aria-hidden="true">{person.user.nickname[0]?.toUpperCase()}</span>
              <div><strong>{person.user.nickname}</strong>
                {person.caption && <span className="friend-caption">{person.caption}</span>}
                {person.sentAt && <span className="friend-caption">{new Date(person.sentAt).toLocaleString('ru-RU')}</span>}</div>
            </div>
            {person.action && <div className="friend-actions">
              {choices[person.action].map(action => <button key={action} className={action === 'decline' ? 'clubs-outline' : 'clubs-button'}
                disabled={!!pending} onClick={() => void act(person, action)}>
                {pending?.id === person.key && pending.action === action ? 'Сохраняем…' : actions[action]}
              </button>)}
            </div>}
          </li>)}
        </ul>}
      <Pagination page={page} pages={pages} onChange={number => go(url(view, query, number))}/>
    </section>}
  </div>;
}
