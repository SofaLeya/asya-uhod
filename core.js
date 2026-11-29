/* Асина локальная модель данных. Старые ключи ananas:* остаются на месте. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.AsyaCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION=2, prefix='ananas:', day=/^ananas:\d{4}-\d{2}-\d{2}$/;
const clone=x=>JSON.parse(JSON.stringify(x));
function parse(raw,fallback){if(raw==null)return fallback;try{return JSON.parse(raw)}catch{return fallback}}
function snapshot(store){const out={};for(let i=0;i<store.length;i++){const k=store.key(i);if(k&&k.startsWith(prefix)&&k!=='ananas:lastBackup')out[k]=store.getItem(k)}return out}
function validBackup(j){if(!j||j.app!=='asya-uhod'||![1,2].includes(j.v)||!j.data||typeof j.data!=='object'||Array.isArray(j.data))throw Error('Неверный формат копии');const data={};for(const [k,v] of Object.entries(j.data)){if(!k.startsWith(prefix)||typeof v!=='string')throw Error('Недопустимый ключ или значение');if(k==='ananas:cfg'||k==='ananas:products'||k==='ananas:prod'||k.startsWith('ananas:diary:')||day.test(k)){const p=parse(v,null);if(!p||typeof p!=='object'||(k==='ananas:products'?!Array.isArray(p):Array.isArray(p)))throw Error('Повреждённые данные: '+k)}data[k]=v}return data}
function splitProducts(value){return String(value||'').split(/\s*,\s*/).map(s=>s.replace(/\s+на\s+(лоб|нос|щёки|подбородок|всё лицо|лицо).*/i,'').trim()).filter(Boolean)}
function keyFor(name){return name.toLocaleLowerCase('ru').replace(/\s+/g,' ').trim()}
function productId(name){let h=2166136261;for(const c of keyFor(name)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return 'p'+(h>>>0).toString(36)}
function category(step){const s=(step.name+' '+(step.zone||'')).toLowerCase();if(/spf/.test(s))return 'SPF';if(/сыворот/.test(s))return 'Сыворотка';if(/умы|мицел|wash/.test(s))return 'Очищение';if(/азелаин/.test(s))return 'Азелаиновая кислота';if(/глаз|век|eye/.test(s))return 'Для глаз';if(/крем/.test(s))return 'Крем';return 'Другое'}
function migrate(store,defaults){const old=Number(store.getItem('ananas:schemaVersion')||0);if(old>=VERSION){const cfg=parse(store.getItem('ananas:cfg'),null),products=parse(store.getItem('ananas:products'),null);if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||!Array.isArray(products))throw Error('Повреждённые данные: миграция остановлена');return {changed:false,products}}
 const snap=snapshot(store), cfg=parse(store.getItem('ananas:cfg'),null);if(store.getItem('ananas:cfg')&&!cfg)throw Error('Повреждённые настройки: миграция остановлена');
 const existing=parse(store.getItem('ananas:products'),store.getItem('ananas:products')?null:[]);if(!Array.isArray(existing))throw Error('Повреждённая косметичка');
 const products=clone(existing), byName=new Map(products.map(p=>[keyFor(p.name),p]));
 const legacy=parse(store.getItem('ananas:prod'),null);if(store.getItem('ananas:prod')&&(!legacy||typeof legacy!=='object'||Array.isArray(legacy)))throw Error('Повреждённые настройки средств');
 const safeCfg=cfg||{steps:{},custom:[],order:{}};if(!cfg)for(const d of defaults)if(d.productKey&&Object.prototype.hasOwnProperty.call(legacy||{},d.productKey))safeCfg.steps[d.id]={prod:String(legacy[d.productKey]||'')};
 const steps=defaults.map(d=>Object.assign({},d,(safeCfg.steps||{})[d.id]||{})).concat(Array.isArray(safeCfg.custom)?safeCfg.custom:[]);
 for(const step of steps){for(const [field,status] of [['prod','using'],['next','planned']])for(const name of splitProducts(step[field])){
  let p=byName.get(keyFor(name));if(!p){p={id:productId(name),name,brand:name.split(/\s+/)[0],category:category(step),opened:status==='using'?step.opened||'':'',pao:status==='using'?Number(step.pao)||0:0,remaining:'',status,shop:'',stepIds:[]};products.push(p);byName.set(keyFor(name),p)}
  if(status==='using'&&p.status==='planned')p.status='using';if(!p.stepIds.includes(step.id))p.stepIds.push(step.id);
 }}
 // Write the safety snapshot first. Leave every legacy key untouched.
 store.setItem('asya2:safety:migration',JSON.stringify({app:'asya-uhod',v:1,data:snap,saved:new Date().toISOString()}));
 if(!cfg)store.setItem('ananas:cfg',JSON.stringify(safeCfg));store.setItem('ananas:products',JSON.stringify(products));store.setItem('ananas:schemaVersion',String(VERSION));return {changed:true,products};}
