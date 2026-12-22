import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { type ClubDetail, type ClubCard } from '../clubs/api';
import { useResource } from '../clubs/useResource';
import { formatMoney } from '../moderation/model';
import { Data, Section, Feedback } from './Shared';
import { Photo } from './Manage';
import { allPages, request, useAction, UserError } from './api';

async function owned(signal: AbortSignal) {
  const clubs = await allPages<ClubCard>('clubs', signal);
  const mine: ClubDetail[] = [];
  for (let i = 0; i < clubs.length; i += 5) {
    const group = await Promise.all(
      clubs.slice(i, i + 5).map((c) => request<ClubDetail>('clubs/' + c.id, 'GET', undefined, signal)),
    );
    mine.push(...group.filter((c) => c.is_admin));
  }
  return mine;
}
export function Organizer({ value, change }: { value: string; change: (id: string) => void }) {
  const { resource, retry } = useResource('owned', owned);
  return (
    <div className="workspace">
      <label>
        Организатор
        <select value={value} onChange={(e) => change(e.target.value)}>
          <option value="">От своего имени</option>
          {resource.status === 'ready' &&
            resource.data.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      </label>
      {resource.status === 'loading' && <small>Загружаем ваши секции…</small>}
      {resource.status === 'error' && (
        <button type="button" className="clubs-back" onClick={retry}>
          Загрузить мои секции повторно
        </button>
      )}
    </div>
  );
}

function ClubForm({ club, done, saved }: { club?: ClubDetail; saved?: () => void; done: () => void }) {
  const navigate = useNavigate();
  const { busy, run, error } = useAction();
  const [channels, setChannels] = useState<string[][]>(
    Object.entries(club?.contacts ?? {}).concat([['', '']]),
  );
  return (
    <form
      className="proposal-fields"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const field = (key: string) => String(form.get(key)).trim();
        void run(async () => {
          const entries = channels.map((pair) => pair.map((v) => v.trim())).filter(([k, v]) => k || v);
          if (entries.some(([k, v]) => !k || !v) || new Set(entries.map(([k]) => k)).size !== entries.length)
            throw new UserError('Укажите разные каналы связи и заполните адреса.');
          const body = {
            name: field('name'),
            description: field('description'),
            meeting_place: field('place'),
            schedule: field('schedule'),
            contacts: Object.fromEntries(entries),
          };
          if (!body.name || !body.description) throw new UserError('Заполните обязательные поля.');
          if (club) {
            await request('clubs/' + club.id, 'PATCH', body);
            saved?.();
          } else {
            const created = await request<{ id: string }>('applications', 'POST', {
              type: 'club_page',
              club_page: body,
            });
            navigate('/account/applications?type=club_page', {
              replace: true,
              state: { created: created.id },
            });
          }
        });
      }}
    >
      <label>
        Название секции
        <input required name="name" defaultValue={club?.name} maxLength={255} />
      </label>
      <label>
        Описание
        <textarea required rows={4} name="description" defaultValue={club?.description} maxLength={1000} />
      </label>
      <div className="proposal-row">
        <label>
          Место встреч
          <input name="place" defaultValue={club?.meeting_place ?? ''} maxLength={500} />
        </label>
        <label>
          Расписание
          <input name="schedule" defaultValue={club?.schedule ?? ''} maxLength={1000} />
        </label>
      </div>
      {channels.map((pair, i) => (
        <div className="proposal-row" key={i}>
          {pair.map((text, j) => (
            <label key={j}>
              {j ? 'Адрес или номер' : 'Канал связи'}
              <input
                value={text}
                placeholder={j ? '@название' : 'Telegram'}
                onChange={(e) =>
                  setChannels(
                    channels.map((row, n) =>
                      n === i ? row.map((v, k) => (k === j ? e.target.value : v)) : row,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
      ))}
      <button className="clubs-outline" type="button" onClick={() => setChannels([...channels, ['', '']])}>
        Добавить контакт
      </button>
      <Feedback error={error} />
      <div className="reg-actions">
        <button disabled={busy} className="clubs-button">
          {club ? 'Сохранить изменения' : 'Отправить на модерацию'}
        </button>
        <button type="button" disabled={busy} className="clubs-outline" onClick={done}>
          Отмена
        </button>
      </div>
    </form>
  );
}
export function NewClub() {
  const navigate = useNavigate();
  return (
    <Section title="Создать секцию">
      <div className="club-panel">
        <ClubForm done={() => navigate('/account/applications?type=club_page')} />
      </div>
    </Section>
  );
}

type Stats = {
  events_total: number;
  participants_total?: number;
  tickets_sold_total?: number;
  revenue_total?: { amount: number };
  partial: boolean;
  events: {
    event_id: string;
    title: string;
    participants?: number;
    is_free: boolean;
    tickets_sold?: number;
    revenue?: { amount: number };
  }[];
};
export function ClubAdmin({ club, refresh }: { club: ClubDetail; refresh: () => void }) {
  const [tab, setTab] = useState('');
  return (
    <section className="club-panel workspace">
      <h2>Управление секцией</h2>
      <div className="reg-actions">
        {['Редактировать', 'Фото', 'Статистика'].map((label) => (
          <button
            key={label}
            className={tab === label ? 'clubs-button' : 'clubs-outline'}
            onClick={() => setTab(tab === label ? '' : label)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'Редактировать' && (
        <ClubForm saved={refresh} club={club} done={() => setTab('')} key={club.version_no} />
      )}
      {tab === 'Фото' && <Photo exists={!!club.photo_url} path={'clubs/' + club.id} refresh={refresh} />}
      {tab === 'Статистика' && (
        <Data<Stats> path={'clubs/' + club.id + '/stats'} failure="Статистика секции временно недоступна.">
          {(s) => (
            <>
              {s.partial && <p role="status">Часть данных временно недоступна.</p>}
              {!s.events_total ? (
                <p>У секции пока нет событий.</p>
              ) : (
                <>
                  <strong>
                    Мероприятий · {s.events_total} · Участников · {s.participants_total ?? '—'}
                  </strong>
                  {s.events.some((e) => !e.is_free) && (
                    <p>
                      Продано билетов · {s.tickets_sold_total ?? '—'} · Выручка ·{' '}
                      {s.revenue_total ? formatMoney(s.revenue_total.amount) : '—'}
                    </p>
                  )}
                  {s.events.map((e) => (
                    <div key={e.event_id} className="work-row">
                      <Link className="event-link" to={'/events/' + e.event_id}>
                        {e.title}
                      </Link>
                      <span>Участников · {e.participants ?? '—'}</span>
                      {!e.is_free && (
                        <span>
                          Билетов · {e.tickets_sold ?? '—'} ·{' '}
                          {e.revenue ? formatMoney(e.revenue.amount) : '—'}
                        </span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </Data>
      )}
    </section>
  );
}
