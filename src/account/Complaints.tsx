import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { authOrigin } from '../auth/returnPath';
import { useAuth } from '../auth/AuthContext';
import { labels, reasons, targetLabel, isId, type Status, type Target } from '../moderation/complaints/model';
import { formatDateTime } from '../moderation/model';
import { Pagination } from '../clubs/components';
import { request, useAction, type Page } from './api';
import { Data, Section, Feedback } from './Shared';

type Complaint = {
  id: string;
  target_type: Target;
  target_id: string;
  reason: keyof typeof reasons;
  comment?: string;
  created_at: string;
  status: Status;
  moderator_comment?: string;
  processed_at?: string;
};

export function Report({ target, id }: { target: Target; id: string }) {
  const [open, setOpen] = useState(false);
  const { status } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { run, busy, error } = useAction();
  if (status !== 'authenticated')
    return (
      <Link className="clubs-outline report-link" to="/login" state={authOrigin(location)}>
        Войти, чтобы пожаловаться
      </Link>
    );
  if (!open)
    return (
      <button className="clubs-outline report-link" onClick={() => setOpen(true)}>
        Пожаловаться
      </button>
    );
  return (
    <form
      className="club-panel proposal-fields workspace"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const comment = String(data.get('comment')).trim();
        void run(async () => {
          const result = await request<Complaint>('complaints', 'POST', {
            target_type: target,
            target_id: id,
            reason: data.get('reason'),
            ...(comment && { comment }),
          });
          navigate('/account/complaints/' + result.id, { state: { created: true } });
        }, 'Не удалось отправить жалобу. Попробуйте позже.');
      }}
    >
      <h2>Пожаловаться</h2>
      <label>
        Причина
        <select required defaultValue="" name="reason">
          <option value="" disabled>
            Выберите причину
          </option>
          {Object.entries(reasons).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Комментарий
        <textarea name="comment" rows={3} maxLength={1000} />
      </label>
      <Feedback error={error} />
      {error && <Link to="/account/complaints">Мои жалобы</Link>}
      <div className="reg-actions">
        <button disabled={busy} className="clubs-button">
          Отправить жалобу
        </button>
        <button disabled={busy} type="button" className="clubs-outline" onClick={() => setOpen(false)}>
          Отмена
        </button>
      </div>
    </form>
  );
}

export function Complaints() {
  const { id } = useParams();
  const { state } = useLocation();
  const [page, setPage] = useState(1);
  const failure = 'Не удалось загрузить статус жалобы. Попробуйте позже.';
  return (
    <Section title="Мои жалобы">
      {id ? (
        <>
          <Link to="/account/complaints">Все жалобы</Link>
          {state?.created && (
            <p className="reg-notice" role="status">
              Жалоба отправлена.
            </p>
          )}
          {isId(id) ? (
            <Data<Complaint> path={'me/complaints/' + id} failure={failure} missing="Жалоба не найдена.">
              {(item) => (
                <article className="club-panel workspace">
                  <span className="club-chip">{labels[item.status]}</span>
                  <h2>{reasons[item.reason]}</h2>
                  <Link className="event-link" to={'/' + item.target_type + 's/' + item.target_id}>
                    {targetLabel(item.target_type)} · {item.target_id}
                  </Link>
                  <p>Отправлена {formatDateTime(item.created_at)}</p>
                  <p className="club-preserve">{item.comment}</p>
                  {item.processed_at && <p>Рассмотрена {formatDateTime(item.processed_at)}</p>}
                  {item.moderator_comment && (
                    <p className="club-preserve">Ответ модератора · {item.moderator_comment}</p>
                  )}
                </article>
              )}
            </Data>
          ) : (
            <p>Жалоба не найдена.</p>
          )}
        </>
      ) : (
        <Data<Page<Complaint>> path={'me/complaints?size=20&page=' + page} failure={failure}>
          {(data) => (
            <>
              {!data.items.length && <p className="clubs-state">У вас пока нет жалоб.</p>}
              {data.items.map((item) => (
                <Link className="club-panel work-row" key={item.id} to={'/account/complaints/' + item.id}>
                  <div>
                    <strong>
                      {targetLabel(item.target_type)} · {reasons[item.reason]}
                    </strong>
                    <p>{formatDateTime(item.created_at)}</p>
                  </div>
                  <span className="club-chip">{labels[item.status]}</span>
                </Link>
              ))}
              <Pagination page={page} pages={Math.ceil(data.total / data.size)} onChange={setPage} />
            </>
          )}
        </Data>
      )}
    </Section>
  );
}
