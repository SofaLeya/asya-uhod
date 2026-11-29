(function(){
  "use strict";
  const PREFIX = "ananas:", DAY = 86400000;
  const p2 = n => String(n).padStart(2,"0");
  const fmtK = d => d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
  const careDate = t => {
    const d = new Date(t);
    if(d.getHours()<5) d.setDate(d.getDate()-1);
    return d;
  };
  const dayKey = t => fmtK(careDate(t));
  const kDate = k => new Date(k+"T12:00:00");
  const addDays = (k,n) => { const d = kDate(k); d.setDate(d.getDate()+n); return fmtK(d); };
  const addMonths = (k,m) => { const d = kDate(k); d.setMonth(d.getMonth()+m); return fmtK(d); };
  const daysBetween = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/DAY);
  const fmtD = (k,y) => kDate(k).toLocaleDateString("ru-RU", y ? {day:"numeric",month:"long",year:"numeric"} : {day:"numeric",month:"long"}).replace(" г.","");
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const $ = id => document.getElementById(id);

  function load(k){ try{ return JSON.parse(localStorage.getItem(PREFIX+k)) || {}; }catch(e){ return {}; } }
  function save(k,v){ if(migrationError)return; try{ localStorage.setItem(PREFIX+k, JSON.stringify(v)); }catch(e){} }
  function ui(k,v){ try{ if(v===undefined) return localStorage.getItem("ananas:ui:"+k); localStorage.setItem("ananas:ui:"+k, v); }catch(e){} }
  const DAYRE = /^ananas:(\d{4}-\d{2}-\d{2})$/;
  function eachDay(fn){
    try{ for(let i=0;i<localStorage.length;i++){ const key = localStorage.key(i), m = key && key.match(DAYRE); if(m) fn(m[1], key); } }catch(e){}
  }
  function getStart(){ try{ const v=JSON.parse(localStorage.getItem(PREFIX+"start")); return typeof v==="string"?v:null; }catch(e){return null} }
  function firstDayWith(ids){
    let best = null;
    eachDay((k,key)=>{ let v={}; try{ v = JSON.parse(localStorage.getItem(key))||{}; }catch(e){} if((!ids || ids.some(id => v[id])) && (!best || k < best)) best = k; });
    return best;
  }

  // ---------- шаги по умолчанию ----------
  const DEF = [
  {
    "id": "am-wash",
    "g": "am",
    "name": "Умыться",
    "prod": "Aravia Hyaluronic Cleansing Gel",
    "productKey": "cleanser",
    "opt": false,
    "notes": [
      "Тёплой, не горячей водой. Если кожа сильно стянута, утром можно просто водой, без геля.",
      "Твой гель с гиалуронкой подходит. Если после него кожа \"скрипит\" и стягивает, замени на совсем мягкий, например CeraVe увлажняющий очищающий или Bioderma Sensibio гель.",
      "Полотенце для лица отдельное, промокнуть, не тереть."
    ],
    "zone": "wash"
  },
  {
    "id": "am-tonic",
    "g": "am",
    "name": "Тоник",
    "prod": "Aravia Vita Glow Tonic",
    "productKey": "tonic",
    "opt": true,
    "notes": [
      "Ладонями, похлопать, без ватного диска. Если щиплет или кожа краснеет, пропусти."
    ]
  },
  {
    "id": "am-cream",
    "g": "am",
    "name": "Крем на всё лицо",
    "prod": "Aravia Vitamin-C Power Radiance Cream",
    "productKey": "creamAm",
    "opt": false,
    "notes": [
      "На чуть влажную кожу, сразу после умывания. Твой крем с витамином С утром можно оставить.",
      "Если с ним щиплет или облазит сильнее, утром тоже мажь вечерний крем с церамидами."
    ]
  },
  {
    "id": "am-spf",
    "g": "am",
    "name": "SPF, если на улицу",
    "prod": "",
    "productKey": "spf",
    "opt": true,
    "notes": [
      "Зимой хватит SPF 30, весной и летом 50. Защищает от тёмных пятен после прыщей.",
      "Лёгкий флюид, чтобы не забивал поры. Например Skin1004 Air-Fit, La Roche-Posay Anthelios."
    ]
  },
  {
    "id": "pm-micellar",
    "g": "pm",
    "name": "Мицеллярка, если был макияж или SPF",
    "prod": "",
    "productKey": "micellar",
    "opt": true,
    "notes": [
      "Прижать диск на 10 секунд и снять, не тереть. Потом всё равно умыться."
    ]
  },
  {
    "id": "pm-wash",
    "g": "pm",
    "name": "Умыться",
    "prod": "Aravia Hyaluronic Cleansing Gel",
    "productKey": "cleanser",
    "opt": false,
    "notes": [
      "Тот же мягкий гель, что утром. Промокнуть и подождать пару минут, пока кожа полностью высохнет."
    ],
    "zone": "wash"
  },
  {
    "id": "pm-az",
    "g": "pm",
    "name": "Азелаиновая кислота",
    "prod": "",
    "productKey": "azelaic",
    "opt": false,
    "notes": [
      "Лечит прыщи и красные следы, но мягче других средств, поэтому подходит, когда кожа и сыпется, и шелушится.",
      "Где купить: в аптеке без рецепта, гель 15%: Азелик, Скинорен гель, Азикс-Дерм (крем 20%, чуть суше).",
      "Как: горошина на всё лицо тонким слоем. Мимо глаз, губ, крыльев носа. За ухом и на шее не мазать.",
      "Первые дни может пощипывать, это нормально. Если жжёт сильно или кожа красная, пропусти пару дней и мажь только крем."
    ],
    "zone": "full"
  },
  {
    "id": "pm-wait",
    "g": "pm",
    "name": "Подождать 5–10 минут",
    "kind": "wait",
    "min": 5,
    "opt": true,
    "notes": [
      "Через 5-10 минут после азелаинки, когда впиталась."
    ]
  },
  {
    "id": "pm-cream",
    "g": "pm",
    "name": "Восстанавливающий крем",
    "prod": "",
    "productKey": "creamPm",
    "opt": false,
    "notes": [
      "Через 5-10 минут после азелаинки, когда впиталась. Это главный шаг против шелушения, его стоит купить.",
      "Ищи в составе: церамиды, пантенол, глицерин, на упаковке \"некомедогенно\". Без витамина С и кислот.",
      "Например: Librederm Cerafavit, CeraVe увлажняющий лосьон для лица, La Roche-Posay Toleriane.",
      "Если какие-то места сильно шелушатся, сверху точечно плотный крем: La Roche-Posay Cicaplast Baume B5 или Бепантен."
    ],
    "zone": "full"
  },
  {
    "id": "pm-ear",
    "g": "pm",
    "name": "За ухом, если сухо",
    "prod": "",
    "productKey": "ear",
    "opt": true,
    "notes": [
      "Только плотный крем без отдушки: Cicaplast Baume B5, Бепантен, обычный вазелин. Никаких кислот и средств от прыщей.",
      "Если появились красные бляшки с серебристыми чешуйками или чешется, это не про уход, а к дерматологу (см. ниже)."
    ]
  }
];
  const DEFMAP = Object.fromEntries(DEF.map(s=>[s.id,s]));
  const ZONES = [["","без схемы"],["wash","всё лицо"],["full","лицо без глаз и губ"],["neck","шея и декольте"]];
  const C = AsyaCore;
  const WEEKDAYS = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];

  let migrationError = "";
  try { AsyaCore.migrate(localStorage, DEF); } catch(e) { migrationError = e.message; try{localStorage.setItem("asya2:safety:corrupt",JSON.stringify({app:"asya-uhod",v:1,data:AsyaCore.snapshot(localStorage)}))}catch(x){} }
  window.__asyaMigrationError = migrationError;
  let cfg = loadCfg();
  function loadCfg(){ const c = load("cfg"); c.steps = c.steps||{}; c.custom = Array.isArray(c.custom)?c.custom:[]; c.order = c.order||{}; return c; }
  function saveCfg(){ save("cfg", cfg); }
  // Keep a version only when eligibility changes. Older dates retain their own plan.
  function rememberCarePlan(){
    syncDay();
    const steps = {};
    for(const id of [...DEF, ...cfg.custom].map(s => s.id)){
      const step = eff(id);
      if(!step.hidden) steps[id] = {g:step.g, opt:!!step.opt, frequency:C.frequency(step.frequency)};
    }
    const plan = {start:getStart(), steps};
    if(JSON.stringify(plan) === JSON.stringify(C.carePlanFor(cfg.carePlans,today))) return;
    (cfg.carePlans ||= {})[today] = plan;
    saveCfg();
    return true;
  }
  function startCourse(){
    if(getStart()) return;
    save("start",today);
    if(cfg.carePlans) rememberCarePlan();
  }
  const isCustom = id => cfg.custom.some(s => s.id===id);
  function raw(id){ return DEFMAP[id] || cfg.custom.find(s => s.id===id); }
  function ov(id){ if(isCustom(id)) return cfg.custom.find(s => s.id===id); return cfg.steps[id] || (cfg.steps[id] = {}); }
  function eff(id){
    const d = raw(id); if(!d) return null;
    const e = Object.assign({}, d, DEFMAP[id] ? (cfg.steps[id]||{}) : {});
    e.notes = typeof e.notes === "string" ? e.notes.split("\n").map(s=>s.trim()).filter(Boolean) : (e.notes||[]);
    e.custom = !DEFMAP[id];
    return e;
  }
  function order(g){
    const ids = DEF.filter(s=>s.g===g).map(s=>s.id).concat(cfg.custom.filter(s=>s.g===g).map(s=>s.id));
    const o = (cfg.order[g]||[]).filter(id => ids.includes(id));
    ids.forEach(id => { if(!o.includes(id)) o.push(id); });
    return o;
  }
  function expiry(e){
    if(!e.opened) return null;
    const pao = +e.pao || 0;
    if(!pao) return {opened:e.opened};
    const until = addMonths(e.opened, pao), left = daysBetween(today, until);
    return {opened:e.opened, until, left};
  }

  function face(z){
    if(!z)return "";
    const label={wash:"Всё лицо",full:"Лицо, без глаз и губ",neck:"Шея и декольте"}[z]||"Зона нанесения";
    return '<span class="zone-hint">'+esc(label)+'</span>';
  }
  const Z={wash:true,full:true,neck:true};
  // ---------- состояние ----------
  let today = dayKey(Date.now());
  let state = load(today);
  let sel = today, calOffset = 0, calMode = ui("calMode") || "ad";
  const openIds = new Set(), edOpen = new Set(), asking = new Set();
  function syncDay(){ const k = dayKey(Date.now()); if(k!==today){ if(sel===today) sel=k; today=k; state=load(k); } }
  const boxes = () => [...document.querySelectorAll(".step input")];
  const visible = input => input && !input.closest("li").hidden && !input.disabled;
  const scheduled = (step,date) => !!step && !step.hidden && C.isScheduled(step.frequency,date);
  function todayPhase(){
    return C.azelaicPhase(getStart(),today,load(addDays(today,-1))["pm-az"],state["pm-az"]);
  }
  function available(id){
    if(!scheduled(eff(id),today)) return false;
    if(id!=="pm-az") return true;
    const {early,rest} = todayPhase();
    return !early && !rest;
  }

  // ---------- списки шагов ----------
  function buildLists(){
    ["am","pm"].forEach(g=>{
      const ol = $("ol-"+g); ol.innerHTML = "";
      order(g).forEach(id=>{
        const e = eff(id), wait = e.kind==="wait";
        const li = document.createElement("li");
        li.dataset.id = id;
        if(wait) li.className = "waitstep";
        const hasMore = e.notes.length || (e.zone && Z[e.zone]) || !wait || DEFMAP[id] && id==="pm-az";
        li.innerHTML =
          '<div class="row"><label class="step"><input type="checkbox" id="'+esc(id)+'" data-g="'+g+'"'+(e.opt?' data-opt="1"':'')+'>'
          +'<span class="txt"><span class="name"><span class="nm">'+esc(e.name)+'</span>'+(e.opt?' <span class="tag">необяз.</span>':'')+'<span class="tag exp" hidden>срок</span></span>'
          +'<span class="prod">'+esc(e.prod||"")+'</span>'
          +'</span></label>'
          +(hasMore?'<button type="button" class="where" aria-expanded="false" aria-label="Подробности: '+esc(e.name)+'"><span aria-hidden="true">⌄</span></button>':'')
          +(wait?'<button class="timer" type="button" data-for="'+esc(id)+'" data-min="'+(+e.min||5)+'"></button>':'')
          +'</div>'
          +'<div class="more" hidden>'
          + e.notes.map(n=>'<span class="note">'+esc(n)+'</span>').join('')
          +'<span class="note dyn"></span>'
          +(e.zone && Z[e.zone] ? '<span class="facebox" data-z="'+e.zone+'">'+face(e.zone)+'</span>' : '')
          +(wait ? '' :
            '<div class="pbox"><span class="pinfo"></span><span class="pnext"'+(e.next?'':' hidden')+'>Когда закончится: '+esc(e.next||"")+'</span>'
            +'<div class="btns"><button type="button" class="mini" data-act="out">Закончилось</button><button type="button" class="mini" data-act="new">Открыла новую банку</button></div>'
            +'<div class="pask"'+(asking.has(id)?'':' hidden')+'><input class="inp" placeholder="Чем заменишь?"><button type="button" class="mini acc" data-act="set">Сохранить</button></div></div>')
          +'</div>';
        if(openIds.has(id)){ li.querySelector(".more").hidden = false; const w = li.querySelector(".where"); if(w) w.setAttribute("aria-expanded","true"); }
        ol.appendChild(li);
      });
    });
    updateTimers();
  }

  // ---------- главный рендер ----------
  function render(){
    syncDay();
    $("date").textContent=careDate(Date.now()).toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"});
    const start=getStart(), {day:n,early,rest}=todayPhase();
    const t=$("phase-title"),pn=$("phase-note");
    if(!start){t.textContent="Старт: неделя только базы";pn.textContent="Умыться, крем, SPF. Кожа успокоится, и через неделю подключим азелаинку."}
    else if(n<=7){t.textContent="День "+n+" · только база";pn.textContent="Пока без азелаинки, даём коже перестать облазить. Она подключится через "+(8-n)+" дн."}
    else if(n<=28){t.textContent="День "+n+" · азелаинка через день";pn.textContent=rest?"Вчера была азелаинка, сегодня вечером только крем.":"Сегодня вечером азелаинка."}
    else{t.textContent="День "+n+" · кожа привыкла";pn.textContent="Азелаинка каждый вечер. Если шелушится, вернись на через день."}
    const az = eff("pm-az");
    if(!az.hidden && az.frequency && !C.isScheduled(az.frequency,today) && !early){
      pn.textContent="Сегодня азелаинка не по расписанию.";
    }
    $("phase-hint").hidden=true;
    document.querySelectorAll("ol li[data-id]").forEach(li=>{
      const id=li.dataset.id,e=eff(id);if(!e)return;
      li.hidden=!scheduled(e,today);
      const inp=li.querySelector(".step input");
      if(id==="pm-az"){
        li.classList.toggle("rest",early||rest);inp.disabled=early||rest;
        li.querySelector(".nm").textContent=early?"Азелаиновая кислота: позже":rest?"Азелаиновая кислота: сегодня отдых":e.name;
        li.querySelector(".dyn").textContent=early?"Первая неделя без неё. Можно уже купить.":"";
      }else li.querySelector(".nm").textContent=e.name;
      li.querySelector(".prod").textContent=e.prod||"";
      const pi=li.querySelector(".pinfo");if(pi){const x=expiry(e);let txt="",warn=false;if(!x)txt='Дату вскрытия не знаю. Нажми "Открыла новую банку", когда начнёшь новую.';else if(!x.until)txt="Открыто "+fmtD(x.opened)+". Срок после вскрытия можно указать в настройках шагов.";else{txt="Открыто "+fmtD(x.opened)+" · годно до "+fmtD(x.until,true)+".";if(x.left<0){txt="Срок вышел "+fmtD(x.until)+". Лучше заменить.";warn=true}else if(x.left<=14){txt+=" Осталось "+x.left+" дн.";warn=true}}pi.textContent=txt;pi.classList.toggle("warnline",warn);li.querySelector(".tag.exp").hidden=!warn}
    });
    const bx=boxes();bx.forEach(b=>b.checked=!!state[b.id]);let changed=false;
    for(const g of ["am","pm"]){const req=bx.filter(b=>b.dataset.g===g&&!b.dataset.opt&&visible(b)),k=req.filter(b=>b.checked).length,done=k===req.length;
      const el=$("c-"+g);el.textContent=!req.length?"—":done?"готово":k+" из "+req.length;el.classList.toggle("done",done&&req.length>0);
      if((state["_"+g]||0)!==(done?1:0)){state["_"+g]=done?1:0;changed=true}
      const vis=bx.filter(b=>b.dataset.g===g&&visible(b)),on=vis.length>0&&vis.every(b=>b.checked),mix=vis.some(b=>b.checked)&&!on,gb=$("all-"+g);gb.disabled=!vis.length;gb.classList.toggle("on",on);gb.classList.toggle("mix",mix);gb.setAttribute("aria-checked",mix?"mixed":String(on));gb.querySelector(".gt").textContent=on?"Готово":"Отметить всё: "+(g==="am"?"утро":"вечер")}
    if(changed&&Object.keys(state).some(k=>!k.startsWith("_")))save(today,state);
    renderCal(start,early,rest);renderDiary();if(window.Asya2&&Asya2.ready)Asya2.render();
  }
  function computePlan(start, early, rest){
    const plan = new Set(), step = eff("pm-az");
    if(!start) return plan;
    let previous = !!state["pm-az"] || (!early && !rest && scheduled(step,today));
    for(let i=1;i<=75;i++){
      const date = addDays(today,i);
      const phase = C.azelaicPhase(start,date,previous,false);
      previous = !phase.early && !phase.rest && scheduled(step,date);
      if(previous) plan.add(date);
    }
    return plan;
  }

  // ---------- выполнение ----------
  function dayDone(k){
    if(k!==today) return C.careRecord(localStorage,k,cfg.carePlans).periods;
    const bx = boxes();
    return ["am","pm"].map(g=>{
      const req = bx.filter(b=>b.dataset.g===g&&!b.dataset.opt&&visible(b));
      return req.length ? req.every(b=>b.checked) : null;
    });
  }
  const completeDay = periods => periods.includes(true) && !periods.includes(false);

  const SC = ["#ff5a5a","#ff9a4d","#e8c547","#9bd36b","#46cf8a"];
  const SCL = ["плохо","так себе","норм","хорошо","отлично"];
  const TAGS = ["спокойная","шелушится","стянуто","покраснение","жжение","высыпания","жирнится"];
  const IRRT = ["шелушится","стянуто","покраснение","жжение"];

  function renderCal(start, early, rest){
    const plan = computePlan(start, early, rest);
    const wrap = $("days"); wrap.innerHTML = "";
    const now = careDate(Date.now());
    const vm = new Date(now.getFullYear(), now.getMonth()+calOffset, 1);
    const title = vm.toLocaleDateString("ru-RU",{month:"long", year:"numeric"}).replace(" г.","");
    $("cal-title").textContent = title.charAt(0).toUpperCase()+title.slice(1);
    $("cal-next").disabled = calOffset >= 1;
    document.querySelectorAll("#cal-tabs button").forEach(b => b.classList.toggle("on", b.dataset.m===calMode));
    $("cal-legend").textContent = calMode==="ad" ? "Закрашено - была азелаинка, пунктир - по плану. Нажми на день, чтобы поправить или записать, как была кожа."
      : calMode==="skin" ? "Цвет - как была кожа, от красного (плохо) до зелёного (отлично). Оранжевая обводка - было раздражение."
      : "Полный кружок - выполнен весь уход по плану, половинка - только утро или вечер.";
    const lead = (vm.getDay()+6)%7, dim = new Date(vm.getFullYear(), vm.getMonth()+1, 0).getDate();
    for(let i=0;i<lead;i++) wrap.appendChild(document.createElement("div"));
    for(let d=1; d<=dim; d++){
      const k = fmtK(new Date(vm.getFullYear(), vm.getMonth(), d));
      const isToday = k===today, isFuture = k>today;
      const st = isToday ? state : (isFuture ? {} : load(k));
      const el = document.createElement("div");
      let cls = "dot", style = "", tip = d+"";
      if(calMode==="ad"){
        if(st["pm-az"]){ cls += " on"; tip += " · азелаинку был"; }
        else if(isFuture ? plan.has(k) : (isToday && !early && !rest && scheduled(eff("pm-az"),k))){ cls += " plan"; tip += " · по плану азелаинка"; }
      } else if(calMode==="skin"){
        const dd = isFuture ? {} : load("diary:"+k);
        if(dd.s){ cls += " sk"; style = "background:"+SC[dd.s-1]; tip += " · кожа: "+SCL[dd.s-1]; }
        if((dd.t||[]).some(x => IRRT.includes(x))) cls += " irr";
        if(dd.t && dd.t.length) tip += " · "+dd.t.join(", ");
      } else if(!isFuture){
        const [a,p] = dayDone(k);
        const complete = completeDay([a,p]);
        if(complete) cls += " on"; else if(a || p) cls += " half";
        tip += complete ? " · всё сделано" : a ? " · только утро" : p ? " · только вечер" : "";
      }
      el.className = "day"+(isToday?" today":"")+(isFuture?" future":"")+(k===sel?" sel":"");
      el.innerHTML = '<span class="'+cls+'"'+(style?' style="'+style+'"':'')+'>'+d+'</span>';
      el.title = tip;
      if(!isFuture){
        el.setAttribute("role","button"); el.tabIndex = 0;
        const pick = ()=>{ sel = k; render(); };
        el.addEventListener("click", pick);
        el.addEventListener("keydown", e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); pick(); } });
      }
      wrap.appendChild(el);
    }
    // статистика
    let streak = 0, k = today;
    const todayDone = completeDay(dayDone(today));
    if(!todayDone) k = addDays(today,-1);
    for(let i=0;i<500;i++,k=addDays(k,-1)){
      const periods = dayDone(k);
      if(periods.includes(false)) break;
      if(completeDay(periods)) streak++;
    }
    const first = firstDayWith(null);
    const mStart = fmtK(vm), mEnd = fmtK(new Date(vm.getFullYear(), vm.getMonth()+1, 0));
    const from = first && first > mStart ? first : mStart;
    let to = mEnd < today ? mEnd : today;
    if(to===today && !todayDone) to = addDays(today,-1);
    const totals = [0,0], done = [0,0];
    if(first) for(let x = from; x <= to; x = addDays(x,1)){
      dayDone(x).forEach((value,i)=>{
        if(value!==null) totals[i]++;
        if(value) done[i]++;
      });
    }
    const pc = (n,i) => totals[i] ? Math.round(n*100/totals[i])+"%" : "—";
    let s = "Серия: <b>"+streak+" "+plural(streak,"день","дня","дней")+"</b> подряд всё сделано.";
    if(Math.max(...totals) >= 3){
      s += " За "+(calOffset===0?"этот месяц":"месяц")+": утро <b>"+pc(done[0],0)+"</b>, вечер <b>"+pc(done[1],1)+"</b>.";
      if(totals[1]-done[1] - (totals[0]-done[0]) >= 3 && totals[0]) s += " Чаще пропускаешь вечер.";
      else if(totals[0]-done[0] - (totals[1]-done[1]) >= 3 && totals[1]) s += " Чаще пропускаешь утро.";
    }
    $("stats").innerHTML = s;
  }
  function plural(n,a,b,c){ const m10=n%10, m100=n%100; return m10===1&&m100!==11 ? a : m10>=2&&m10<=4&&(m100<12||m100>14) ? b : c; }

  // ---------- дневник кожи ----------
  function renderDiary(){
    const d = load("diary:"+sel), isToday = sel===today;
    $("dp-date").textContent = isToday ? "Как кожа сегодня?" : "Кожа "+fmtD(sel);
    $("dp-today").hidden = isToday;
    $("dp-ad").checked = !!(isToday ? state : load(sel))["pm-az"];
    $("dp-ad-wrap").hidden = isToday;
    $("dp-scores").innerHTML = SCL.map((l,i)=>'<button type="button" data-s="'+(i+1)+'"'+(d.s===i+1?' class="on" style="background:'+SC[i]+'"':'')+'><b>'+(i+1)+'</b><span>'+l+'</span></button>').join('');
    $("dp-tags").innerHTML = TAGS.map(t=>'<button type="button" class="chip'+((d.t||[]).includes(t)?' on':'')+'" data-t="'+t+'">'+t+'</button>').join('');
    const ta = $("dp-note"); if(document.activeElement !== ta) ta.value = d.n || "";
  }
  function editDiary(fn){ const d = load("diary:"+sel); fn(d); if(!d.s) delete d.s; if(d.t && !d.t.length) delete d.t; if(!d.n) delete d.n;
    if(Object.keys(d).length) save("diary:"+sel, d); else { try{ localStorage.removeItem(PREFIX+"diary:"+sel); }catch(e){} } }
  $("dp-scores").addEventListener("click", e=>{ const b = e.target.closest("[data-s]"); if(!b) return; const v = +b.dataset.s; editDiary(d=>{ d.s = d.s===v ? 0 : v; }); render(); });
  $("dp-tags").addEventListener("click", e=>{ const b = e.target.closest("[data-t]"); if(!b) return; const t = b.dataset.t;
    editDiary(d=>{ const s = new Set(d.t||[]); if(s.has(t)) s.delete(t); else { s.add(t); if(t==="спокойная") IRRT.concat(["высыпания"]).forEach(x=>s.delete(x)); else if(IRRT.includes(t)) s.delete("спокойная"); } d.t = [...s]; }); render(); });
  $("dp-note").addEventListener("input", e=>{ const v = e.target.value; editDiary(d=>{ d.n = v.trim() ? v : ""; }); });
  $("dp-today").addEventListener("click", ()=>{ sel = today; calOffset = 0; render(); });
  $("dp-ad").addEventListener("change", e=>{ setAd(sel, e.target.checked); render(); });
  function setAd(k,val){const st=k===today?state:load(k);st["pm-az"]=val;save(k,st);if(k===today&&val)startCourse()}

  // ---------- события ----------
  document.addEventListener("change", e=>{
    const b = e.target;
    if(b.matches && b.matches(".step input")){
      syncDay();
      if(!available(b.id)){ render(); return; }
      if(b.id==="pm-az") setAd(today, b.checked);
      else { state[b.id] = b.checked; save(today, state); }
      if(b.checked)startCourse();render();
    }
  });
  ["am","pm"].forEach(g=>{
    $("all-"+g).addEventListener("click", ()=>{
      syncDay();
      const vis = boxes().filter(b => b.dataset.g===g && available(b.id));
      if(!vis.length){ render(); return; }
      const val = !vis.every(b => b.checked);
      vis.forEach(b => { if(b.id==="pm-az") setAd(today, val); else state[b.id] = val; });
      save(today, state);if(val)startCourse();render();
    });
  });
  document.addEventListener("click", e=>{
    const w = e.target.closest(".where");
    if(w){
      e.preventDefault(); e.stopPropagation();
      const li = w.closest("li"), more = li.querySelector(".more"), open = more.hidden;
      more.hidden = !open; w.setAttribute("aria-expanded", String(open));
      if(open) openIds.add(li.dataset.id); else openIds.delete(li.dataset.id);
      return;
    }
    const a = e.target.closest("[data-act]");
    if(a && a.closest("ol")){
      const li = a.closest("li"), id = li.dataset.id, e2 = eff(id), o = ov(id), act = a.dataset.act;
      if(act==="new"){ o.opened = today; saveCfg(); buildLists(); render(); buildEditor(); }
      else if(act==="out"){
        if(e2.next){ o.prod = e2.next; o.next = ""; o.opened = today; saveCfg(); buildLists(); render(); buildEditor(); }
        else { asking.add(id); const pa = li.querySelector(".pask"); pa.hidden = false; pa.querySelector("input").focus(); }
      } else if(act==="set"){
        const v = li.querySelector(".pask input").value.trim();
        if(v){ o.prod = v; o.next = ""; o.opened = today; saveCfg(); }
        asking.delete(id); buildLists(); render(); buildEditor();
      }
    }
  });
  document.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.closest && e.target.closest(".pask")){ e.preventDefault(); e.target.closest(".pask").querySelector("[data-act=set]").click(); } });

  $("cal-prev").addEventListener("click",()=>{ calOffset--; render(); });
  $("cal-next").addEventListener("click",()=>{ if(calOffset<1){ calOffset++; render(); } });
  $("cal-tabs").addEventListener("click", e=>{ const b = e.target.closest("[data-m]"); if(!b) return; calMode = b.dataset.m; ui("calMode", calMode); render(); });
  $("reset").addEventListener("click", async ()=>{
    if(!confirm("Снять все галочки за сегодня? Отметки других дней и записи дневника останутся.")) return;
    await Asya2.safety(); state = {}; save(today,state); render();
  });
  $("restart").addEventListener("click", async ()=>{
    if(!confirm("Начать курс азелаиновой кислоты заново? Старые отметки и дневник сохранятся, но перестанут учитываться для начала курса.")) return;
    await Asya2.safety();
    try{ localStorage.removeItem(PREFIX+"start"); }catch(e){}
    if(cfg.carePlans) rememberCarePlan();
    render();
  });
  document.addEventListener("visibilitychange", ()=>{
    if(document.visibilityState==="visible"){ syncDay(); render(); if(Object.keys(timers).length) wakeOn(); }
  });

  // ---------- таймеры: экран не гаснет, пока идут ----------
  const timers = {}; let tiv = null, wl = null;
  async function wakeOn(){ try{ if("wakeLock" in navigator && !wl){ wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", ()=>{ wl = null; }); } }catch(e){} }
  function wakeOff(){ try{ if(wl) wl.release(); }catch(e){} wl = null; }
  function updateTimers(){
    document.querySelectorAll(".timer").forEach(btn=>{
      const id = btn.dataset.for, end = timers[id];
      if(end && end !== "done"){ const left = Math.max(0, Math.round((end.at-Date.now())/1000)); btn.textContent = Math.floor(left/60)+":"+p2(left%60); btn.classList.add("running"); }
      else { btn.classList.remove("running"); btn.textContent = end==="done" ? "Готово" : "Таймер "+btn.dataset.min+" мин"; }
    });
  }
  function tick(){
    Object.keys(timers).forEach(id=>{
      const end = timers[id]; if(end==="done" || end.at > Date.now()) return;
      timers[id] = "done";
      setTimeout(()=>{ if(timers[id]==="done"){ delete timers[id]; updateTimers(); } }, 5000);
      syncDay();
      if(end.day!==today){
        const previous = load(end.day);
        if(!previous[id]){ previous[id] = true; save(end.day,previous); }
      } else if(available(id) && !state[id]){
        state[id] = true; save(today,state);
      }
      render();
      try{ navigator.vibrate && navigator.vibrate([300,150,300]); }catch(e){}
      try{ const c=new (window.AudioContext||window.webkitAudioContext)(), o=c.createOscillator(), g=c.createGain(); o.frequency.value=880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.2,c.currentTime); g.gain.exponentialRampToValueAtTime(.001,c.currentTime+1); o.start(); o.stop(c.currentTime+1); }catch(e){}
    });
    const running = Object.values(timers).some(v => v !== "done");
    if(!running){ wakeOff(); if(!Object.keys(timers).length){ clearInterval(tiv); tiv = null; } }
    updateTimers();
  }
  document.addEventListener("click", e=>{
    const btn = e.target.closest(".timer"); if(!btn) return;
    const id = btn.dataset.for;
    syncDay();
    if(!available(id)){ render(); return; }
    if(timers[id] && timers[id] !== "done"){ delete timers[id]; }
    else { timers[id] = {at:Date.now() + (+btn.dataset.min)*60000,day:today}; wakeOn(); if(!tiv) tiv = setInterval(tick, 1000); }
    tick();
  });

  // ---------- настройка шагов ----------
  function frequencyEditor(step){
    const f = C.frequency(step.frequency);
    return '<div class="ed-frequency">'
      +'<label class="fld">Периодичность<select data-frequency>'
      +[["daily","Каждый день"],["alternate","Через день"],["weekly","По дням недели"]]
        .map(([mode,label])=>'<option value="'+mode+'"'+(mode===f.mode?' selected':'')+'>'+label+'</option>').join("")
      +'</select></label>'
      +'<label class="fld"'+(f.mode==="alternate"?'':' hidden')+'>Дата начала<input type="date" data-frequency-start value="'+esc(f.start||today)+'"></label>'
      +'<div class="frequency-week" role="group" aria-label="Дни недели"'+(f.mode==="weekly"?'':' hidden')+'>'
      +WEEKDAYS.map((label,i)=>'<button type="button" class="mini" data-weekday="'+(i+1)+'" aria-pressed="'+(f.days||[]).includes(i+1)+'">'+label+'</button>').join("")
      +'</div></div>';
  }
  function updateFrequencyEditor(editor,f){
    const start = editor.querySelector("[data-frequency-start]");
    start.parentElement.hidden = f.mode!=="alternate";
    if(f.start) start.value = f.start;
    const week = editor.querySelector(".frequency-week");
    week.hidden = f.mode!=="weekly";
    week.querySelectorAll("[data-weekday]").forEach(b=>b.setAttribute("aria-pressed",String((f.days||[]).includes(+b.dataset.weekday))));
  }
  function buildEditor(){
    const box = $("ed"); box.innerHTML = "";
    ["am","pm"].forEach(g=>{
      const h = document.createElement("h4"); h.textContent = g==="am" ? "Утро" : "Вечер"; box.appendChild(h);
      const ul = document.createElement("ul");
      order(g).forEach((id, i, arr)=>{
        const e = eff(id), wait = e.kind==="wait", li = document.createElement("li");
        li.className = "ed-item"+(e.hidden?" off":""); li.dataset.id = id;
        const zsel = ZONES.map(([v,l])=>'<option value="'+v+'"'+((e.zone||"")===v?' selected':'')+'>'+l+'</option>').join('');
        li.innerHTML =
          '<div class="ed-row"><button type="button" class="mini" data-ed="up"'+(i?'':' disabled')+' aria-label="Выше">↑</button><button type="button" class="mini" data-ed="down"'+(i<arr.length-1?'':' disabled')+' aria-label="Ниже">↓</button>'
          +'<button type="button" class="ed-name" data-ed="open">'+esc(e.name)+'</button>'
          +'<label class="fchk"><input type="checkbox" data-f="show"'+(e.hidden?'':' checked')+'>видно</label></div>'
          +'<div class="ed-form"'+(edOpen.has(id)?'':' hidden')+'>'
          +'<label class="fld">Название<input data-f="name" value="'+esc(e.name)+'"></label>'
          +(wait ? '<label class="fld">Таймер, минут<input type="number" min="1" max="60" data-f="min" value="'+esc(e.min||5)+'"></label>' :
            '<label class="fld">Средство<input data-f="prod" value="'+esc(e.prod||"")+'"'+(id==="am-spf"?' placeholder="укажи своё средство"':'')+'></label>'
            +'<label class="fld">Когда закончится, перейду на<input data-f="next" value="'+esc(e.next||"")+'"></label>'
            +'<div class="fld2"><label class="fld">Дата вскрытия<input type="date" data-f="opened" value="'+esc(e.opened||"")+'"></label>'
            +'<label class="fld">Годно после вскрытия, мес<input type="number" min="1" max="60" data-f="pao" value="'+esc(e.pao||"")+'" placeholder="на банке: 6M, 12M"></label></div>')
          +frequencyEditor(e)
          +'<label class="fld">Подсказки (каждая с новой строки)<textarea rows="3" data-f="notes">'+esc(e.notes.join("\n"))+'</textarea></label>'
          +(wait ? '' : '<label class="fld">Схема на лице<select data-f="zone">'+zsel+'</select></label>'
            +'<label class="fchk"><input type="checkbox" data-f="opt"'+(e.opt?' checked':'')+'>необязательный шаг</label>')
          +'<div class="btns">'+(e.custom ? '<button type="button" class="mini danger" data-ed="del">Удалить шаг</button>'
            : '<button type="button" class="mini" data-ed="reset">Вернуть как было</button>')+'</div>'
          +'</div>';
        ul.appendChild(li);
      });
      box.appendChild(ul);
      const add = document.createElement("button"); add.type = "button"; add.className = "mini acc"; add.dataset.ed = "add"; add.dataset.g = g;
      add.textContent = "+ Добавить шаг: "+(g==="am"?"утро":"вечер"); box.appendChild(add);
    });
  }
  function setField(id, f, v){
    const o = ov(id);
    if(f==="show"){ o.hidden = !v; }
    else if(f==="pao" || f==="min"){ const x = parseInt(v,10); if(x>0) o[f] = x; else delete o[f]; }
    else if(f==="frequency" && v.mode==="daily") delete o.frequency;
    else o[f] = v;
    if(!["show","opt","frequency"].includes(f) || !rememberCarePlan()) saveCfg();
  }
  const edBox = $("ed");
  edBox.addEventListener("input", e=>{
    const f = e.target.dataset.f; if(!f) return;
    const li = e.target.closest(".ed-item"), id = li.dataset.id;
    setField(id, f, e.target.type==="checkbox" ? e.target.checked : e.target.value);
    if(f==="name") li.querySelector(".ed-name").textContent = e.target.value;
    if(f==="show") li.classList.toggle("off", !e.target.checked);
    buildLists(); render();
  });
  edBox.addEventListener("change", e=>{
    const input = e.target;
    if(!input.matches("[data-frequency],[data-frequency-start]")) return;
    syncDay();
    const id = input.closest(".ed-item").dataset.id;
    const editor = input.closest(".ed-frequency");
    const previous = C.frequency(eff(id).frequency);
    const next = input.matches("[data-frequency-start]")
      ? C.frequency({mode:"alternate",start:input.value})
      : C.frequency({mode:input.value,start:today,days:[C.weekday(today)]});
    if(input.matches("[data-frequency-start]") && next.mode!=="alternate"){
      input.value = previous.start;
      return;
    }
    setField(id,"frequency",next);
    updateFrequencyEditor(editor,next);
    render();
  });
  edBox.addEventListener("click", e=>{
    const day = e.target.closest("[data-weekday]");
    if(day){
      const id = day.closest(".ed-item").dataset.id;
      const f = C.frequency(eff(id).frequency);
      const n = +day.dataset.weekday;
      const next = C.frequency({mode:"weekly",days:f.days.includes(n)?f.days.filter(d=>d!==n):[...f.days,n]});
      setField(id,"frequency",next);
      updateFrequencyEditor(day.closest(".ed-frequency"),next);
      render();
      return;
    }
    const b = e.target.closest("[data-ed]"); if(!b) return;
    const act = b.dataset.ed, li = b.closest(".ed-item"), id = li && li.dataset.id;
    if(act==="open"){ const f = li.querySelector(".ed-form"); f.hidden = !f.hidden; if(f.hidden) edOpen.delete(id); else edOpen.add(id); return; }
    if(act==="up" || act==="down"){
      const g = raw(id).g, o = order(g), i = o.indexOf(id), j = act==="up" ? i-1 : i+1;
      if(j<0 || j>=o.length) return;
      [o[i],o[j]] = [o[j],o[i]]; cfg.order[g] = o;
    } else if(act==="reset"){ delete cfg.steps[id]; }
    else if(act==="del"){
      if(!b.dataset.armed){ b.dataset.armed = "1"; b.textContent = "Точно удалить?"; setTimeout(()=>{ if(b.isConnected){ delete b.dataset.armed; b.textContent = "Удалить шаг"; } }, 4000); return; }
      cfg.custom = cfg.custom.filter(s => s.id!==id);
    } else if(act==="add"){
      const g = b.dataset.g, nid = "c"+Date.now().toString(36);
      cfg.custom.push({id:nid, g, name:"Новый шаг", prod:"", notes:""});
      cfg.order[g] = order(g); edOpen.add(nid);
      if(!rememberCarePlan()) saveCfg();
      buildEditor(); buildLists(); render();
      const inp = edBox.querySelector('.ed-item[data-id="'+nid+'"] [data-f=name]'); if(inp){ inp.focus(); inp.select(); }
      return;
    }
    if(!["reset","del"].includes(act) || !rememberCarePlan()) saveCfg();
    buildEditor(); buildLists(); render();
  });

  // ---------- резервная копия ----------
  (function(){
    const st = $("bk-status");
    function stamp(){ try{ const d=localStorage.getItem(PREFIX+"lastBackup"); if(d) st.textContent="Последняя копия: "+new Date(d).toLocaleDateString("ru-RU",{day:"numeric",month:"long"})+". Скачивай новую раз в неделю."; }catch(e){} }
    function collect(){ const data={};
      try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k && k.startsWith(PREFIX) && k!==PREFIX+"lastBackup") data[k]=localStorage.getItem(k); } }catch(e){}
      return data; }
    try{ if(window.YDS) YDS.init({app:"asya-uhod",title:"Уход Аси",cid:"02760b58a041462481b0b3fd09c33d7b",redir:"https://sofaleya.github.io/asya-uhod/",prefix:PREFIX,exclude:[PREFIX+"lastBackup"],accent:"#BFC2D5",accentText:"#fff"}); }catch(e){}
    try{ if(window.TGBK) TGBK.init({app:"asya-uhod",title:"Уход Аси",accent:"var(--accent)",accentText:"var(--bg)",
      file:d=>"uhod-asya-"+d+".json",
      data:async()=>{ const data=collect(); if(!Object.keys(data).length)return '';const payload=JSON.stringify({app:'asya-uhod',v:2,data,photos:await Asya2.photosExport()});if(payload.length>24*1024*1024)throw Error('Копия больше 24 МБ. Уменьши фотографии.');return payload; }}); }catch(e){}
    $("bk-save").addEventListener("click",()=>Asya2.exportBackup());
    $("bk-file").addEventListener("change",async e=>{
      const f=e.target.files[0]; if(!f)return;
      try { await Asya2.importBackup(JSON.parse(await f.text())); }
      catch(err){ st.textContent="Ошибка восстановления: "+err.message; }
      e.target.value="";
    });
    stamp();
  })();

  if(cfg.carePlans) rememberCarePlan();
  buildLists(); buildEditor(); render();
  Asya2.init({DEF,eff,order,get cfg(){return cfg},get state(){return state},get today(){return today},get sel(){return sel},refreshDay(){const before=today;syncDay();if(before===today)return false;render();return true},select(k){syncDay();sel=k;calOffset=(kDate(k).getFullYear()-kDate(today).getFullYear())*12+kDate(k).getMonth()-kDate(today).getMonth();render();},saveCfg,buildLists,buildEditor,render,reload(){cfg=loadCfg();state=load(today);if(cfg.carePlans)rememberCarePlan();buildLists();buildEditor();render()},clearMigrationError(){migrationError="";window.__asyaMigrationError=""},get migrationError(){return migrationError}});
})();
