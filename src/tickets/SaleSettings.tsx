import { useData } from '../account/api';
import { formatMoney } from '../moderation/model';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { priceInKopecks } from '../applications/model';
import { ticketingApi } from '../registrations/api';
import type { EventDetail } from '../events/api';
import type { Settings } from './api';

export function SaleSettings({
  event,
  current,
  editable,
  onSaved,
}: {
  event: EventDetail;
  editable: boolean;
  current: Settings | null;
  onSaved: () => void;
}) {
  const stats = useData<{ tickets_sold: number; revenue: { amount: number } }>(
    'events/' + event.id + '/stats/sales',
  );
  const sold = stats.resource.status === 'ready' ? stats.resource.data.tickets_sold : 0;
  const amount = current?.price.amount ?? event.price?.amount;
  const [price, setPrice] = useState(amount == null ? '' : (amount / 100).toFixed(2).replace('.', ','));
  const [quantity, setQuantity] = useState(current ? String(current.quantity) : '');
  const [open, setOpen] = useState(current?.sales_open ?? false);
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (request.current) return;
    const amount = /^0+([,.]0{1,2})?$/.test(price.trim()) ? 0 : priceInKopecks(price);
    if (amount == null || amount > 2147483647) return setIssue('Укажите цену от 0 до 21 474 836,47 ₽.');
    if (!/^\d+$/.test(quantity) || Number(quantity) < 1 || Number(quantity) > 2147483647) {
      return setIssue('Укажите целое положительное количество билетов.');
    }
    if (Number(quantity) < sold) return setIssue('Количество билетов не может быть меньше уже проданного.');
    const controller = new AbortController();
    request.current = controller;
    setIssue('');
    setBusy(true);
    try {
      const { data, error } = await ticketingApi.PUT('/v1/events/{id}/ticket-settings', {
        params: { path: { id: event.id } },
        signal: controller.signal,
        body: { price: { amount, currency: 'RUB' }, quantity: Number(quantity), sales_open: open },
      });
      if (controller.signal.aborted) return;
      if (data) onSaved();
      else setIssue(error?.error?.message || 'Не удалось сохранить настройки билетов.');
    } catch {
      if (!controller.signal.aborted) setIssue('Не удалось сохранить настройки билетов. Попробуйте позже.');
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  return (
    <>
      {stats.resource.status === 'ready' && (
        <p className="reg-notice">
          Продано билетов · {sold} · Выручка · {formatMoney(stats.resource.data.revenue.amount)}
        </p>
      )}
      {stats.resource.status === 'error' && (
        <button className="clubs-outline" onClick={stats.retry}>
          Статистика временно недоступна. Повторить
        </button>
      )}
      {editable && (
        <details className="sale-settings">
          <summary>Настроить продажу билетов</summary>
          <form onSubmit={save} className="proposal-fields">
            <div className="proposal-row">
              <label>
                Цена билета, ₽
                <input
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={busy}
                />
              </label>
              <label>
                Всего билетов
                <input
                  inputMode="numeric"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  disabled={busy}
                />
              </label>
            </div>
            <label className="sale-checkbox">
              <input
                type="checkbox"
                checked={open}
                onChange={(e) => setOpen(e.target.checked)}
                disabled={busy}
              />{' '}
              Открыть продажу
            </label>
            {issue && (
              <p role="alert" className="reg-error">
                {issue}
              </p>
            )}
            <button className="clubs-button" type="submit" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить настройки'}
            </button>
            <button
              type="button"
              className="clubs-outline"
              disabled={busy}
              onClick={(e) => {
                setPrice(amount == null ? '' : (amount / 100).toFixed(2).replace('.', ','));
                setQuantity(current ? String(current.quantity) : '');
                setOpen(current?.sales_open ?? false);
                setIssue('');
                e.currentTarget.closest('details')?.removeAttribute('open');
              }}
            >
              Отмена
            </button>
          </form>
        </details>
      )}
    </>
  );
}
