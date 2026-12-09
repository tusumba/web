import { useCallback, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useResource } from '../../clubs/useResource';
import { formatDateTime } from '../model';
import { listComplaints } from './api';
import { labels,reasons,targetLabel,readFilters,searchFor,ROOT,lastPage } from './model';
import type { Filter,Filters } from './model';
export function ComplaintsQueuePage(){
  const location=useLocation(); const navigate=useNavigate();
  const f=useMemo(()=>readFilters(location.search),[location.search]);
  const load=useCallback((signal:AbortSignal)=>listComplaints(f,signal),[f]);
  const {resource,retry}=useResource(location.search,load);
  const pages=resource.status==='ready'?lastPage(resource.data.total,resource.data.size):null;
  useEffect(()=>{if(pages!==null&&f.page>pages)navigate(ROOT+searchFor({...f,page:pages}),{replace:true,state:location.state});},[pages,f,navigate,location.state]);
  function update(patch:Partial<Filters>){navigate(ROOT+searchFor({...f,...patch}));}
  const notice=(location.state as {notice?:unknown}|null)?.notice;
  return <div className="mod-page"><div className="mod-page-top"><div><span className="mod-kicker">БЕЗОПАСНОСТЬ СООБЩЕСТВА</span><h1>Очередь жалоб</h1><p className="mod-muted">Нерассмотренные жалобы, старые первыми.</p></div><button className="mod-outline-button" onClick={retry}>Обновить</button></div>
    {typeof notice==='string'&&<div className="mod-notice" role="status">{notice} Очередь обновляется по данным сервера.</div>}
    <section className="mod-surface mod-filter-row" aria-label="Фильтры жалоб"><label>Статус<select value={f.filter} onChange={e=>update({filter:e.target.value as Filter,page:1})}><option value="pending">Ожидают решения</option><option value="all">Все статусы</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>Объект<select value={f.type} onChange={e=>update({type:e.target.value as Filters['type'],page:1})}><option value="all">Все объекты</option><option value="event">Мероприятия</option><option value="club">Секции</option></select></label>{f.targetId&&<div className="complaint-target-filter"><span>Объект: {f.targetId}</span><button className="mod-outline-button" onClick={()=>update({targetId:'',page:1})}>Сбросить объект</button></div>}</section>
    {resource.status==='loading'||(pages!==null&&f.page>pages)?<div className="mod-surface mod-state" role="status">Загружаем жалобы…</div>:resource.status==='error'?<div className="mod-surface mod-state" role="alert"><h2>Не удалось загрузить очередь</h2><p>{resource.error instanceof Error?resource.error.message:'Попробуйте позже.'}</p><button className="mod-action" onClick={retry}>Повторить</button></div>:resource.data.items.length===0?<div className="mod-surface mod-state"><h2>Жалоб не найдено</h2><p>Для выбранных фильтров нет жалоб.</p><button className="mod-outline-button" onClick={()=>navigate(ROOT)}>Сбросить фильтры</button></div>:<section className="mod-surface mod-list" aria-label="Жалобы"><div className="mod-list-heading"><strong>Жалобы ({resource.data.total})</strong><span>Страница {f.page}</span></div>{resource.data.items.map(c=><Link className="mod-list-item" to={`${ROOT}/${c.id}`} state={{queue:searchFor(f)}} key={c.id}><div className="mod-avatar" aria-hidden="true">!</div><div className="mod-row-content"><div className="mod-row-title">{reasons[c.reason]}</div><div className="mod-row-caption">{targetLabel(c.target_type)} · {c.target_id} · {formatDateTime(c.created_at)}</div></div><span className={`mod-badge complaint-${c.status}`}>{labels[c.status]}</span><span className="mod-row-arrow" aria-hidden="true">›</span></Link>)}<nav className="mod-pagination" aria-label="Страницы жалоб"><button className="mod-outline-button" disabled={f.page<=1} onClick={()=>update({page:f.page-1})}>← Назад</button><span>Страница {f.page} из {pages}</span><button className="mod-outline-button" disabled={f.page>=(pages??1)} onClick={()=>update({page:f.page+1})}>Далее →</button></nav></section>}
  </div>;
}