function reconcileProducts(store,defaults){const cfg=parse(store.getItem('ananas:cfg'),{})||{},products=parse(store.getItem('ananas:products'),[]);if(!Array.isArray(products))throw Error('Повреждённая косметичка');const byName=new Map(products.map(p=>[keyFor(p.name),p]));const steps=defaults.map(d=>Object.assign({},d,(cfg.steps||{})[d.id]||{})).concat(Array.isArray(cfg.custom)?cfg.custom:[]);let changed=false;for(const step of steps)for(const [field,status] of [['prod','using'],['next','planned']])for(const name of splitProducts(step[field])){let p=byName.get(keyFor(name));if(!p){p={id:productId(name),name,brand:name.split(/\s+/)[0],category:category(step),opened:status==='using'?step.opened||'':'',pao:status==='using'?Number(step.pao)||0:0,remaining:'',status,shop:'',stepIds:[]};products.push(p);byName.set(keyFor(name),p);changed=true}if(status==='using'&&p.status==='planned'){p.status='using';changed=true}if(!p.stepIds.includes(step.id)){p.stepIds.push(step.id);changed=true}}if(changed)store.setItem('ananas:products',JSON.stringify(products));return products}
function mergeData(local,incoming){const out={...local},conflicts=[];for(const [k,v] of Object.entries(incoming)){if(!(k in out)){out[k]=v;continue}if(out[k]===v)continue;
 if(k==='ananas:products'){const a=parse(out[k],[]),b=parse(v,[]);if(Array.isArray(a)&&Array.isArray(b)){const map=new Map(a.map(p=>[p.id,p]));for(const p of b){if(!map.has(p.id))map.set(p.id,p);else if(JSON.stringify(map.get(p.id))!==JSON.stringify(p))conflicts.push(k+' / '+p.name)}out[k]=JSON.stringify([...map.values()]);continue}}
 if(day.test(k)||k.startsWith('ananas:diary:')){const a=parse(out[k],{}),b=parse(v,{});if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const [f,x] of Object.entries(b)){if(!(f in a))a[f]=x;else if(JSON.stringify(a[f])!==JSON.stringify(x))conflicts.push(k+' / '+f)}out[k]=JSON.stringify(a);continue}}
 conflicts.push(k)}return {data:out,conflicts}}
const carePeriods = ['am', 'pm'];
const daily = {mode: 'daily'};
function calendarTime(date) {
 if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
 const time = Date.parse(date);
 return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date ? time : NaN;
}
function frequency(value) {
 if (value?.mode === 'alternate' && Number.isFinite(calendarTime(value.start))) return {mode: 'alternate', start: value.start};
 if (value?.mode === 'weekly' && Array.isArray(value.days)) {
  return {mode: 'weekly', days: [...new Set(value.days.filter(d => Number.isInteger(d) && d >= 1 && d <= 7))].sort()};
 }
 return daily;
}
function weekday(date) {
 const day = new Date(calendarTime(date)).getUTCDay();
 return day === 0 ? 7 : day;
}
function isScheduled(value, date) {
 const f = frequency(value);
 if (f.mode === 'alternate') {
  const days = (calendarTime(date) - calendarTime(f.start)) / 86400000;
  return days >= 0 && days % 2 === 0;
 }
 if (f.mode === 'weekly') return f.days.includes(weekday(date));
 return true;
}
function azelaicPhase(start, date, yesterday, applied) {
 const day = start ? (calendarTime(date) - calendarTime(start)) / 86400000 + 1 : 0;
 return {day, early: day <= 7, rest: day > 7 && day <= 28 && !!yesterday && !applied};
}
function carePlanFor(plans, date) {
 const effective = Object.keys(plans || {}).filter(key => key <= date && plans[key]?.steps && Number.isFinite(calendarTime(key))).sort().pop();
 return effective ? plans[effective] : null;
}
function careRecord(store, date, plans, care = parse(store.getItem(prefix + date), {})) {
 care = care || {};
 const plan = carePlanFor(plans, date);
 if (!plan) {
  return {
   periods: [
    care._am != null ? !!care._am : !!(care['am-wash'] && care['am-cream']),
    care._pm != null ? !!care._pm : !!(care['pm-wash'] && care['pm-cream'])
   ],
   marked: Object.keys(care).some(id => !id.startsWith('_'))
  };
 }
 const previousDate = new Date(calendarTime(date) - 86400000).toISOString().slice(0, 10);
 const previous = parse(store.getItem(prefix + previousDate), {});
 const phase = azelaicPhase(plan.start, date, previous?.['pm-az'], care['pm-az']);
 const due = Object.entries(plan.steps).filter(([id, step]) =>
  step && isScheduled(step.frequency, date) && (id !== 'pm-az' || (!phase.early && !phase.rest)));
 return {
  periods: carePeriods.map(g => {
   const required = due.filter(([, step]) => step.g === g && !step.opt);
   return required.length ? required.every(([id]) => !!care[id]) : null;
  }),
  marked: due.some(([id]) => Object.prototype.hasOwnProperty.call(care, id))
 };
}
function analytics(store,now,range) {
 const dates = [], points = [];
 const plans = parse(store.getItem('ananas:cfg'), {})?.carePlans;
 let applied = 0, done = 0, possible = 0, careDays = 0, appliedOnCareDays = 0;
 for (let i = range - 1; i >= 0; i--) {
  const date = new Date(calendarTime(now) - i * 86400000).toISOString().slice(0, 10);
  const skin = parse(store.getItem('ananas:diary:' + date), {});
  const care = parse(store.getItem(prefix + date), {});
  dates.push(date);
  if (skin?.s) points.push({date, score: skin.s, irritation: (skin.t || []).some(t => ['покраснение','жжение','стянуто'].includes(t)) ? 1 : 0, peeling: (skin.t || []).includes('шелушится') ? 1 : 0});
  if (care?.['pm-az']) applied++;
  const {periods, marked} = careRecord(store, date, plans, care);
  if (marked) {
   careDays++;
   if (care?.['pm-az']) appliedOnCareDays++;
   possible += periods.filter(value => value !== null).length;
   done += periods.filter(Boolean).length;
  }
 }
 return {dates, points, applied, careDays, treatmentFrequency: careDays ? Math.round(appliedOnCareDays / careDays * 100) : null, completion: possible ? Math.round(done / possible * 100) : null};
}
return {VERSION,snapshot,validBackup,splitProducts,productId,migrate,reconcileProducts,mergeData,analytics,
 frequency,weekday,isScheduled,azelaicPhase,carePlanFor,careRecord};
});
