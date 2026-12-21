import { useCallback, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { authOrigin } from '../auth/returnPath';
import { useAuth } from '../auth/AuthContext';
import { useResource } from '../clubs/useResource';
import type { EventDetail } from '../events/api';
import { cancelRegistration, getMyRegistration, saveRegistration } from './api';
import type { Registration } from './api';
import { CANCEL_ERROR, CLOSED, LIST_ERROR, LOGIN_REQUIRED, RegistrationApiError, registrationClosed, registrationError, requestBody, SAVE_ERROR, STATUS_LABELS, VISIBILITY_LABELS } from './model';
import type { RegistrationStatus, Visibility } from './model';

function Editor({ event, existing, changed }: {event: EventDetail; existing: Registration | null; changed: (message: string) => void}) {
  const [status, setStatus] = useState<RegistrationStatus>(existing?.status ?? 'going');
  const [visibility, setVisibility] = useState<Visibility>(existing?.visibility ?? 'public');
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const closed = registrationClosed(event);
  const ticket = existing?.source === 'ticket';
  const dirty = !existing || status !== existing.status || visibility !== existing.visibility;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || closed || ticket || !dirty || registrationClosed(event)) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await saveRegistration(event.id, requestBody(status, visibility));
      changed(existing ? 'Изменения сохранены.' : 'Запись сохранена в личном кабинете.');
    } catch (reason) { setError(registrationError(reason, SAVE_ERROR)); }
    finally { lock.current = false; setBusy(false); }
  }
  async function remove() {
    if (lock.current || !existing || ticket || registrationClosed(event)) return;
    lock.current = true; setBusy(true); setError('');
    try { await cancelRegistration(event.id); changed('Запись отменена.'); }
    catch (reason) {
      if (reason instanceof RegistrationApiError && reason.code === 'registration_not_found') changed('Запись уже отменена.');
      else setError(registrationError(reason, CANCEL_ERROR));
    } finally { lock.current = false; setBusy(false); }
  }
  return <>
    {existing && <p className="reg-current"><strong>{STATUS_LABELS[existing.status]}</strong> · {VISIBILITY_LABELS[existing.visibility]}</p>}
    {closed || ticket ? <p className="clubs-muted">{closed ? CLOSED : 'Запись создана покупкой билета. Изменение и отмена здесь недоступны.'}</p> :
      <form className="reg-form" onSubmit={e=>void submit(e)} aria-busy={busy}>
        <fieldset disabled={busy || confirmCancel}><legend>Ваше участие</legend><div className="reg-options">
          {(Object.keys(STATUS_LABELS) as RegistrationStatus[]).map(value=><label key={value} className={status===value?'reg-option selected':'reg-option'}><input type="radio" name="registration-status" checked={status===value} onChange={()=>setStatus(value)}/>{STATUS_LABELS[value]}</label>)}
        </div></fieldset>
        <label className="reg-label">Кто видит вашу запись<select value={visibility} disabled={busy || confirmCancel} onChange={e=>setVisibility(e.target.value as Visibility)}>{(Object.keys(VISIBILITY_LABELS) as Visibility[]).map(value=><option key={value} value={value}>{VISIBILITY_LABELS[value]}</option>)}</select></label>
        <p className="clubs-muted reg-hint">{visibility==='anonymous'?'Имя скрыто от всех, организатор видит запись без персональных данных.':visibility==='friends_only'?'Имя доступно друзьям.':'Ваше участие видно всем.'} Запись сохраняется в вашем аккаунте.</p>
        {error && <p role="alert" className="reg-error">{error}</p>}
        <div className="reg-actions"><button className="clubs-button" type="submit" disabled={busy || !dirty || confirmCancel}>{busy?'Сохраняем…':existing?'Сохранить изменения':'Записаться'}</button>{existing&&!confirmCancel&&<button type="button" className="clubs-outline" disabled={busy} onClick={()=>{setConfirmCancel(true);setError('')}}>Отменить запись</button>}</div>
        {confirmCancel&&<div className="reg-confirm" role="group" aria-label="Подтверждение отмены"><p>Отменить вашу запись на это мероприятие?</p><div className="reg-actions"><button type="button" className="clubs-outline" disabled={busy} onClick={()=>setConfirmCancel(false)}>Оставить запись</button><button type="button" className="reg-danger" disabled={busy} onClick={()=>void remove()}>{busy?'Отменяем…':'Да, отменить'}</button></div></div>}
      </form>}
  </>;
}
function SignedInPanel({event}: {event: EventDetail}) {
  const load = useCallback((signal: AbortSignal)=>getMyRegistration(event.id, signal), [event.id]);
  const {resource, retry} = useResource(event.id, load);
  const [notice,setNotice] = useState('');
  function changed(message: string) {setNotice(message);retry();}
  return <>
    {notice&&<p role="status" className="reg-notice">{notice}</p>}
    {resource.status==='loading'?<p role="status" className="clubs-muted">Проверяем вашу запись…</p>:resource.status==='error'?<div role="alert"><p className="reg-error">{registrationError(resource.error, LIST_ERROR)}</p><button className="clubs-outline" type="button" onClick={retry}>Повторить</button></div>:<Editor key={resource.data?`${resource.data.id}:${resource.data.status}:${resource.data.visibility}`:'new'} event={event} existing={resource.data} changed={changed}/>}
    <Link className="reg-link" to="/account/registrations">Мои записи →</Link>
  </>;
}
export function RegistrationPanel({event}: {event: EventDetail}) {
  const {status} = useAuth();
  const origin = authOrigin(useLocation());
  if (!event.is_free) return null;
  return <section className="club-panel reg-panel" aria-labelledby="reg-title"><h2 id="reg-title">Участие в мероприятии</h2>
    {status==='loading'?<p role="status" className="clubs-muted">Восстанавливаем сессию…</p>:status==='authenticated'?<SignedInPanel key={event.id} event={event}/>:registrationClosed(event)?<p className="clubs-muted">{CLOSED}</p>:<><p className="clubs-muted">{LOGIN_REQUIRED}</p><div className="reg-actions"><Link className="clubs-button" to="/login" state={origin}>Войти</Link><Link className="clubs-outline" to="/register" state={origin}>Создать аккаунт</Link></div><p className="reg-hint clubs-muted">После входа можно выбрать анонимное участие.</p></>}
  </section>;
}
