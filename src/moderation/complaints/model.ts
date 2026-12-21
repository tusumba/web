export const STATUSES = ['new', 'extra_check', 'true', 'false'] as const;
export type Status = typeof STATUSES[number];
export type Decision = 'confirm' | 'reject' | 'extra_check';
export type Filter = 'pending' | 'all' | Status;
export type Target = 'event' | 'club';
export const PAGE_SIZE = 20;
export const ROOT = '/moderation/complaints';
export const labels: Record<Status,string> = {new:'Новая',extra_check:'Доп. проверка',true:'Подтверждена',false:'Отклонена'};
export const decisionLabels: Record<Decision,string> = {confirm:'Подтвердить жалобу',reject:'Отклонить жалобу',extra_check:'На дополнительную проверку'};
export const reasons = {fraud:'Мошенничество',misleading_info:'Недостоверная информация',offensive:'Оскорбительное содержание',prohibited_content:'Нарушение правил платформы',spam:'Спам или реклама',other:'Другое'} as const;
export const isId = (id: string) => /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
export const targetLabel = (t: Target) => t === 'event' ? 'Мероприятие' : 'Секция';
export function actions(status: Status): Decision[] { return status === 'new' ? ['confirm','reject','extra_check'] : status === 'extra_check' ? ['confirm','reject'] : []; }
export function decisionBody(status: Status, decision: Decision, comment: string) {
  if (!actions(status).includes(decision)) throw new Error('Решение недоступно для текущего статуса.');
  const trimmed = comment.trim();
  if (trimmed.length > 1000) throw new Error('Комментарий должен быть не длиннее 1000 символов.');
  return {decision, ...(trimmed ? {comment:trimmed} : {})};
}
export function readFilters(search: string) {
  const p = new URLSearchParams(search); const f = p.get('filter'); const t = p.get('type'); const id = p.get('target_id') || ''; const raw = p.get('page') || '';
  const filter: Filter = f === 'all' || STATUSES.some(s => s === f) ? f as Filter : 'pending';
  const type: Target | 'all' = t === 'event' || t === 'club' ? t : 'all';
  const page = /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) && Number(raw) > 0 ? Number(raw) : 1;
  return {filter, type, targetId: isId(id) ? id : '', page};
}
export type Filters = ReturnType<typeof readFilters>;
export function searchFor(f: Filters) {
  const p = new URLSearchParams(); if (f.filter !== 'pending') p.set('filter', f.filter); if (f.type !== 'all') p.set('type',f.type); if (f.targetId) p.set('target_id',f.targetId); if (f.page > 1) p.set('page',String(f.page)); return p.toString() ? '?'+p.toString() : '';
}
export function queryFor(f: Filters) {
  const status: Status[] = f.filter === 'pending' ? ['new','extra_check'] : f.filter === 'all' ? [...STATUSES] : [f.filter];
  return {status, ...(f.type !== 'all' ? {target_type:f.type} : {}), ...(f.targetId ? {target_id:f.targetId} : {}), page:f.page,size:PAGE_SIZE};
}
export function lastPage(total:number,size:number){return Math.max(1,Math.ceil(total/Math.max(1,size)));}
export function noticeFor(d: Decision) {return d === 'confirm' ? 'Жалоба подтверждена.' : d === 'reject' ? 'Жалоба отклонена.' : 'Жалоба отправлена на дополнительную проверку.';}
export class ComplaintError extends Error {constructor(readonly status:number,message:string){super(message);this.name='ComplaintError';}}
export function apiError(status:number, value:unknown, operation:'list'|'detail'|'decision') {
  const e = (value as {error?:{code?:unknown;message?:unknown}} | null)?.error;
  const fallback = operation === 'decision' ? 'Не удалось сохранить решение. Попробуйте позже.' : 'Не удалось загрузить жалобы. Попробуйте позже.';
  const message = status === 401 ? 'Сессия недействительна. Войдите заново.' : status === 403 ? 'У вас нет прав модератора.' : status === 409 ? 'Жалоба уже обработана или её статус изменился.' : status === 404 ? (e?.code === 'complaint_not_found' ? 'Жалоба не найдена.' : 'Жалоба или маршрут сервиса недоступны.') : status === 422 && typeof e?.message === 'string' ? e.message : fallback;
  return new ComplaintError(status,message);
}
