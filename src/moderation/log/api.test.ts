import {beforeEach,describe,it,expect,vi} from 'vitest';
import {initialFilters} from './model';
const {get}=vi.hoisted(()=>({get:vi.fn()}));
vi.mock('../../api/client',()=>({moderationApi:{GET:get}}));
import {listLog,getLog} from './api';
const id='11111111-1111-4111-8111-111111111111';
describe('journal transport',()=>{
 beforeEach(() => { get.mockReset(); });
 it('requests filtered list without cached response',async()=>{const data={items:[],total:0,page:1,size:20};get.mockResolvedValue({data,response:{ok:true,status:200}});expect(await listLog({...initialFilters,action:'complaint',objectId:id,decision:'confirmed'})).toEqual(data);expect(get).toHaveBeenCalledWith('/v1/moderation/log',{params:{query:{action_type:'complaint',object_id:id,decision:'confirmed',page:1,size:20}},signal:undefined,cache:'no-store'});});
 it('requests details by journal entry id',async()=>{const data={id};get.mockResolvedValue({data,response:{ok:true,status:200}});expect(await getLog(id)).toEqual(data);expect(get).toHaveBeenCalledWith('/v1/moderation/log/{id}',{params:{path:{id}},signal:undefined,cache:'no-store'});});
 it('does not send invalid filters',async()=>{await expect(listLog({...initialFilters,objectId:'bad'})).rejects.toThrow('UUID');expect(get).not.toHaveBeenCalled();});
 it('handles 403 and 404',async()=>{get.mockResolvedValue({error:{error:{code:'log_entry_not_found'}},response:{ok:false,status:404}});await expect(getLog(id)).rejects.toMatchObject({status:404});get.mockResolvedValue({response:{ok:false,status:403}});await expect(listLog(initialFilters)).rejects.toMatchObject({status:403});});
});
