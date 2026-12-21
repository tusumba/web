import { useCallback } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { moderationApi } from '../api/client';
import { ErrorState, Loading, Pagination } from '../clubs/components';
import { PAGE_SIZE, pageCount, parsePage } from '../clubs/model';
import { useResource } from '../clubs/useResource';
import { formatDate } from '../events/model';
import { applicationTitle, formatDateTime, formatMoney, statusLabel } from '../moderation/model';

export function MyApplicationsPage() {
  const [params, setParams] = useSearchParams();
  const page = parsePage(params.get('page'));
  const { state } = useLocation();
  const load = useCallback(async (signal: AbortSignal) => {
    const { data } = await moderationApi.GET('/v1/me/applications', {
      params: { query: { type: 'event', page, size: PAGE_SIZE } }, signal, cache: 'no-store',
    });
    if (!data) throw new Error();
    return data;
  }, [page]);
  const { resource, retry } = useResource(String(page), load);
  return <div className="account-profile proposal-page">
    <Link className="clubs-back" to="/account">← К аккаунту</Link>
    <h1>Мои заявки</h1>
    {state?.created && <p role="status" className="reg-notice">Заявка отправлена на модерацию.</p>}
    <div className="reg-list-top">
      <Link to="/events/new" className="clubs-button">Предложить мероприятие</Link>
      <button className="clubs-outline" onClick={retry}>Обновить</button>
    </div>
    {resource.status === 'loading' && <Loading text="Загружаем заявки…"/>}
    {resource.status === 'error' && <ErrorState text="Не удалось загрузить заявки" retry={retry}/>}
    {resource.status === 'ready' && <>
      {!resource.data.items.length && <div className="clubs-state">Заявок на этой странице пока нет.</div>}
      {resource.data.items.map(item => <article key={item.id} className="club-panel proposal-card">
        <div className="reg-tags">
          <span className={'proposal-status ' + item.status}>{statusLabel(item.status)}</span>
          <span className="reg-hint">Подана {formatDateTime(item.created_at)}</span>
        </div>
        <h2>{applicationTitle(item)}</h2>
        {item.event && <>
          <p>{formatDate(item.event.date)} · {item.event.place_address}</p>
          <p className="club-preserve">{item.event.description}</p>
          <p>{item.event.is_free ? 'Бесплатно' : item.event.price && formatMoney(item.event.price.amount)}</p>
        </>}
        {item.moderator_comment && <p className="club-preserve"><strong>Комментарий модератора</strong><br/>{item.moderator_comment}</p>}
        {item.status === 'approved' && item.result_object_id &&
          <Link className="clubs-outline" to={'/events/' + encodeURIComponent(item.result_object_id)}>Открыть мероприятие</Link>}
      </article>)}
      <Pagination page={page} pages={pageCount(resource.data.total, resource.data.size)}
        onChange={next => setParams(next > 1 ? { page: String(next) } : {})}/>
    </>}
  </div>;
}
