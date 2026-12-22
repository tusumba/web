import { Organizer } from '../account/Club';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { moderationApi } from '../api/client';
import { todayInNovosibirsk } from '../registrations/model';
import { initialDraft, prepare, serverIssues, type Draft, type Issues } from './model';

export function NewEventPage() {
  const [club,setClub] = useState('');
  const [form, setForm] = useState(initialDraft);
  const [errors, setErrors] = useState<Issues>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const navigate = useNavigate();
  useEffect(() => () => request.current?.abort(), []);

  function update(key: keyof Draft, value: string | boolean) {
    setForm(old => ({ ...old, [key]: value }));
    setErrors(old => ({ ...old, [key === 'paid' ? 'price' : key]: undefined }));
    setMessage('');
  }
  function showErrors(issues: Issues) {
    setErrors(issues);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
  }
  function field(key: Exclude<keyof Draft, 'paid'>) {
    return {
      name: key, id: 'proposal-' + key, value: form[key], required: true,
      'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? key + '-error' : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(key, event.target.value),
    };
  }
  function issue(key: keyof Draft) {
    return errors[key] && <span id={key + '-error'} className="proposal-error">{errors[key]}</span>;
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (request.current) return;
    setMessage('');
    const { errors, body } = prepare(form);
    if (!body) return showErrors(errors);
    if (club) body.club_id = club;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const { data, response, error } = await moderationApi.POST('/v1/applications', { body, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (data?.id && response.status === 201) {
        navigate('/account/applications', { replace: true, state: { created: data.id } });
      } else if (response.status === 409) {
        setMessage('Заявка с таким названием и датой уже на проверке.');
      } else if (response.status === 422) {
        showErrors(serverIssues(error?.error?.details));
        setMessage('Проверьте поля заявки и попробуйте ещё раз.');
      } else if (response.status === 403) {
        setMessage(club ? 'У вас нет прав на выбранную секцию.' : 'Недостаточно прав для подачи заявки.');
      } else {
        setMessage('Сервис заявок временно недоступен. Попробуйте позже.');
      }
    } catch {
      if (!controller.signal.aborted) setMessage('Не удалось получить ответ. Проверьте «Мои заявки» перед повторной отправкой.');
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  return <div className="account-profile proposal-page">
    <Link className="clubs-back" to="/events">← К мероприятиям</Link>
    <h1>Предложить мероприятие</h1>
    <p>После одобрения модератором мероприятие появится в каталоге.</p>
    <form className="club-panel" noValidate onSubmit={submit} ref={formRef}>
      <fieldset disabled={busy} className="proposal-fields">
        <Organizer value={club} change={setClub}/>
        <label>Название<input {...field('title')} maxLength={255} placeholder="Например, вечер настольных игр"/>{issue('title')}</label>
        <label>Описание<textarea {...field('description')} maxLength={1000} rows={4} placeholder="Расскажите о программе, участниках и условиях входа"/>{issue('description')}</label>
        <div className="proposal-row">
          <label>Дата мероприятия<input {...field('date')} type="date" min={todayInNovosibirsk()}/>{issue('date')}</label>
          <label>Место проведения<input {...field('place_address')} maxLength={500} placeholder="Площадка или адрес"/>{issue('place_address')}</label>
        </div>
        <fieldset className="proposal-access">
          <legend>Участие</legend>
          <div className="reg-options">
            {[false, true].map(paid => <label key={String(paid)} className={'reg-option' + (paid === form.paid ? ' selected' : '')}>
              <input type="radio" name="participation" checked={paid === form.paid} onChange={() => update('paid', paid)}/>
              {paid ? 'Платное' : 'Бесплатное'}
            </label>)}
          </div>
        </fieldset>
        {form.paid && <div>
          <label>Цена билета, ₽<input {...field('price')} inputMode="decimal" maxLength={13} placeholder="350,00"/>{issue('price')}</label>
          <p className="reg-hint">После одобрения укажите количество билетов и откройте продажу в карточке мероприятия.</p>
        </div>}
        {message && <p role="alert" className="reg-error">{message}</p>}
        <div className="reg-actions">
          <button type="submit" className="clubs-button">{busy ? 'Отправляем…' : 'Отправить на модерацию'}</button>
          <Link className="clubs-outline" to="/account/applications">Мои заявки</Link>
        </div>
      </fieldset>
    </form>
  </div>;
}
