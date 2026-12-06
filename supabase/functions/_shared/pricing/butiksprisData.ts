import { calcButikspris, splitPosCategories, stockholmPriceDate } from './butikspris.ts';
// Structural client interface keeps this reader usable with browser and Deno clients.
export async function readPricePages<T>(read:(a:number,b:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>):Promise<T[]> {
 const rows:T[]=[];
 for(let a=0;;a+=500){const {data,error}=await read(a,a+499);if(error)throw new Error(error.message);rows.push(...(data??[]));if((data?.length??0)<500)return rows;}
}
// The client comes from the existing runtime; credentials are never accepted from requests.
export async function fetchButikspris(client:any,now=new Date()) {
 const date=stockholmPriceDate(now);
 const {data:lists,error}=await client.from('pos_price_lists').select('id,name').eq('country_code','SE').eq('is_active',true).order('created_at',{ascending:false}).order('id').limit(1);
 if(error)throw error;const list=lists?.[0];if(!list)throw new Error('Aktiv svensk prislista saknas.');
 const [allProducts,items,rules,targets,vat,categories]=await Promise.all([
  readPricePages<any>((a,b)=>client.from('products').select('id,sku,name,category,unit,active,cost_price,day_price,day_price_lots,day_price_updated_at,retail_suggested').eq('active',true).order('id').range(a,b)),
  readPricePages<any>((a,b)=>client.from('pos_price_list_items').select('product_id,price_inc_vat,vat_category,valid_from').eq('price_list_id',list.id).lte('valid_from',now.toISOString()).order('product_id').order('valid_from',{ascending:false}).range(a,b)),
  readPricePages<any>((a,b)=>client.from('pricing_rules').select('id,stage,scope_type,category,method,value,active,valid_from,updated_at').eq('stage','butik_tg').order('id').range(a,b)),
  readPricePages<any>((a,b)=>client.from('margin_targets').select('region,applies_to,target_pct').eq('region','vast').eq('applies_to','butik').order('id').range(a,b)),
  readPricePages<any>((a,b)=>client.from('vat_rates').select('legal_entity_id,category,rate,valid_from,valid_to').order('valid_from',{ascending:false}).order('id').range(a,b)),
  readPricePages<any>((a,b)=>client.from('sumup_catalog_categories').select('category,in_pos').order('category').range(a,b)),
 ]);
 // S1g: only POS-assortment categories get proposals; the rest are counted as kategori_ej_kassa. No price row is deleted.
 const {products,outside}=splitPosCategories(allProducts,categories);
 const kategori_ej_kassa=calcButikspris(outside,items,rules,targets,vat,date).length;
 return {priceListId:list.id as string,listName:list.name as string,date,rows:calcButikspris(products,items,rules,targets,vat,date),kategori_ej_kassa,products,items,rules,targets,vat};
}
