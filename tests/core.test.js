const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../core.js');
class Store{map=new Map();get length(){return this.map.size}key(i){return [...this.map.keys()][i]??null}getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}removeItem(k){this.map.delete(k)}}
const defaults=[{id:'am-wash',g:'am',name:'Умыться',productKey:'cleanser',prod:'Aravia Hyaluronic Cleansing Gel'},{id:'am-tonic',g:'am',name:'Тоник',productKey:'tonic',prod:'Aravia Vita Glow Tonic',opt:true},{id:'pm-az',g:'pm',name:'Азелаиновая кислота',productKey:'azelaic',prod:''}];
test('legacy Asya products and history migrate once with a safety copy',()=>{const s=new Store();s.setItem('ananas:prod',JSON.stringify({cleanser:'Мой мягкий гель',tonic:'Другой тоник',azelaic:''}));s.setItem('ananas:start',JSON.stringify('2026-11-01'));s.setItem('ananas:2026-11-03',JSON.stringify({'am-wash':true,'pm-az':true}));assert.equal(C.migrate(s,defaults).changed,true);assert.equal(C.migrate(s,defaults).changed,false);assert.equal(JSON.parse(s.getItem('ananas:cfg')).steps['am-wash'].prod,'Мой мягкий гель');assert.deepEqual(JSON.parse(s.getItem('ananas:products')).map(p=>p.name).sort(),['Другой тоник','Мой мягкий гель'].sort());assert.equal(JSON.parse(s.getItem('ananas:2026-11-03'))['pm-az'],true);assert.equal(JSON.parse(s.getItem('asya2:safety:migration')).app,'asya-uhod');assert.equal(s.getItem('ananas:start'),JSON.stringify('2026-11-01'))});
test('recommendations remain unpurchased and custom steps reconcile without duplicates',()=>{const s=new Store();s.setItem('ananas:cfg',JSON.stringify({steps:{'pm-az':{next:'Азелик'}},custom:[{id:'my-step',g:'pm',name:'Мой шаг',prod:'Своя сыворотка'}],order:{}}));C.migrate(s,defaults);C.reconcileProducts(s,defaults);const p=JSON.parse(s.getItem('ananas:products'));assert.equal(p.filter(x=>x.name==='Азелик').length,1);assert.equal(p.find(x=>x.name==='Азелик').status,'planned');assert.ok(p.find(x=>x.name==='Своя сыворотка').stepIds.includes('my-step'));assert.equal(p.length,new Set(p.map(x=>x.id)).size)});
test('damaged legacy data and another app backup cannot overwrite Asya',()=>{const s=new Store();s.setItem('ananas:prod','{bad');assert.throws(()=>C.migrate(s,defaults));assert.equal(s.getItem('ananas:schemaVersion'),null);assert.throws(()=>C.validBackup({app:'umyvanie',v:1,data:{'skin:2026-01-01':'{}'}}));assert.throws(()=>C.validBackup({app:'asya-uhod',v:1,data:{'skin:2026-01-01':'{}'}}))});
test('backup merge reports conflicts and analytics skip missing diary days',()=>{const local={'ananas:2026-01-01':'{"am-wash":true}','ananas:diary:2026-01-01':'{"s":4}'},incoming={'ananas:2026-01-01':'{"pm-az":true}','ananas:diary:2026-01-01':'{"s":2}'};const m=C.mergeData(local,incoming);assert.equal(JSON.parse(m.data['ananas:2026-01-01'])['pm-az'],true);assert.equal(m.conflicts.length,1);const s=new Store();s.setItem('ananas:diary:2026-01-01','{"s":4,"t":["шелушится"]}');s.setItem('ananas:2026-01-01','{"pm-az":true,"_am":1,"_pm":0}');const a=C.analytics(s,'2026-01-03',7);assert.equal(a.points.length,1);assert.equal(a.points[0].peeling,1);assert.equal(a.applied,1);assert.equal(a.completion,50)});
test('corrupt versioned settings stop writes and remain available for recovery',()=>{const s=new Store();s.setItem('ananas:schemaVersion','2');s.setItem('ananas:cfg','{bad');s.setItem('ananas:products','[]');const before=[...s.map];assert.throws(()=>C.migrate(s,defaults));assert.deepEqual([...s.map],before)});
test('Asya service worker replaces only Asya caches',async()=>{const vm=require('node:vm'),fs=require('node:fs'),events={},deleted=[];const context={URL,self:{registration:{scope:'https://example.test/asya-uhod/'},addEventListener:(name,fn)=>events[name]=fn,clients:{claim:async()=>{}}},caches:{keys:async()=>['asya-v6','asya-moonlight-v1','asya-moonlight-v2','asya-moonlight-v3','asya-moonlight-v4','uhod-v2-1-unified-settings'],delete:async k=>{deleted.push(k);return true}}};vm.runInNewContext(fs.readFileSync('sw.js','utf8'),context);let work;events.activate({waitUntil:p=>work=p});await work;assert.deepEqual(deleted,['asya-v6','asya-moonlight-v1','asya-moonlight-v2','asya-moonlight-v3','asya-moonlight-v4'])});
test('old Asya checkbox history contributes to completion without synthetic zero days',()=>{const s=new Store();s.setItem('ananas:2026-01-01',JSON.stringify({'am-wash':true,'am-cream':true,'pm-wash':true,'pm-cream':true}));const a=C.analytics(s,'2026-01-03',7);assert.equal(a.careDays,1);assert.equal(a.completion,100);assert.equal(a.points.length,0)});

