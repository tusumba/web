import { moderationApi } from '../../api/client';
import type { components } from '../../api/generated/moderation';
import { apiError, queryFor } from './model';
import type { Filters } from './model';
export type Complaint = components['schemas']['ModeratorComplaint'];
export type ComplaintPage = components['schemas']['ModeratorComplaintPage'];
export type DecisionBody = components['schemas']['ComplaintDecisionRequest'];
export async function listComplaints(filters:Filters, signal?:AbortSignal):Promise<ComplaintPage> {
  const {data,error,response} = await moderationApi.GET('/v1/moderation/complaints', {params:{query:queryFor(filters)},signal,cache:'no-store',querySerializer:{array:{style:'form',explode:true}}});
  if (!response.ok || !data) throw apiError(response.status,error,'list'); return data;
}
export async function getComplaint(id:string,signal?:AbortSignal):Promise<Complaint> {
  const {data,error,response}=await moderationApi.GET('/v1/moderation/complaints/{id}',{params:{path:{id}},signal,cache:'no-store'});
  if (!response.ok || !data) throw apiError(response.status,error,'detail');return data;
}
export async function decideComplaint(id:string,body:DecisionBody):Promise<Complaint> {
  const {data,error,response}=await moderationApi.POST('/v1/moderation/complaints/{id}/decision',{params:{path:{id}},body});
  if (!response.ok || !data) throw apiError(response.status,error,'decision');return data;
}
