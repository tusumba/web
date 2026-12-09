import { describe, expect, it } from 'vitest';
import { apiError, findRegistration, registrationClosed, requestBody, todayInNovosibirsk, LOGIN_REQUIRED, SAVE_ERROR } from './model';
import { returnPath } from '../auth/returnPath';

describe('registration',()=>{
  it('uses the server timezone at midnight',()=>expect(todayInNovosibirsk(new Date('2026-12-09T17:01:00Z'))).toBe('2026-12-10'));
  it('allows an event today',()=>expect(registrationClosed({date:'2026-12-09',status:'confirmed'},'2026-12-09')).toBe(false));
  it('blocks past and finished events',()=>{for(const event of [{date:'2026-12-08',status:'confirmed'},{date:'2026-12-09',status:'held'},{date:'2026-12-09',status:'not_held'}])expect(registrationClosed(event,'2026-12-09')).toBe(true)});
  it('sends explicit privacy choice',()=>expect(requestBody('interested','anonymous')).toEqual({status:'interested',visibility:'anonymous'}));
  it('maps authorization and paid/closed/ticket errors',()=>{expect(apiError(401,null,SAVE_ERROR).message).toBe(LOGIN_REQUIRED); for(const code of ['event_is_paid','event_finished','registration_from_ticket'])expect(apiError(409,{error:{code}},SAVE_ERROR).message).not.toBe(SAVE_ERROR);expect(apiError(503,null,SAVE_ERROR).message).toBe(SAVE_ERROR)});
  it('reads past the first page',async()=>{const calls:number[]=[];const item={event_id:'target'};expect(await findRegistration('target',async(page,size)=>{calls.push(page);return{items:page===1?Array.from({length:100},()=>({event_id:'other'})):[item],total:101,page,size}})).toEqual(item);expect(calls).toEqual([1,2])});
  it('returns null on an empty list',async()=>expect(await findRegistration('missing',async(page,size)=>({items:[],total:0,page,size}))).toBeNull());
  it('propagates failed loads, not a false absence',async()=>expect(findRegistration('target',async()=>{throw new Error('network')})).rejects.toThrow('network'));
  it('aborts before loading',async()=>{const c=new AbortController();c.abort();await expect(findRegistration('target',async()=>{throw new Error('unexpected')},c.signal)).rejects.toHaveProperty('name','AbortError')});
  it('rejects inconsistent pagination',async()=>expect(findRegistration('target',async()=>({items:[],total:101,page:1,size:100}))).rejects.toThrow());
  it('preserves local return path and blocks external or auth loops',()=>{expect(returnPath({from:'/events/abc'})).toBe('/events/abc');for(const from of ['//evil.example','https://evil.example','/\\evil.example','/login?x=1','/register'])expect(returnPath({from})).toBe('/account')});
});
