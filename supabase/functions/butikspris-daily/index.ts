import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { fetchButikspris } from '../_shared/pricing/butiksprisData.ts';
import { canPublishButikspris, isButiksprisDailyHour } from '../_shared/pricing/butikspris.ts';
const bodySchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('daily')}).strict(),
 z.object({action:z.literal('preview')}).strict(),
 z.object({action:z.literal('run_now')}).strict(),
 z.object({action:z.literal('publish'),rows:z.array(z.object({product_id:z.string().uuid(),expected_price:z.number().finite().positive(),expected_current:z.number().finite(),confirmed:z.boolean().default(false)}).strict()).min(1).max(2000)}).strict(),
]);
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async request=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(request.method!=='POST')return json({error:'POST krävs.'},405);
 const cronFailure=authenticateCronRequest(request);
 const isCron=cronFailure===null;
 const client=createClient(Deno.env.get('SUPABASE_URL')??'',Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}});
 let actor:string|null=null;
 let daily=false;
 let runId:string|null=null;
 const started=new Date().toISOString();
 try{
  if(!isCron){
   const token=request.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
   if(!token)return json({error:'Logga in.'},401);
   const {data,error}=await client.auth.getUser(token);
   if(error||!data.user)return json({error:'Logga in.'},401);
   const {data:admin,error:roleError}=await client.rpc('has_role',{_user_id:data.user.id,_role:'admin'});
   if(roleError||admin!==true)return json({error:'Endast administratör.'},403);
   actor=data.user.id;
  }
  const parsed=bodySchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return json({error:parsed.error.flatten()},400);
  const body=parsed.data;
  if(isCron&&body.action!=='daily')return json({error:'Schemaläggaren får bara köra daily.'},403);
  daily=body.action==='daily';
  const runNow=body.action==='run_now';
  if(daily||runNow){
   const {data,error}=await client.from('price_publish_log').insert({target:'kassa',status:'kör',request:{kind:'butikspris_run',started_at:started,actor,trigger:runNow?'kor_nu':'schema'}}).select('id').single();
   if(error)throw error;runId=data.id;
   const {data:setting,error:settingError}=await client.from('system_settings').select('value').eq('key','butikspris_dagspris_aktivt').maybeSingle();
   if(settingError)throw settingError;
   const skipped=runNow?null:setting?.value!==true?'Butikspris ur dagspris är avstängt':!isButiksprisDailyHour()?'Inte 09:30 svensk tid':null;
   if(skipped){
    const summary={kind:'butikspris_run',started_at:started,finished_at:new Date().toISOString(),published:0,skipped,skipped_count:0,stops:0};
    const {error:logError}=await client.from('price_publish_log').update({status:'skipped',request:summary,response:{skipped}}).eq('id',runId);
    if(logError)throw logError;
    return json({skipped,run_id:runId,published:0});
   }
  }
  const built=await fetchButikspris(client);
  if(body.action==='preview')return json({priceListId:built.priceListId,listName:built.listName,date:built.date,rows:built.rows,kategori_ej_kassa:built.kategori_ej_kassa});
  const selected=body.action==='publish'?body.rows.map(input=>{
   const row=built.rows.find(r=>r.product_id===input.product_id);
   if(!row||row.forslag_inkl!==input.expected_price||row.gallande!==input.expected_current)throw new Error('Förslaget ändrades. Läs om innan publicering.');
   if(!canPublishButikspris(row,input.confirmed))throw new Error('Stopp kräver bekräftelse; oförändrade rader publiceras inte.');
   return {...row,confirmed:input.confirmed};
  }):built.rows.filter(r=>canPublishButikspris(r,false,true)).map(row=>({...row,confirmed:false}));
  if(new Set(selected.map(r=>r.product_id)).size!==selected.length)return json({error:'Dubblerad produkt.'},400);
  let result:unknown={published:0};
  if(selected.length){
   const {data,error}=await client.rpc('butikspris_publish',{p_price_list_id:built.priceListId,p_rows:selected,p_actor:daily?null:actor,p_daily:daily});
   if(error)throw error;result=data;
  }
  if(runId){
   const summary={kind:'butikspris_run',trigger:runNow?'kor_nu':'schema',actor,started_at:started,finished_at:new Date().toISOString(),published:selected.length,skipped_count:built.rows.length-selected.length,stops:built.rows.filter(r=>r.status==='stopp').length,kategori_ej_kassa:built.kategori_ej_kassa};
   const {error}=await client.from('price_publish_log').update({status:'ok',request:summary,response:result}).eq('id',runId);
   if(error)throw error;
  }
  return json({published:selected.length,skipped_count:built.rows.length-selected.length,stops:built.rows.filter(r=>r.status==='stopp').length,kategori_ej_kassa:built.kategori_ej_kassa,result,run_id:runId});
 }catch(error){
  const message=error instanceof Error?error.message:typeof error==='object'&&error!==null&&'message' in error?String(error.message):'Körningen misslyckades.';
  if(runId)await client.from('price_publish_log').update({status:'fel',error:message,request:{kind:'butikspris_run',started_at:started,finished_at:new Date().toISOString()}}).eq('id',runId);
  return json({error:message},400);
 }
});
