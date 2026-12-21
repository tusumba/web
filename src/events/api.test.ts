import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEvent, listEvents } from './api';
import { EMPTY_FILTERS, EVENT_UNAVAILABLE } from './model';
const {get} = vi.hoisted(() => ({get: vi.fn()}));
vi.mock('../clubs/api', () => ({eventsApi:{GET:get}}));
const id='11111111-1111-4111-8111-111111111111';
const page={items:[],total:0,page:1,size:12};
beforeEach(() => { get.mockReset(); });
describe('public Events API', () => {
  it('passes search, filters, pagination and repeated status serialization in one request', async () => {
    get.mockResolvedValue({data:page,response:new Response(null,{status:200})});
    const signal=new AbortController().signal;
    await expect(listEvents({...EMPTY_FILTERS,query:'Музыка',price:'paid',statuses:['confirmed','held']},2,signal)).resolves.toEqual(page);
    expect(get).toHaveBeenCalledWith('/v1/events',{params:{query:{query:'Музыка',is_free:false,status:['confirmed','held'],page:2,size:12}},signal,cache:'no-store',querySerializer:{array:{style:'form',explode:true}}});
  });
  it('loads the latest event by id',async () => {const detail={id,title:'Концерт'};get.mockResolvedValue({data:detail,response:new Response(null,{status:200})});await expect(getEvent(id)).resolves.toEqual(detail);expect(get).toHaveBeenCalledWith('/v1/events/{id}',expect.objectContaining({params:{path:{id}},cache:'no-store'}));});
  it('maps 404 to unavailable',async () => {get.mockResolvedValue({response:new Response(null,{status:404})});await expect(getEvent(id)).rejects.toThrow(EVENT_UNAVAILABLE);});
  it('does not treat network/server errors as empty results',async () => {get.mockResolvedValue({response:new Response(null,{status:503})});await expect(listEvents(EMPTY_FILTERS,1)).rejects.toMatchObject({status:503});get.mockRejectedValue(new TypeError('Network'));await expect(listEvents(EMPTY_FILTERS,1)).rejects.toThrow('Network');});
});
