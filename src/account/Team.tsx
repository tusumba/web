import { useState } from 'react';
import { roles, type Invite } from './Social';
import { Data, Feedback } from './Shared';
import { allPages, ApiFailure, request, useAction, UserError } from './api';

type Member = { user_id: string; role: keyof typeof roles };
type TeamData = { members: Member[]; invitations: Invite[] };
function RoleOptions() {
  return (
    <>
      {Object.entries(roles)
        .filter(([role]) => role !== 'scanner')
        .map(([role, label]) => (
          <option value={role} key={role}>
            {label}
          </option>
        ))}
    </>
  );
}

export function Team({ id, refresh }: { id: string; refresh: () => void }) {
  const path = 'events/' + id + '/team';
  const { run, busy, error } = useAction();
  const [notice, setNotice] = useState('');
  return (
    <section className="workspace">
      <h2>Команда мероприятия</h2>
      <Feedback error={error} />
      {notice && <p role="status">{notice}</p>}
      <Data<TeamData> path={path}>
        {(data, retry) => (
          <>
            <form
              className="proposal-fields"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                const name = String(fields.get('name')).trim().replace(/^@/, '');
                setNotice('');
                void run(async () => {
                  let recipient;
                  if (name.includes('@')) {
                    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(name)) throw new UserError('Некорректный email.');
                    recipient = { email: name };
                  } else {
                    const users = await allPages<{ id: string; nickname: string }>(
                      'users?query=' + encodeURIComponent(name),
                    );
                    const user = users.find((u) => u.nickname.toLowerCase() === name.toLowerCase());
                    if (!user) throw new UserError('Пользователь не найден.');
                    const member = data.members.find((m) => m.user_id === user.id);
                    if (member)
                      throw new UserError('Пользователь уже состоит в команде. ' + roles[member.role]);
                    recipient = { user_id: user.id };
                  }
                  try {
                    await request(path + '/invitations', 'POST', { ...recipient, role: fields.get('role') });
                  } catch (e) {
                    if (e instanceof ApiFailure && e.detail && Object.hasOwn(roles, e.detail))
                      throw new UserError(e.message + ' ' + roles[e.detail as keyof typeof roles]);
                    throw e;
                  }
                  setNotice('Приглашение отправлено.');
                  retry();
                });
              }}
            >
              <div className="proposal-row">
                <label>
                  Ник или email
                  <input name="name" required minLength={2} maxLength={254} />
                </label>
                <label>
                  Роль
                  <select name="role" defaultValue="editor">
                    <RoleOptions />
                  </select>
                </label>
              </div>
              <button className="clubs-button" disabled={busy}>
                Пригласить в команду
              </button>
            </form>
            {data.members.map((member) => {
              const last =
                member.role === 'owner' && data.members.filter((m) => m.role === 'owner').length === 1;
              const url = path + '/' + member.user_id;
              return (
                <form
                  className="work-row"
                  key={member.user_id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const role = new FormData(e.currentTarget).get('role');
                    void run(async () => {
                      await request(url, 'PATCH', { role });
                      refresh();
                    });
                  }}
                >
                  <span>{member.user_id}</span>
                  {last ? (
                    <span className="club-chip">Единственный владелец</span>
                  ) : (
                    <div className="reg-actions">
                      <select aria-label="Роль участника" name="role" defaultValue={member.role}>
                        {member.role === 'scanner' && (
                          <option value="scanner" disabled>
                            Контролёр
                          </option>
                        )}
                        <RoleOptions />
                      </select>
                      <button disabled={busy} className="clubs-outline">
                        Сохранить роль
                      </button>
                      <button
                        type="button"
                        className="clubs-outline"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm('Удалить участника из команды?'))
                            void run(async () => {
                              await request(url, 'DELETE');
                              refresh();
                            });
                        }}
                      >
                        Удалить
                      </button>
                    </div>
                  )}
                </form>
              );
            })}
            {data.invitations
              .filter((i) => i.status === 'pending')
              .map((i) => (
                <p key={i.id}>
                  Ожидает ответа · {i.invitee_email || i.invitee_user_id} · {roles[i.role]}
                </p>
              ))}
          </>
        )}
      </Data>
    </section>
  );
}
