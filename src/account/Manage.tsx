import { useState } from 'react';
import type { EventDetail } from '../events/api';
import { STATUS_LABELS } from '../events/model';
import { Pagination } from '../clubs/components';
import { prepare } from '../applications/model';
import { todayInNovosibirsk } from '../registrations/model';
import { request, useAction, UserError, type Page } from './api';
import { Feedback, Data } from './Shared';
import { Team } from './Team';

export function Photo({ path, exists, refresh }: { path: string; exists: boolean; refresh: () => void }) {
  const { busy, run, error } = useAction();
  return (
    <form
      className="proposal-fields"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const file = form.get('file');
        void run(async () => {
          if (
            !(file instanceof File) ||
            !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
            !file.size ||
            file.size > 5242880
          )
            throw new UserError('Файл не соответствует требованиям.');
          await request(path + '/photo', 'PUT', form);
          refresh();
        });
      }}
    >
      <label>
        Фото · JPEG, PNG или WebP до 5 МБ
        <input type="file" name="file" required accept="image/jpeg,image/png,image/webp" />
      </label>
      <div className="reg-actions">
        <button disabled={busy} className="clubs-outline">
          Загрузить фото
        </button>
        {exists && (
          <button
            type="button"
            disabled={busy}
            className="clubs-outline"
            onClick={() => {
              if (window.confirm('Удалить фото?'))
                void run(async () => {
                  await request(path + '/photo', 'DELETE');
                  refresh();
                });
            }}
          >
            Удалить фото
          </button>
        )}
      </div>
      <Feedback error={error} />
    </form>
  );
}

type Participant = {
  registration_id: string;
  user_id: string | null;
  source: string;
  visibility: string;
  status: string;
};
function Participants({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  return (
    <Data<Page<Participant>>
      path={'events/' + id + '/participants?size=20&page=' + page}
      failure="Не удалось загрузить список участников. Попробуйте позже."
    >
      {(data) => (
        <>
          <h2>Участники · {data.total}</h2>
          {!data.total && <p>Пока никто не записался.</p>}
          {data.items.map((p) => (
            <div key={p.registration_id} className="work-row">
              {p.visibility === 'anonymous' || !p.user_id ? 'Анонимный участник' : p.user_id}
              <span className="club-chip">
                {p.source === 'ticket'
                  ? 'Куплен билет'
                  : p.status === 'going'
                    ? 'Бесплатная запись'
                    : 'Интересно'}
              </span>
            </div>
          ))}
          <Pagination page={page} pages={Math.ceil(data.total / data.size)} onChange={setPage} />
        </>
      )}
    </Data>
  );
}

export function Manage({ event, refresh }: { event: EventDetail; refresh: () => void }) {
  const [tab, setTab] = useState('');
  const [paid, setPaid] = useState(!event.is_free);
  const { busy, error, run } = useAction();
  const role = event.my_role;
  if (!role || role === 'scanner') return null;
  const path = 'events/' + event.id;
  return (
    <section className="club-panel workspace">
      <h2>Управление мероприятием</h2>
      <div className="reg-actions">
        {[
          'Редактировать',
          'Фото',
          ...(role !== 'editor' ? ['Участники'] : []),
          ...(role === 'owner' ? ['Команда'] : []),
        ].map((label) => (
          <button
            className={tab === label ? 'clubs-button' : 'clubs-outline'}
            key={label}
            onClick={() => {
              setPaid(!event.is_free);
              setTab(tab === label ? '' : label);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'Редактировать' && (
        <form
          className="proposal-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const field = (key: string) => String(f.get(key) ?? '');
            void run(async () => {
              const result = prepare({
                title: field('title'),
                description: field('description'),
                date: field('date'),
                place_address: field('place'),
                paid,
                price: field('price'),
              });
              if (!result.body) throw new UserError(Object.values(result.errors).join(' '));
              await request(path, 'PATCH', { ...result.body.event, status: field('status') });
              refresh();
            });
          }}
        >
          <label>
            Название
            <input name="title" defaultValue={event.title} required maxLength={255} />
          </label>
          <label>
            Описание
            <textarea
              rows={4}
              name="description"
              defaultValue={event.description}
              required
              maxLength={1000}
            />
          </label>
          <div className="proposal-row">
            <label>
              Дата
              <input type="date" name="date" required min={todayInNovosibirsk()} defaultValue={event.date} />
            </label>
            <label>
              Место проведения
              <input name="place" defaultValue={event.place_address} required maxLength={500} />
            </label>
          </div>
          <label>
            Статус
            <select name="status" defaultValue={event.status}>
              {Object.entries(STATUS_LABELS).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> Платное
            мероприятие
          </label>
          {paid && (
            <label>
              Цена в каталоге, ₽
              <input
                name="price"
                inputMode="decimal"
                required
                defaultValue={event.price ? event.price.amount / 100 : ''}
              />
            </label>
          )}
          <Feedback error={error} />
          <div className="reg-actions">
            <button className="clubs-button" disabled={busy}>
              Сохранить изменения
            </button>
            <button
              type="button"
              className="clubs-outline"
              onClick={() => {
                setPaid(!event.is_free);
                setTab('');
              }}
            >
              Отмена
            </button>
          </div>
        </form>
      )}
      {tab === 'Фото' && <Photo path={path} exists={!!event.photo_url} refresh={refresh} />}
      {tab === 'Участники' && <Participants id={event.id} />}
      {tab === 'Команда' && <Team id={event.id} refresh={refresh} />}
    </section>
  );
}
