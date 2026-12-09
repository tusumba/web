import {describe,it,expect} from 'vitest';
import {initialFilters,readFilters,searchFor,queryFor,historyLink,validate,decisionLabel,pageCount,localToIso,isoToLocal,apiError} from './model';
const id='11111111-1111-4111-8111-111111111111';
const moderator='22222222-2222-4222-8222-222222222222';
describe('moderation log',()=>{
 it('loads all entries by default',()=>expect(queryFor(initialFilters)).toEqual({page:1,size:20}));
 it('combines all filters and preserves them in URL',()=>{const f={...initialFilters,action:'complaint' as const,decision:'confirmed' as const,objectId:id,moderatorId:moderator,from:'2026-12-01T00:00:00Z',to:'2026-12-10T00:00:00Z',page:2};expect(readFilters(searchFor(f))).toEqual(f);expect(queryFor(f)).toEqual({action_type:'complaint',decision:'confirmed',object_id:id,moderator_id:moderator,from:f.from,to:f.to,page:2,size:20});});
 it('links to complaint ID, not event ID',()=>expect(historyLink('complaint',id)).toBe('/moderation/log?action_type=complaint&object_id='+id));
 it('links to application history',()=>expect(historyLink('application',id)).toContain('action_type=application'));
 it('rejects invalid object UUID',()=>expect(validate({...initialFilters,objectId:'invalid'})).not.toBe(''));
 it('rejects invalid moderator UUID',()=>expect(validate({...initialFilters,moderatorId:'invalid'})).not.toBe(''));
 it('rejects invalid and reversed times',()=>{expect(validate({...initialFilters,from:'x'})).not.toBe('');expect(validate({...initialFilters,from:'2026-12-10T00:00:00Z',to:'2026-12-01T00:00:00Z'})).not.toBe('');});
 it('round-trips local time',()=>expect(isoToLocal(localToIso('2026-12-09T12:30'))).toBe('2026-12-09T12:30'));
 it('ignores unknown enums and invalid page',()=>expect(readFilters('?action_type=bad&decision=bad&page=-5')).toEqual(initialFilters));
 it('distinguishes rejection types',()=>{expect(decisionLabel('complaint','rejected')).toBe('Жалоба отклонена');expect(decisionLabel('application','rejected')).toBe('Заявка отклонена');});
 it('handles empty pagination and last page',()=>{expect(pageCount(0,20)).toBe(1);expect(pageCount(21,20)).toBe(2);});
 it('distinguishes missing entry and denied access',()=>{expect(apiError(404,{error:{code:'log_entry_not_found'}},true).message).toBe('Запись журнала не найдена.');expect(apiError(403,null).status).toBe(403);});
});
