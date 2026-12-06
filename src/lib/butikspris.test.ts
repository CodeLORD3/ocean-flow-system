import {describe,it,expect} from 'vitest';
import {calcButikspris,roundButikspris,canPublishButikspris,categoryTg,isButiksprisDailyHour,type PriceProduct} from './butikspris';
const p:PriceProduct={id:'p',sku:'FI-001',name:'Fisk',category:'Fisk',unit:'kg',active:true,cost_price:100,day_price:0,day_price_lots:0,day_price_updated_at:null,retail_suggested:10};
const items=[{product_id:'p',price_inc_vat:1,vat_category:'food',valid_from:'2026-12-01'}];
const targets=[{region:'vast',applies_to:'butik',target_pct:45}];
const vat=[{legal_entity_id:null,category:'*',rate:6}];
const calc=(product=p,price=1)=>calcButikspris([product],[{...items[0],price_inc_vat:price}],[],targets,vat,'2026-12-06')[0];
describe('Butikspris ur dagspris',()=>{
 it.each([[215,249],[249,249],[250,279],[280,298],[298,298],[299,349],[40,49],[1000,1049]])('avrundar %s till %s',(input,expected)=>expect(roundButikspris(input)).toBe(expected));
 it('kostnad 100, TG 45, moms 6 ger 192,73 och 198',()=>{const row=calc();expect(row.pris_exkl).toBeCloseTo(181.8181818);expect(row.orundat_inkl).toBeCloseTo(192.7272727);expect(row.forslag_inkl).toBe(198);expect(row.status).toBe('nytt');});
 it('stopp först när absolut förändring överstiger 30 procent',()=>{expect(calc(p,100).status).toBe('stopp');expect(calc(p,160).status).toBe('andring');expect(calc(p,198).status).toBe('oforandrat');expect(canPublishButikspris(calc(p,100))).toBe(false);expect(canPublishButikspris(calc(p,100),true)).toBe(true);});
 it('dagspris bara med aktiva partier annars reservpris',()=>{expect(calc({...p,day_price:50,day_price_lots:2}).kostnadsbas).toBe(50);expect(calc({...p,day_price:50,day_price_lots:0}).kostnadsbas).toBe(100);expect(calc({...p,day_price:50,day_price_lots:2}).kalla).toBe('day_price');});
 it('saknad kostnad ger inget förslag',()=>{const row=calc({...p,cost_price:0});expect(row.status).toBe('saknar_kostnad');expect(row.forslag_inkl).toBeNull();expect(canPublishButikspris(row)).toBe(false);});
 it('styckvara bara rekommenderat butikspris utan avrundning',()=>{const row=calc({...p,unit:'st',retail_suggested:12.34});expect(row.forslag_inkl).toBe(12.34);expect(row.kalla).toBe('rek_butik');expect(calcButikspris([{...p,unit:'st'}],[{...items[0],price_inc_vat:10}],[],targets,vat,'2026-12-06')).toEqual([]);});
 it('kategori-TG prioriteras före västs marginalmål',()=>{const rule={id:'r',stage:'butik_tg',scope_type:'category',category:'Fisk',method:'margin_pct',value:50,active:true,valid_from:'2026-01-01',updated_at:'2026-12-01'};expect(categoryTg('Fisk',[rule],targets,'2026-12-06').value).toBe(50);expect(categoryTg('Annat',[rule],targets,'2026-12-06').value).toBe(45);});
 it('senaste listpris används och inaktiva utesluts',()=>{const row=calcButikspris([p],[...items,{...items[0],price_inc_vat:198,valid_from:'2026-12-05'}],[],targets,vat,'2026-12-06')[0];expect(row.status).toBe('oforandrat');expect(calcButikspris([{...p,active:false}],items,[],targets,vat,'2026-12-06')).toEqual([]);});
 it('daglig körning utesluter reservpris, rek_butik, stopp och oförändrat',()=>{expect(canPublishButikspris(calc(),false,true)).toBe(false);expect(canPublishButikspris(calc({...p,day_price:100,day_price_lots:1}),false,true)).toBe(true);expect(canPublishButikspris(calc({...p,day_price:100,day_price_lots:1},100),true,true)).toBe(false);expect(canPublishButikspris(calc({...p,day_price:100,day_price_lots:1},198),false,true)).toBe(false);});
 it('05-timmeskontroll täcker svensk sommar och vinter',()=>{expect(isButiksprisDailyHour(new Date('2026-12-06T04:10:00Z'))).toBe(true);expect(isButiksprisDailyHour(new Date('2026-07-06T03:10:00Z'))).toBe(true);expect(isButiksprisDailyHour(new Date('2026-12-06T03:10:00Z'))).toBe(false);});
});
