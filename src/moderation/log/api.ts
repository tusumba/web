import { moderationApi } from '../../api/client';
import type { components } from '../../api/generated/moderation';
import { apiError, queryFor } from './model';
import type { Filters } from './model';
export type LogEntry=components['schemas']['ModerationLogEntry'];
export type LogPageData=components['schemas']['ModerationLogPage'];
export type LogDetail=components['schemas']['ModerationLogEntryDetail'];
export async function listLog(f:Filters,signal?:AbortSignal):Promise<LogPageData>{const {data,error,response}=await moderationApi.GET('/v1/moderation/log',{params:{query:queryFor(f)},signal,cache:'no-store'});if(!response.ok||!data)throw apiError(response.status,error);return data;}
export async function getLog(id:string,signal?:AbortSignal):Promise<LogDetail>{const {data,error,response}=await moderationApi.GET('/v1/moderation/log/{id}',{params:{path:{id}},signal,cache:'no-store'});if(!response.ok||!data)throw apiError(response.status,error,true);return data;}
