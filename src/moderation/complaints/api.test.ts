import { beforeEach,describe,expect,it,vi } from 'vitest';
const {get,post}=vi.hoisted(()=>({get:vi.fn(),post:vi.fn()}));
vi.mock('../../api/client',()=>({moderationApi:{GET:get,POST:post}}));
import { listComplaints,getComplaint,decideComplaint } from './api';
import { readFilters } from './model';
const id='11111111-2222-3333-4444-555555555555';
const fixture={id,target_type:'event',target_id:id,target_version_id:id,author_user_id:id,reason:'spam',status:'new',created_at:'2026-12-01T10:00:00Z'};
describe('Moderation API wrapper',()=>{
 beforeEach(()=>{get.mockReset();post.mockReset();});
 it('requests both unresolved statuses and fresh data',async()=>{get.mockResolvedValue({data:{items:[fixture],total:1,page:1,size:20},response:new Response(null,{status:200})});await listComplaints(readFilters(''));expect(get).toHaveBeenCalledWith('/v1/moderation/complaints',expect.objectContaining({cache:'no-store',params:{query:{status:['new','extra_check'],page:1,size:20}}}));});
 it('loads historical snapshot from complaint endpoint',async()=>{const data={...fixture,target_snapshot:{version_id:id,version_no:1,title:'Старый текст'}};get.mockResolvedValue({data,response:new Response(null,{status:200})});expect(await getComplaint(id)).toEqual(data);expect(get).toHaveBeenCalledWith('/v1/moderation/complaints/{id}',expect.objectContaining({params:{path:{id}}}));});
 it('posts confirm decision',async()=>{post.mockResolvedValue({data:{...fixture,status:'true'},response:new Response(null,{status:200})});expect((await decideComplaint(id,{decision:'confirm'})).status).toBe('true');expect(post).toHaveBeenCalledWith('/v1/moderation/complaints/{id}/decision',{params:{path:{id}},body:{decision:'confirm'}});});
 it('reports conflict without faking success',async()=>{post.mockResolvedValue({response:new Response(null,{status:409}),error:{error:{code:'complaint_already_processed'}}});await expect(decideComplaint(id,{decision:'reject'})).rejects.toMatchObject({status:409});});
});
