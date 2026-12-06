import { effectiveCost, type CostSource } from './effectiveCost.ts';
import { resolveVatRate, type VatRateRow } from './vatRates.ts';
export type ButiksprisStatus = 'nytt' | 'andring' | 'oforandrat' | 'stopp' | 'saknar_kostnad';
export type ButiksprisSource = CostSource | 'rek_butik';
export type PriceProduct = { id:string; sku:string; name:string; category:string; unit:string; active:boolean|null; cost_price:number; day_price:number; day_price_lots:number; day_price_updated_at:string|null; retail_suggested:number|null };
export type PriceItem = { product_id:string; price_inc_vat:number; vat_category:string; valid_from:string };
export type TgRule = { id:string; stage:string; scope_type:string; category:string|null; method:string; value:number; active:boolean; valid_from:string; updated_at:string };
export type MarginTarget = { region:string; applies_to:string; target_pct:number };
export type ButiksprisRow = {
 product_id:string; sku:string; namn:string; kategori:string; enhet:string; kostnadsbas:number; kalla:ButiksprisSource; antal_partier:number; day_price_updated_at:string|null;
 tg:number; moms:number; pris_exkl:number|null; orundat_inkl:number|null; forslag_inkl:number|null; gallande:number; forandring:number|null; status:ButiksprisStatus; vat_category:string; orsak:ButiksprisOrsak|null;
};
export type ButiksprisOrsak = 'ingen_kostnad' | 'platshallarkostnad';
/** A cost basis below this is itself a placeholder (e.g. reservpris 1 kr) and must never produce a price. */
export const MIN_KOSTNADSBAS = 10;
export function roundButikspris(price:number):number {
 if (!Number.isFinite(price)||price<0) throw new Error('Ogiltigt pris.');
 const h=Math.floor(price/100);
 return [h*100+49,h*100+79,h*100+98,(h+1)*100+49].find(p=>p>=price) ?? (h+1)*100+49;
}
export function categoryTg(category:string,rules:TgRule[],targets:MarginTarget[],date:string) {
 const rule=rules.filter(r=>r.active&&r.stage==='butik_tg'&&r.scope_type==='category'&&r.category===category&&r.method==='margin_pct'&&r.valid_from<=date).sort((a,b)=>b.valid_from.localeCompare(a.valid_from)||b.updated_at.localeCompare(a.updated_at)||a.id.localeCompare(b.id))[0];
 const target=targets.find(t=>t.region==='vast'&&t.applies_to==='butik');
 const value=Number(rule?.value??target?.target_pct);
 if(!Number.isFinite(value)||value<0||value>=100) throw new Error(`Ogiltig eller saknad TG för ${category}.`);
 return {value,source:rule?'regel':'marginalmal',ruleId:rule?.id??null};
}
export function calcButikspris(products:PriceProduct[],items:PriceItem[],rules:TgRule[],targets:MarginTarget[],vat:VatRateRow[],date:string):ButiksprisRow[] {
 const latest=new Map<string,PriceItem>();
 for(const item of [...items].sort((a,b)=>b.valid_from.localeCompare(a.valid_from))) if(!latest.has(item.product_id))latest.set(item.product_id,item);
 const vats=vat.filter(v=>(!v.valid_from||v.valid_from<=date)&&(!v.valid_to||v.valid_to>=date));
 const rows:ButiksprisRow[]=[];
 for(const p of products){
  const item=latest.get(p.id);
  if(p.active!==true||!item)continue;
  const current=Number(item.price_inc_vat);
  const recommended=p.unit==='st'&&current<=1&&Number(p.retail_suggested)>1;
  if(p.unit!=='kg'&&!recommended)continue;
  const cost=effectiveCost(p);
  const tg=categoryTg(p.category,rules,targets,date).value;
  const moms=resolveVatRate(vats,'fsab-se',p.category,'SEK');
  const orsak:ButiksprisOrsak|null=recommended?null:cost.value<=0?'ingen_kostnad':cost.value<MIN_KOSTNADSBAS?'platshallarkostnad':null;
  const ex=recommended?Number(p.retail_suggested)/(1+moms/100):orsak?null:cost.value/(1-tg/100);
  const raw=ex==null?null:ex*(1+moms/100);
  const proposal=recommended?Number(p.retail_suggested):raw==null?null:roundButikspris(raw);
  const change=proposal==null||current===0?null:(proposal-current)/current*100;
  const status:ButiksprisStatus=proposal==null?'saknar_kostnad':current<=1?'nytt':proposal===current?'oforandrat':Math.abs(change??0)>30?'stopp':'andring';
  rows.push({product_id:p.id,sku:p.sku,namn:p.name,kategori:p.category,enhet:p.unit,kostnadsbas:cost.value,kalla:recommended?'rek_butik':cost.source,
   antal_partier:cost.lots,day_price_updated_at:p.day_price_updated_at,tg,moms,pris_exkl:ex,orundat_inkl:raw,forslag_inkl:proposal,gallande:current,forandring:change,status,vat_category:item.vat_category,orsak});
 }
 return rows.sort((a,b)=>a.kategori.localeCompare(b.kategori,'sv')||a.namn.localeCompare(b.namn,'sv')||a.sku.localeCompare(b.sku));
}
export function canPublishButikspris(row:ButiksprisRow,confirmed=false,daily=false) {
 return row.forslag_inkl!=null&&row.forslag_inkl>1&&row.status!=='saknar_kostnad'&&row.status!=='oforandrat'&&
  (row.status!=='stopp'||confirmed)&&(!daily||(row.kalla==='day_price'&&(row.status==='nytt'||row.status==='andring')));
}
export function stockholmPriceDate(now=new Date()) { return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(now); }
export function isButiksprisDailyHour(now=new Date()) { return Number(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',hour:'2-digit',hour12:false}).format(now))===9; }
/** S1g: a category missing from sumup_catalog_categories counts as not in the POS. */
export function splitPosCategories<T extends {category:string|null}>(products:T[],categories:{category:string;in_pos:boolean}[]) {
 const inPos=new Set(categories.filter(c=>c.in_pos).map(c=>c.category));
 return {products:products.filter(p=>inPos.has(p.category??'')),outside:products.filter(p=>!inPos.has(p.category??''))};
}
