export const ROOT = '/moderation/log';
export const PAGE_SIZE = 20;
export const actionLabels = {application:'Заявка', complaint:'Жалоба'} as const;
export const decisionLabels = {approved:'Заявка одобрена', rejected:'Отклонено', confirmed:'Жалоба подтверждена', extra_check:'Дополнительная проверка'} as const;
export type Action = keyof typeof actionLabels;
export type Decision = keyof typeof decisionLabels;
export type Filters = {action:Action|'',decision:Decision|'',moderatorId:string,objectId:string,from:string,to:string,page:number};
export const initialFilters:Filters = {action:'',decision:'',moderatorId:'',objectId:'',from:'',to:'',page:1};
export const isId = (id:string) => /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
export function readFilters(search:string):Filters {
  const p=new URLSearchParams(search); const a=p.get('action_type')??''; const d=p.get('decision')??''; const n=p.get('page')??'';
  return {action:Object.hasOwn(actionLabels,a)?a as Action:'',decision:Object.hasOwn(decisionLabels,d)?d as Decision:'',moderatorId:p.get('moderator_id')??'',objectId:p.get('object_id')??'',from:p.get('from')??'',to:p.get('to')??'',page:/^\d+$/.test(n)&&Number.isSafeInteger(Number(n))&&Number(n)>0?Number(n):1};
}
// URL stores absolute instants. datetime-local inputs use the user's local timezone.
export function localToIso(value:string):string { if(!value) return ''; const d=new Date(value); if(!Number.isFinite(d.getTime())) throw new Error('Некорректная дата или время.'); return d.toISOString(); }
export function isoToLocal(value:string):string { if(!value)return '';const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';const pad=(n:number)=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
export function validate(f:Filters):string {if(f.moderatorId&&!isId(f.moderatorId))return 'Введите корректный UUID модератора.';if(f.objectId&&!isId(f.objectId))return 'Введите корректный UUID заявки или жалобы.';if([f.from,f.to].some(v=>v&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))))return 'Введите корректные границы времени.';if(f.from&&f.to&&Date.parse(f.from)>=Date.parse(f.to))return 'Начало периода должно быть раньше окончания.';return '';}
export function queryFor(f:Filters){const error=validate(f);if(error)throw new Error(error);return {...(f.action?{action_type:f.action}:{}),...(f.decision?{decision:f.decision}:{}),...(f.moderatorId?{moderator_id:f.moderatorId}:{}),...(f.objectId?{object_id:f.objectId}:{}),...(f.from?{from:f.from}:{}),...(f.to?{to:f.to}:{}),page:f.page,size:PAGE_SIZE};}
export function searchFor(f:Filters){const p=new URLSearchParams();const entries=[['action_type',f.action],['decision',f.decision],['moderator_id',f.moderatorId],['object_id',f.objectId],['from',f.from],['to',f.to]];for(const [k,v] of entries)if(v)p.set(k,v);if(f.page>1)p.set('page',String(f.page));return p.size?'?'+p.toString():'';}
export function historyLink(action:Action,id:string){return ROOT+searchFor({...initialFilters,action,objectId:id});}
export function pageCount(total:number,size:number){return Math.max(1,Math.ceil(total/Math.max(1,size)));}
export function decisionLabel(action:Action,decision:Decision){return decision==='rejected'?(action==='complaint'?'Жалоба отклонена':'Заявка отклонена'):decisionLabels[decision];}
export class LogError extends Error{constructor(readonly status:number,message:string){super(message);this.name='LogError';}}
export function apiError(status:number,value:unknown,detail=false){const e=(value as {error?:{code?:unknown;message?:unknown}}|null)?.error;return new LogError(status,status===401?'Сессия истекла. Войдите заново.':status===403?'У вас нет прав модератора.':status===404?(e?.code==='log_entry_not_found'?'Запись журнала не найдена.':'Запись или маршрут журнала недоступны.'):status===422&&typeof e?.message==='string'?e.message:detail?'Не удалось открыть детали действия. Попробуйте позже.':'Не удалось загрузить журнал. Попробуйте позже.');}