test('frequency follows calendar dates across weekends, months, leap days and DST', () => {
 const alternate = {mode:'alternate', start:'2028-02-28'};
 const weekly = {mode:'weekly', days:[1,7]};
 const dates = ['2028-02-27','2028-02-28','2028-02-29','2028-03-01','2028-03-05','2028-03-06'];
 assert.deepEqual(dates.filter(date => C.isScheduled(alternate,date)), ['2028-02-28','2028-03-01','2028-03-05']);
 assert.deepEqual(dates.filter(date => C.isScheduled(weekly,date)), ['2028-02-27','2028-02-28','2028-03-05','2028-03-06']);
 assert.ok(C.isScheduled({mode:'alternate',start:'2026-03-07'},'2026-03-09'));
 assert.ok(C.isScheduled(undefined,dates[0]));
 assert.ok(C.isScheduled({mode:'alternate',start:'2026-02-30'},dates[0]));
 assert.ok(!C.isScheduled({mode:'weekly',days:[]},dates[0]));
});

test('dated plans preserve completion and exclude empty periods and off-schedule marks', () => {
 const s = new Store();
 const steps = {
  'am-wash':{g:'am',frequency:{mode:'weekly',days:[7]}},
  'pm-cream':{g:'pm',frequency:{mode:'alternate',start:'2026-11-30'}},
  'am-tonic':{g:'am',opt:true}
 };
 const plans = {'2026-11-29':{start:null,steps}};
 s.setItem('ananas:2026-11-28', '{"_am":1,"_pm":1,"am-wash":true}');
 s.setItem('ananas:2026-11-29', '{"am-wash":true}');
 s.setItem('ananas:2026-11-30', '{"pm-cream":true}');
 s.setItem('ananas:2026-12-01', '{"am-wash":true}');
 s.setItem('ananas:cfg', JSON.stringify({carePlans:plans}));
 assert.equal(C.analytics(s,'2026-12-03',7).completion,100);
 assert.deepEqual(C.careRecord(s,'2026-12-01',plans),{periods:[null,null],marked:false});
 assert.deepEqual(C.careRecord(s,'2026-12-02',plans).periods,[null,false]);
 plans['2026-12-03'] = {start:null,steps:{'am-tonic':{g:'am'}}};
 s.setItem('ananas:cfg', JSON.stringify({carePlans:plans}));
 assert.equal(C.analytics(s,'2026-12-03',7).completion,100);
 assert.deepEqual(C.careRecord(s,'2026-11-28',plans).periods,[true,true]);
 assert.deepEqual(C.careRecord(s,'2026-11-29',plans).periods,[true,null]);
 assert.deepEqual(C.careRecord(s,'2026-12-03',plans).periods,[false,null]);
});

test('azelaic course gates scheduled sessions and keeps recorded applications', () => {
 assert.deepEqual(C.azelaicPhase('2026-11-20','2026-11-26',false,false),{day:7,early:true,rest:false});
 assert.deepEqual(C.azelaicPhase('2026-11-20','2026-11-28',true,false),{day:9,early:false,rest:true});
 assert.equal(C.azelaicPhase('2026-11-20','2026-11-28',true,true).rest,false);
 assert.equal(C.azelaicPhase('2026-11-20','2026-12-18',true,false).rest,false);
 const s = new Store();
 const plans = {'2026-11-25':{start:'2026-11-20',steps:{'pm-az':{g:'pm',frequency:{mode:'weekly',days:[5,6]}}}}};
 s.setItem('ananas:2026-11-27','{"pm-az":true}');
 assert.deepEqual(C.careRecord(s,'2026-11-27',plans).periods,[null,true]);
 assert.deepEqual(C.careRecord(s,'2026-11-28',plans).periods,[null,null]);
 assert.deepEqual(C.careRecord(s,'2026-11-29',plans).periods,[null,null]);
});
