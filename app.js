/* ChloeMotion: lógica de la app. Todo se guarda en el teléfono (localStorage). */
{
const D = window.DF;
/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d); };
const todayKey = () => keyOf(new Date());
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const DOW = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const r0 = n => Math.round(num(n));
const fmt = n => r0(n).toLocaleString('es-CL');
const d1 = n => (Math.round(num(n) * 10) / 10).toLocaleString('es-CL');
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o ?? {}));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const longDate = k => { const d = parseKey(k); return `${DOW[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
const shortDate = k => `${parseKey(k).getDate()}/${parseKey(k).getMonth() + 1}`;
const LS = {
  get(k, d) { try { const v = localStorage.getItem('duplafit:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('duplafit:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('duplafit:' + k); } catch {} }
};
const DEF_GOALS = { kcal: 2000, p: 140, c: 200, f: 60, water: 2500 };
const CATS = { prot: 'Proteínas', lac: 'Lácteos', carb: 'Carbohidratos', veg: 'Verduras y frutas', gras: 'Grasas', otro: 'Salsas y otros' };
const ICON = {
  check: '<svg viewBox="0 0 24 24" class="ico"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  hoy: '<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  ent: '<svg viewBox="0 0 24 24" class="ico"><path d="M6 6v12M3 9v6M18 6v12M21 9v6M6 12h12"/></svg>',
  cal: '<svg viewBox="0 0 24 24" class="ico"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  coc: '<svg viewBox="0 0 24 24" class="ico"><path d="M2 11h20M4 11v6a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6M9 7c0-1 1-1.5 1-2.5M14 7c0-1 1-1.5 1-2.5"/></svg>',
  plan: '<svg viewBox="0 0 24 24" class="ico"><path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1"/><circle cx="16" cy="6" r="2.5"/><circle cx="10" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="ico" style="width:18px;height:18px"><path d="M8 5l11 7-11 7z"/></svg>',
  glass: f => `<svg viewBox="0 0 30 38"><path d="M4 3h22l-3 31a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" fill="${f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" opacity="${f ? 1 : .45}"/></svg>`
};
const TABS = [['hoy', 'Hoy'], ['ent', 'Entreno'], ['cal', 'Calendario'], ['coc', 'Cocina'], ['plan', 'Plan']];

/* ---------- estado ---------- */
const S = {
  uid: null, prof: null, plan: null, days: {}, pantry: [],
  tab: 'hoy', date: todayKey(), seg: 'armar', calM: todayKey().slice(0, 7), calSel: todayKey(),
  rt: 'Todas', rp: 'Todos', ct: 'Todas', fq: '', rem: 'ame', dirty: false,
  bld: { date: todayKey(), slot: 'Almuerzo', sel: [], both: false, style: 0 }
};
const P = () => D.PROFILES[S.uid] || { name: '?', color: '#ff5a3c' };
const goals = () => ({ ...DEF_GOALS, ...(S.prof?.goals || {}) });
const dayOf = k => S.days[k] || {};
const fromTemplate = uid => { const t = D.PLANS[uid] || {}; return { week: clone(t.week || {}), meals: clone(t.meals || []), water: clone(t.water || { from: '08:00', to: '22:00', every: 2, glass: 250 }), gymTime: t.gymTime || '19:00' }; };

/* ---------- guardado ---------- */
let warned = false;
function store(k, v) { if (!LS.set(k, v) && !warned) { warned = true; toast('No se pudo guardar en este teléfono. Revisa que no estés en navegación privada.'); } }
const saveProf = () => store('prof:' + S.uid, S.prof);
const savePlan = () => store('plan:' + S.uid, S.plan);
const saveDays = () => store('days:' + S.uid, S.days);
const savePantry = () => store('pantry', S.pantry);
function editDay(fn, k = S.date) { const d = clone(dayOf(k)); d.date = k; fn(d); S.days[k] = d; saveDays(); return d; }
function login(uid) {
  S.uid = uid; LS.set('me', uid);
  S.prof = LS.get('prof:' + uid, null) || { goals: clone(D.PLANS[uid]?.goals || DEF_GOALS) };
  S.plan = LS.get('plan:' + uid, null);
  if (!S.plan) { S.plan = fromTemplate(uid); savePlan(); saveProf(); }
  else if (S.plan.meals?.some(m => !m.it)) { const tm = D.PLANS[uid]?.meals || []; let ch = false; S.plan.meals.forEach(m => { if (m.it) return; const t = tm.find(x => x.n === m.n && x.d === m.d); if (t?.it) { m.it = clone(t.it); ch = true; } }); if (ch) savePlan(); }
  S.days = LS.get('days:' + uid, {});
  S.tab = 'hoy'; S.date = todayKey(); S.rp = P().name;
}

/* ---------- cálculos ---------- */
function eaten(k) {
  const d = dayOf(k), t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const m of [...Object.values(d.meals || {}), ...(d.extra || [])]) { if (!m) continue; t.kcal += num(m.kcal); t.p += num(m.p); t.c += num(m.c); t.f += num(m.f); }
  return t;
}
const workDone = k => !!dayOf(k).work?.done;
const routineFor = k => { const r = S.plan.week?.[parseKey(k).getDay()]; return r && r.ex?.length ? r : null; };
const hasData = s => s.kg !== '' || s.r !== '';
function lastFor(name, before) {
  const n = norm(name);
  for (const k of Object.keys(S.days).sort().reverse()) {
    if (k >= before) continue;
    const ex = S.days[k].work?.ex?.find(e => norm(e.n) === n && e.sets?.some(hasData));
    if (ex) return { k, ex };
  }
  return null;
}
function history(name) {
  const n = norm(name), out = [];
  for (const k of Object.keys(S.days).sort().reverse()) { const ex = S.days[k].work?.ex?.find(e => norm(e.n) === n); if (ex?.sets?.some(hasData)) out.push({ k, ex }); }
  return out;
}
const lastKg = (last, i) => last ? String(last.ex.sets[i]?.kg || last.ex.sets.filter(s => s.kg !== '').at(-1)?.kg || '') : '';
const setTxt = s => `${s.kg !== '' && s.kg != null ? s.kg + ' kg' : '—'} × ${s.r !== '' && s.r != null ? s.r : '—'}`;
function lastWeight(before) { for (const k of Object.keys(S.days).sort().reverse()) if (k < before && S.days[k].weight) return { k, w: S.days[k].weight }; return null; }
function guessCat(n) {
  const s = norm(n);
  if (/aceite|palta|nuez|nueces|almendra|mani|semilla|chia|aceituna/.test(s)) return 'gras';
  if (/pollo|pechuga|carne|vacuno|posta|cerdo|lomo|pavo|atun|salmon|pescado|huevo|jurel|tofu|proteina en polvo|whey|jamon|merluza|camaron|molida|asiento|hamburguesa/.test(s)) return 'prot';
  if (/leche|yog|queso|quesillo|kefir|mantequilla|crema|goodnes/.test(s)) return 'lac';
  if (/arroz|avena|pan\b|marraqueta|hallulla|fideo|pasta|spaghetti|papa|camote|quinoa|tortilla|cereal|lenteja|garbanzo|poroto|harina|choclo|granola|wrap/.test(s)) return 'carb';
  if (/tomate|lechuga|cebolla|zanahoria|brocoli|espinaca|pepino|pimenton|zapallo|manzana|platano|naranja|frutilla|limon|fruta|verdura|champi|ajo|apio|repollo|arandano|kiwi|pera|betarraga|coliflor|cereza|berries|durazno|uva|melon|sandia|mango|pina|palmito|sofrito/.test(s)) return 'veg';
  return 'otro';
}
function parseItem(line) {
  const s = String(line).replace(/^[\s\-•*·]+/, '').trim(); if (!s) return null;
  const m = s.match(/^([\d.,\/½¼]+\s*(kg|kilos?|g|gr|grs|gramos|l|lt|lts|litros?|ml|cc|un|unid|unidades|u|uds?|tarros?|latas?|paquetes?|bolsas?|docenas?|cajas?|bandejas?)?\.?)\s+(de\s+)?(.+)$/i);
  const it = m ? { n: m[4].trim(), q: m[1].trim() } : { n: s, q: '' };
  it.n = it.n.charAt(0).toUpperCase() + it.n.slice(1);
  return it;
}
function seedPantry() { return D.PANTRY.map(([n, q, cat]) => ({ id: rid(), n, q, cat })); }
const pantryHas = k => { const nk = norm(k); return S.pantry.some(x => norm(x.n).includes(nk) || nk.includes(norm(x.n))); };
const guide = n => D.EX[norm(n)] || null;
const videoUrl = n => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`cómo hacer ${n} técnica correcta`);

/* ---------- UI comunes ---------- */
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2800); }
function bar(label, val, goal, color) {
  const pct = goal ? Math.min(100, val / goal * 100) : 0;
  return `<div class="bar"><div class="l"><span>${label}</span><span><b style="${val > goal * 1.1 ? 'color:var(--acc2)' : ''}">${fmt(val)}</b> / ${fmt(goal)} g</span></div><div class="t"><i style="width:${pct}%;background:${color}"></i></div></div>`;
}
function ring(val, goal) {
  const r = 56, c = 2 * Math.PI * r, pct = goal ? Math.min(1, val / goal) : 0, over = val > goal * 1.05;
  return `<div class="ring"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--line)" stroke-width="12"/>${pct > 0 ? `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${over ? 'var(--acc2)' : 'var(--acc)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * pct} ${c}"/>` : ''}</svg><div class="in"><b>${fmt(val)}</b><span>de ${fmt(goal)} kcal</span></div></div>`;
}
const macLine = m => `<div class="mac"><span><b>${fmt(m.kcal)}</b> kcal</span><span>P <b>${fmt(m.p)}</b> g</span><span>C <b>${fmt(m.c)}</b> g</span><span>G <b>${fmt(m.f)}</b> g</span></div>`;
function sheet(title, body, onSubmit, label = 'Guardar') {
  $('#sheet').innerHTML = `<form class="sh" id="shf" novalidate><div class="shh"><h2>${esc(title)}</h2><button type="button" class="del" data-act="close" aria-label="Cerrar">×</button></div><div class="shb">${body}</div>${onSubmit ? `<div class="shf"><button class="btn pri" type="submit">${esc(label)}</button></div>` : ''}</form>`;
  $('#sheet').hidden = false; S.onSubmit = onSubmit; document.body.style.overflow = 'hidden';
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; S.onSubmit = null; document.body.style.overflow = ''; render(); }

/* ---------- vistas ---------- */
function header() {
  const tb = $('#tabs');
  if (!S.uid) { $('#who').innerHTML = ''; $('#ttl').textContent = 'ChloeMotion'; $('#sub').textContent = 'Dieta, gimnasio y agua para los dos'; tb.hidden = true; return; }
  tb.hidden = false;
  $('#who').innerHTML = `<button data-act="switch" aria-pressed="true" aria-label="Cambiar de perfil"><span class="av" style="background:${P().color}">${esc(P().name[0])}</span>${esc(P().name)}</button>`;
  const titles = { hoy: S.date === todayKey() ? 'Hoy' : DOW[parseKey(S.date).getDay()], ent: 'Entreno', cal: 'Calendario', coc: 'Cocina', plan: 'Mi plan' };
  $('#ttl').textContent = titles[S.tab];
  const subs = { hoy: longDate(S.date), ent: longDate(S.date), cal: 'Tus entrenos, día a día', coc: 'Despensa, recetas y macros por gramo', plan: 'Metas, rutina, comidas y recordatorios' };
  $('#sub').textContent = subs[S.tab];
  tb.innerHTML = TABS.map(([id, l]) => `<button data-act="tab" data-id="${id}" ${S.tab === id ? 'aria-current="page"' : ''}>${ICON[id]}<span>${l}</span></button>`).join('');
}
function vLogin() {
  return `<div class="card"><img class="hero-logo" src="logo-160.png" alt="Logo de ChloeMotion" width="120" height="120"><h2>¿Quién eres?</h2><p class="sm mute" style="margin:4px 0 14px">Toca tu nombre. Este teléfono lo recordará y entrarás directo a tu rutina y tu dieta.</p>
  <div style="display:grid;gap:10px">${Object.entries(D.PROFILES).map(([id, p]) => { const g = D.PLANS[id].goals; return `<button class="btn full" style="justify-content:flex-start;gap:14px;min-height:72px;text-align:start" data-act="login" data-id="${id}"><span class="av" style="width:48px;height:48px;font-size:22px;background:${p.color}">${esc(p.name[0])}</span><span><b style="font-size:20px">${esc(p.name)}</b><br><span class="sm mute">${esc(p.sub)} · ${fmt(g.kcal)} kcal · ${g.p} g de proteína</span></span></button>`; }).join('')}</div></div>
  <div class="card"><h3>Ponla como app en el iPhone</h3><ol class="sm" style="margin:8px 0 0;padding-left:20px"><li>Abre este link en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadrado con la flecha).</li><li>Elige <b>«Añadir a pantalla de inicio»</b>.</li></ol><p class="sm mute" style="margin:8px 0 0">Ábrela siempre desde ese ícono: así tus registros se guardan sin borrarse.</p></div>`;
}
function weekStrip() {
  const d = parseKey(S.date), mon = addDays(S.date, -((d.getDay() + 6) % 7)), t = todayKey();
  let h = `<div class="week"><button data-act="wk" data-n="-7" aria-label="Semana anterior">‹</button>`;
  for (let i = 0; i < 7; i++) {
    const k = addDays(mon, i), dd = parseKey(k);
    h += `<button class="d${k === t ? ' today' : ''}" data-act="day" data-k="${k}" ${k === S.date ? 'aria-current="date"' : ''} aria-label="${longDate(k)}"><span>${DL[dd.getDay()]}</span><b>${dd.getDate()}</b><span class="dots">${workDone(k) ? `<i style="background:${P().color}"></i>` : routineFor(k) ? '<i style="background:var(--line)"></i>' : ''}</span></button>`;
  }
  return h + `<button data-act="wk" data-n="7" aria-label="Semana siguiente">›</button></div>`;
}
function vHoy() {
  const g = goals(), d = dayOf(S.date), e = eaten(S.date), plan = S.plan;
  const glass = num(plan.water?.glass) || 250, water = num(d.water), nG = Math.min(16, Math.ceil(g.water / glass)), filled = Math.floor(water / glass);
  const rt = routineFor(S.date), w = d.work;
  let h = `<div class="card">${weekStrip()}</div>`;
  h += `<div class="card"><div class="hero">${ring(e.kcal, g.kcal)}<div class="bars">${bar('Proteína', e.p, g.p, 'var(--acc)')}${bar('Carbohidratos', e.c, g.c, '#f2a93b')}${bar('Grasas', e.f, g.f, 'var(--b)')}</div></div>${leftLine(e, g)}</div>`;
  h += askCard();
  h += schedCard();
  h += `<div class="card water"><div class="hd"><div><div class="wbig">${fmt(water)} <span class="sm">/ ${fmt(g.water)} ml</span></div><div class="sm mute">Agua · vaso de ${glass} ml</div></div>${water >= g.water ? '<span class="tag">Meta lograda</span>' : ''}</div>
  <div class="glasses">${Array.from({ length: nG }, (_, i) => `<button data-act="glass" data-i="${i}" aria-label="Vaso ${i + 1}">${ICON.glass(i < filled)}</button>`).join('')}</div>
  <div class="btns"><button class="btn w" data-act="water" data-n="${glass}">+ ${glass} ml</button><button class="btn" data-act="water" data-n="500">+ 500 ml</button><button class="btn ghost" data-act="water" data-n="-${glass}" aria-label="Quitar un vaso">−</button></div></div>`;
  const title = w?.title || rt?.title, nOk = (w?.ex || []).reduce((a, x) => a + (x.sets || []).filter(s => s.ok).length, 0);
  h += `<div class="card work"><div class="hd"><div><div class="sm mute">Entreno de ${DOW[parseKey(S.date).getDay()].toLowerCase()}</div><h2>${esc(title || 'Día de descanso')}</h2></div>${w?.done ? '<span class="tag">Hecho</span>' : ''}</div>
  <p class="sm mute" style="margin:0 0 12px">${w?.ex?.length ? `${w.ex.length} ejercicios · ${nOk} serie${nOk === 1 ? '' : 's'} hecha${nOk === 1 ? '' : 's'}` : rt ? rt.ex.map(x => esc(x.n)).join(' · ') : 'Descansa o sal a caminar. Si igual entrenas, puedes registrarlo.'}</p>
  <button class="btn" data-act="tab" data-id="ent">${w?.done ? 'Ver lo que hice' : w ? 'Seguir entreno' : rt ? 'Empezar entreno' : 'Registrar entreno'}</button></div>`;
  h += `<div class="card"><div class="hd"><h2>Comidas</h2><button class="btn" data-act="add-food">+ Agregar</button></div>`;
  plan.meals.forEach((pm, i) => {
    const sw = d.swap?.[i], m = sw || pm, ate = d.meals?.[i], done = !!ate, adj = ate && Math.abs(num(ate.kcal) - num(m.kcal)) > 5;
    h += `<div class="meal"><button class="chk" data-act="meal" data-i="${i}" aria-pressed="${done}" aria-label="Marcar ${esc(m.n)}">${ICON.check}</button><div><div class="n">${esc(mealTime(d, i, pm))} · ${esc(sw ? `${pm.n}: ${sw.n}` : pm.n || 'Comida')}${sw ? ' <span class="tag">Cambiada</span>' : ''}${adj ? ' <span class="tag">Ajustada</span>' : ''}</div>${m.d ? `<div class="sm">${esc(m.d)}</div>` : ''}${macLine(m)}${adj ? `<div class="sm" style="margin-top:4px"><b>Comiste:</b> ${ate.items ? esc(ate.items.map(x => `${fmt(x.g)} g ${shortFood(x.f)}`).join(' + ')) : `${Math.round(num(ate.factor) * 100)}% de la porción`} · <b>${fmt(ate.kcal)}</b> de ${fmt(m.kcal)} kcal · P <b>${fmt(ate.p)}</b> de ${fmt(m.p)} g</div>` : ''}<div class="btns" style="margin-top:4px"><button class="lnk sm" data-act="eat" data-i="${i}">${done ? 'Corregir cantidades' : '¿Comiste otra cantidad?'}</button><button class="lnk sm" data-act="swap-open" data-i="${i}">Cambiar comida</button>${sw ? `<button class="lnk sm" data-act="unswap" data-i="${i}">Volver al plan</button>` : ''}</div></div></div>`;
  });
  (d.extra || []).forEach((m, i) => { h += `<div class="meal"><button class="chk" aria-pressed="true" data-act="extra-del" data-i="${i}" aria-label="Quitar ${esc(m.n)}">${ICON.check}</button><div><div class="n">${esc(m.n)} <span class="tag">Extra</span></div>${macLine(m)}</div></div>`; });
  if (!plan.meals.length && !(d.extra || []).length) h += `<p class="mute sm" style="margin:0">No hay comidas en tu plan. Agrégalas en Mi plan.</p>`;
  h += `</div>`;
  if (S.date === todayKey()) h += `<div class="card" style="background:var(--soft);border-color:transparent"><h2>¿Qué descongelas para mañana?</h2><p class="sm" style="margin:6px 0 12px">Marca lo que vas a sacar del congelador o lo que tienes, y te armo el almuerzo o la cena de mañana con tus gramos.</p><button class="btn pri" data-act="thaw">Armar comida de mañana</button></div>`;
  const lw = lastWeight(S.date);
  h += `<div class="card"><div class="hd"><h2>Peso</h2><span class="sm mute">${lw ? `Anterior: ${esc(lw.w)} kg (${shortDate(lw.k)})` : ''}</span></div>
  <div class="g2"><input id="weight" inputmode="decimal" placeholder="kg de hoy" value="${esc(d.weight ?? '')}" aria-label="Peso en kilos"><button class="btn" data-act="weight">Guardar peso</button></div></div>`;
  return h;
}
function workFromPlan(k, rt) {
  return { title: rt?.title || 'Entreno libre', done: false, note: '', ex: (rt?.ex || []).map(x => ({ n: x.n, s: x.s, r: x.r || '', ...(x.t ? { t: x.t } : {}), sets: Array.from({ length: Math.max(1, r0(x.s) || 3) }, () => ({ kg: '', r: '', ok: false })) })) };
}
const curWork = () => dayOf(S.date).work || workFromPlan(S.date, routineFor(S.date));
function editWork(fn) { editDay(d => { if (!d.work) d.work = workFromPlan(S.date, routineFor(S.date)); fn(d.work); }); }
function vEnt() {
  const w = curWork(), opts = Object.entries(S.plan.week || {}).filter(([, r]) => r?.ex?.length);
  let h = `<div class="card">${weekStrip()}</div>`;
  h += `<div class="card"><div class="hd"><div><div class="sm mute">${esc(longDate(S.date))}</div><h2>${esc(w.title)}</h2></div>${w.done ? '<span class="tag">Hecho</span>' : ''}</div>`;
  if (opts.length && !w.done) h += `<label class="f">Hacer otra rutina hoy<select id="rsel" data-in="routine"><option value="">— Elegir —</option>${opts.map(([dw, r]) => `<option value="${dw}">${DOW[dw]}: ${esc(r.title)}</option>`).join('')}</select></label>`;
  h += `<p class="sm mute" style="margin:8px 0 0">Toca el nombre de un ejercicio para ver cómo se hace. Al marcar una serie sin escribir, se completa con el peso de la vez pasada.</p></div>`;
  if (!w.ex.length) h += `<div class="card empty"><h3>Sin ejercicios para hoy</h3><p class="sm mute">Agrega ejercicios abajo o elige otra rutina.</p></div>`;
  w.ex.forEach((x, ei) => {
    const last = lastFor(x.n, S.date), isCardio = /cardio|caminata|bici|piscina/i.test(x.n);
    h += `<div class="card ex"><div class="hd" style="margin:0;align-items:flex-start"><div><button class="lnk" data-act="hist" data-n="${esc(x.n)}"><h3>${esc(x.n)}</h3></button><div class="sm mute">${x.s ? `Meta: ${esc(x.s)} × ${esc(x.r || '?')}` : ''}</div>${x.t ? `<div class="sm" style="margin-top:2px">${esc(x.t)}</div>` : ''}</div><button class="del" data-act="ex-del" data-i="${ei}" aria-label="Quitar ejercicio">×</button></div>
    <input id="xn-${ei}" data-in="exnote" data-n="${esc(x.n)}" value="${esc(exNote(x.n))}" placeholder="Nota fija: máquina, asiento, agarre, molestias…" aria-label="Nota de ${esc(x.n)}" style="min-height:40px;padding:8px 10px">
    <div class="btns"><button class="btn ghost" style="min-height:36px;padding:4px 12px" data-act="hist" data-n="${esc(x.n)}">Cómo se hace</button><a class="btn ghost" style="min-height:36px;padding:4px 12px" href="${videoUrl(x.n)}" target="_blank" rel="noopener">${ICON.play} Ver video</a></div>
    ${last ? `<div class="last">Última vez (${shortDate(last.k)}): ${last.ex.sets.map(setTxt).join(' · ')}</div>` : ''}
    <div class="sethd"><span>#</span><span>${isCardio ? 'Minutos' : 'Kilos'}</span><span>${isCardio ? 'Nivel' : 'Repes'}</span><span>Hecha</span></div>
    ${x.sets.map((s, si) => `<div class="set"><span class="i">${si + 1}</span><input id="kg-${ei}-${si}" data-in="kg" data-e="${ei}" data-s="${si}" inputmode="decimal" value="${esc(s.kg)}" placeholder="${esc(lastKg(last, si) || (isCardio ? 'min' : 'kg'))}" aria-label="${isCardio ? 'Minutos' : 'Kilos'} serie ${si + 1}"><input id="r-${ei}-${si}" data-in="r" data-e="${ei}" data-s="${si}" inputmode="numeric" value="${esc(s.r)}" placeholder="${esc(isCardio ? '—' : String(x.r || '').match(/\d+/)?.[0] || 'reps')}" aria-label="${isCardio ? 'Nivel' : 'Repeticiones'} serie ${si + 1}"><button class="chk" data-act="set-ok" data-e="${ei}" data-s="${si}" aria-pressed="${!!s.ok}" aria-label="Serie ${si + 1} hecha">${ICON.check}</button></div>`).join('')}
    <div class="btns"><button class="btn ghost" data-act="set-add" data-e="${ei}">+ Serie</button>${x.sets.length > 1 ? `<button class="btn ghost" data-act="set-del" data-e="${ei}">− Serie</button>` : ''}</div></div>`;
  });
  h += `<div class="card"><form id="exf" class="g2" style="grid-template-columns:minmax(0,1fr) auto"><input name="n" id="exn" placeholder="Agregar ejercicio" aria-label="Nombre del ejercicio" list="exlist"><button class="btn">Agregar</button></form><datalist id="exlist">${allExercises().map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>`;
  h += `<div class="card"><label class="f">Notas del entreno<textarea id="wnote" data-in="note" style="min-height:70px" placeholder="Cómo te sentiste, molestias, energía…">${esc(w.note || '')}</textarea></label></div>`;
  h += `<button class="btn ${w.done ? '' : 'pri'} full" data-act="work-done">${w.done ? 'Marcar como no terminado' : 'Terminar entreno'}</button>`;
  return h;
}
function allExercises() {
  const set = new Set();
  Object.values(D.PLANS).forEach(p => Object.values(p.week).forEach(r => r.ex.forEach(x => set.add(x.n))));
  Object.values(S.plan.week || {}).forEach(r => (r?.ex || []).forEach(x => set.add(x.n)));
  Object.values(S.days).forEach(d => (d.work?.ex || []).forEach(x => set.add(x.n)));
  return [...set].filter(Boolean).sort();
}
function vCal() {
  const [y, m] = S.calM.split('-').map(Number), first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, t = todayKey(), g = goals();
  let h = `<div class="card"><div class="hd"><button class="btn ghost" data-act="cal" data-n="-1" aria-label="Mes anterior">‹</button><h2>${MES[m - 1].replace(/^./, c => c.toUpperCase())} ${y}</h2><button class="btn ghost" data-act="cal" data-n="1" aria-label="Mes siguiente">›</button></div><div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<div class="h">${x}</div>`).join('')}`;
  for (let i = 0; i < 42; i++) {
    const dd = new Date(y, m - 1, 1 - off + i), k = keyOf(dd), out = dd.getMonth() !== m - 1;
    if (i >= 35 && out) break;
    const dot = workDone(k) ? `<i style="background:${P().color}"></i>` : '', wd = num(dayOf(k).water) >= g.water ? '<i style="background:var(--water)"></i>' : '';
    h += `<button class="${k === t ? 'today' : ''}${out ? ' out' : ''}" data-act="cal-day" data-k="${k}" ${k === S.calSel ? 'aria-current="date"' : ''} aria-label="${longDate(k)}"><span>${dd.getDate()}</span><span class="dots">${dot}${wd}</span></button>`;
  }
  const inMonth = Object.keys(S.days).filter(k => k.startsWith(S.calM));
  h += `</div><div class="legend"><span><i style="background:${P().color}"></i>Entrenaste</span><span><i style="background:var(--water)"></i>Meta de agua</span></div></div>`;
  h += `<div class="card"><h2 style="margin-bottom:10px">Este mes</h2><div class="stat"><div><b style="color:${P().color}">${inMonth.filter(workDone).length}</b><span>entrenos</span></div><div><b>${inMonth.filter(k => num(dayOf(k).water) >= g.water).length}</b><span>días con meta de agua</span></div><div><b>${(() => { const ws = inMonth.filter(k => num(dayOf(k).weight)).sort(); if (ws.length < 2) return '—'; const dlt = num(dayOf(ws.at(-1)).weight) - num(dayOf(ws[0]).weight); return (dlt > 0 ? '+' : '') + d1(dlt); })()}</b><span>kg este mes</span></div></div></div>`;
  const d = dayOf(S.calSel), e = eaten(S.calSel), w = d.work;
  h += `<div class="card"><div class="hd"><h2>${esc(longDate(S.calSel))}</h2><button class="btn" data-act="cal-go">Abrir día</button></div>`;
  if (w?.ex?.some(x => x.sets?.some(hasData))) h += `<div class="sm mute">${esc(w.title)}${w.done ? ' · terminado' : ''}</div><ul class="exl">${w.ex.filter(x => x.sets?.some(hasData)).map(x => `<li><b>${esc(x.n)}</b>: ${x.sets.filter(hasData).map(setTxt).join(' · ')}</li>`).join('')}</ul>`;
  else h += `<div class="sm mute">Sin ejercicios registrados</div>`;
  if (w?.note) h += `<p class="sm" style="margin:8px 0 0">Notas: ${esc(w.note)}</p>`;
  h += `<div class="mac" style="margin-top:8px"><span>Agua <b>${fmt(d.water || 0)}</b> ml</span><span><b>${fmt(e.kcal)}</b> kcal</span><span>P <b>${fmt(e.p)}</b> g</span>${d.weight ? `<span>Peso <b>${esc(d.weight)}</b> kg</span>` : ''}</div></div>`;
  return h;
}

function vCoc() {
  let h = `<div class="seg" role="group" aria-label="Cocina">${[['armar', 'Armar'], ['rec', 'Recetas'], ['inv', 'Despensa'], ['tabla', 'Tabla']].map(([id, l]) => `<button data-act="seg" data-id="${id}" aria-pressed="${S.seg === id}">${l}</button>`).join('')}</div>`;
  if (S.seg === 'armar') h += vArmar();
  else if (S.seg === 'inv') {
    h += `<div class="card"><form id="panf" class="g2" style="grid-template-columns:minmax(0,1fr) auto"><input name="t" id="pant" placeholder="Ej: 1 kg pechuga de pollo" aria-label="Alimento y cantidad"><button class="btn pri">Agregar</button></form>
    <div class="btns" style="margin-top:10px"><button class="btn" data-act="paste">Pegar una lista</button></div></div>`;
    h += `<div class="card"><details><summary>Conviene comprar (${D.COMPRAS.length})</summary><ul class="exl" style="margin-top:8px">${D.COMPRAS.map(x => `<li><b>${esc(x.n)}</b> · <span class="mute">${esc(x.why)}</span></li>`).join('')}</ul></details></div>`;
    if (!S.pantry.length) h += `<div class="card empty"><h3>La despensa está vacía</h3><p class="mute sm">Anota lo que hay en la casa para que «¿Qué cocino?» sepa qué recetas puedes hacer.</p><button class="btn" data-act="pan-reset">Cargar lo de las fotos</button></div>`;
    else {
      h += `<div class="card"><div class="hd"><h2>${S.pantry.length} alimentos</h2><span class="sm mute">Toca la cantidad para editar</span></div>`;
      for (const [c, label] of Object.entries(CATS)) {
        const items = S.pantry.filter(x => (x.cat || 'otro') === c).sort((a, b) => a.n.localeCompare(b.n));
        if (!items.length) continue;
        h += `<div class="cat">${label}</div>` + items.map(x => `<div class="item"><span>${esc(x.n)}</span><button class="q" data-act="pan-edit" data-id="${esc(x.id)}">${esc(x.q || 'cantidad')}</button><button class="del" data-act="pan-del" data-id="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">×</button></div>`).join('');
      }
      h += `</div>`;
    }
  } else if (S.seg === 'cook') {
    const tipos = ['Todas', ...new Set(D.RECIPES.map(r => r.tipo))];
    h += `<div class="card"><h2>Con lo que tienen en casa</h2><p class="sm mute" style="margin:4px 0 10px">Ordenadas según cuántos ingredientes hay en la despensa. Primero las pensadas para ${esc(P().name)}.</p><div class="chips" role="group" aria-label="Tipo de comida">${tipos.map(t => `<button data-act="ct" data-v="${esc(t)}" aria-pressed="${S.ct === t}">${esc(t)}</button>`).join('')}</div></div>`;
    const mine = r => r.para === P().name || r.para === 'Los dos';
    const list = D.RECIPES.filter(r => S.ct === 'Todas' || r.tipo === S.ct).map(r => { const keys = r.ing.filter(i => i.k), have = keys.filter(i => pantryHas(i.k)); return { r, have: have.length, total: keys.length, miss: keys.filter(i => !pantryHas(i.k)).map(i => i.n) }; })
      .sort((a, b) => (mine(b.r) - mine(a.r)) || (b.have / b.total - a.have / a.total));
    list.forEach(x => h += recCard(x.r, x));
  } else if (S.seg === 'rec') {
    const tipos = ['Todas', ...new Set(D.RECIPES.map(r => r.tipo))], paras = ['Todos', 'Emilio', 'Estefanía'];
    h += `<div class="card"><div class="chips" role="group" aria-label="Tipo">${tipos.map(t => `<button data-act="rt" data-v="${esc(t)}" aria-pressed="${S.rt === t}">${esc(t)}</button>`).join('')}</div><div class="chips" role="group" aria-label="Para quién" style="margin-top:8px">${paras.map(t => `<button data-act="rp" data-v="${esc(t)}" aria-pressed="${S.rp === t}">${t === 'Todos' ? 'Para todos' : esc(t)}</button>`).join('')}</div></div>`;
    D.RECIPES.filter(r => (S.rt === 'Todas' || r.tipo === S.rt) && (S.rp === 'Todos' || r.para === S.rp || r.para === 'Los dos')).map(r => { const keys = r.ing.filter(i => i.k), have = keys.filter(i => pantryHas(i.k)); return { r, m: { have: have.length, total: keys.length, miss: keys.filter(i => !pantryHas(i.k)).map(i => i.n) } }; }).sort((a, b) => b.m.have / (b.m.total || 1) - a.m.have / (a.m.total || 1)).forEach(x => h += recCard(x.r, x.m));
  } else {
    h += myFoodsCard();
    h += `<div class="card"><h2>Macros por gramo</h2><p class="sm mute" style="margin:4px 0 10px">Valores por 100 g (o 100 ml). Toca un alimento para calcular tu porción y sumarla a tu día.</p><input id="fq" data-in="fq" value="${esc(S.fq)}" placeholder="Buscar: huevo, arroz, posta…" aria-label="Buscar alimento"></div>`;
    h += `<div class="card" id="flist">${foodRows()}</div>`;
  }
  return h;
}
function recCard(r, m) {
  const p = r.per || {};
  return `<div class="card rec"><div class="hd" style="align-items:flex-start;margin:0"><div><h2>${esc(r.name)}</h2><div class="sm mute">${r.time ? `${esc(r.time)} min · ` : ''}${esc(r.servings || 1)} porción</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><span class="tag">${esc(r.tipo)}</span><span class="tag" style="background:var(--bg);color:var(--ink)">${r.para === 'Los dos' ? 'Para los dos' : 'Para ' + esc(r.para)}</span></div></div></div>
  ${m ? `<p class="sm" style="margin:8px 0 0"><b style="color:${m.have === m.total ? 'var(--ok)' : 'inherit'}">${m.have === m.total ? 'Tienes todo' : `Tienes ${m.have} de ${m.total}`}</b>${m.miss.length ? ` · Te falta: ${esc(m.miss.join(', '))}` : ''}</p>` : ''}
  ${r.why ? `<p class="sm" style="margin:6px 0 0">${esc(r.why)}</p>` : ''}
  <div class="big"><div><b>${fmt(p.kcal)}</b><span>kcal</span></div><div><b>${fmt(p.p)}g</b><span>proteína</span></div><div><b>${fmt(p.c)}g</b><span>carbos</span></div><div><b>${fmt(p.f)}g</b><span>grasas</span></div></div>
  <details><summary>Ingredientes y preparación</summary><ul>${(r.ing || []).map(x => `<li class="${m && x.k && !pantryHas(x.k) ? 'miss' : ''}">${esc(x.q || '')} ${esc(x.n || '')}</li>`).join('')}</ul><ol>${(r.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>
  <div class="btns" style="margin-top:10px"><button class="btn pri" data-act="rec-ate" data-id="${esc(r.id)}">Lo comí hoy</button></div></div>`;
}
function foodRows() {
  const q = norm(S.fq), list = D.FOODS.map((f, i) => ({ ...f, i })).filter(f => !q || norm(f.n).includes(q));
  if (!list.length) return '<p class="mute sm" style="margin:0">No encontré ese alimento.</p>';
  let h = '', cat = '';
  for (const f of list) {
    if (f.cat !== cat) { cat = f.cat; h += `<div class="cat">${esc(cat)}</div>`; }
    h += `<button class="rt" style="grid-template-columns:minmax(0,1fr) auto" data-act="food" data-i="${f.i}"><span><b>${esc(f.n)}</b>${f.u ? `<br><span class="sm mute">${esc(f.u)}</span>` : ''}</span><span class="mac" style="justify-content:flex-end;max-width:150px"><span><b>${fmt(f.kcal)}</b> kcal</span><span>P <b>${d1(f.p)}</b></span><span>C <b>${d1(f.c)}</b></span><span>G <b>${d1(f.f)}</b></span></span></button>`;
  }
  return h;
}
const foodMac = (f, g) => ({ g, kcal: f.kcal * g / 100, p: f.p * g / 100, c: f.c * g / 100, f: f.f * g / 100 });
const unitTxt = (f, g) => { if (!f.un || !f.ug) return `${fmt(g)} ${f.cat === 'Bebidas' ? 'ml' : 'g'}`; const n = g / f.ug; return Math.abs(n * 2 - Math.round(n * 2)) < .01 ? `${half(n)} ${n > 1 ? f.un[1] : f.un[0]}` : `${fmt(g)} ${f.cat === 'Bebidas' ? 'ml' : 'g'}`; };
function foodCalc(i, date = todayKey(), g0 = 0) {
  const f = D.FOODS[i]; if (!f) return; S.fsel = f;
  const mult = f.un ? (f.ug <= 50 ? [1, 3, 5, 10] : [.5, 1, 1.5, 2]) : [1, 2, 3], ml = f.cat === 'Bebidas';
  const dayTxt = date === todayKey() ? 'hoy' : date === addDays(todayKey(), 1) ? 'mañana' : longDate(date).toLowerCase();
  sheet(f.n, `<p class="sm mute" style="margin:0">Por 100 ${ml ? 'ml' : 'g'}: ${fmt(f.kcal)} kcal · P ${d1(f.p)} g · C ${d1(f.c)} g · G ${d1(f.f)} g${f.u ? `<br>${esc(f.u)}` : ''}</p>
  ${f.ug ? `<div class="btns">${mult.map(n => `<button type="button" class="btn ghost" data-act="food-u" data-g="${Math.round(f.ug * n)}">${f.un ? esc(`${half(n)} ${n > 1 ? f.un[1] : f.un[0]}`) : `${n} × ${f.ug} g`}</button>`).join('')}</div>` : ''}
  <label class="f">¿Cuántos ${ml ? 'ml' : 'gramos'}?<input id="fg" name="g" data-in="fg" inputmode="decimal" value="${g0 || f.ug || 100}"></label>
  <div class="rec"><div class="big" id="fcalc"></div></div>${f.cat && /china|sushi|rápida|chilena|snacks|bebidas/i.test(f.cat) ? '<p class="sm mute" style="margin:0">Valores aproximados: cambian según el local y la receta.</p>' : ''}`, fd => {
    const m = foodMac(f, num(fd.g)); if (!m.g) { toast('Escribe la cantidad'); return false; }
    editDay(d => { (d.extra || (d.extra = [])).push({ n: `${f.n} (${unitTxt(f, m.g)})`, kcal: r0(m.kcal), p: r0(m.p), c: r0(m.c), f: r0(m.f) }); }, date);
    toast(`Sumé ${fmt(m.kcal)} kcal a tu día`);
  }, `Sumar a mi día de ${dayTxt}`);
  foodUpd();
}
const PICK_ORDER = ['Mis alimentos', 'Preparaciones fit', 'Comida china', 'Sushi', 'Comida rápida', 'Comida chilena', 'Snacks y dulces', 'Bebidas'];
function pickRows() {
  const q = norm(S.pq || ''), list = D.FOODS.map((f, i) => ({ f, i })).filter(({ f }) => !q || norm(f.n + ' ' + f.cat).includes(q));
  list.sort((a, b) => { const ia = PICK_ORDER.indexOf(a.f.cat), ib = PICK_ORDER.indexOf(b.f.cat); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  if (!list.length) return '<p class="mute sm" style="margin:0">No está en la lista. Usa «Escribir a mano».</p>';
  let h = '', cat = '';
  for (const { f, i } of list) {
    if (f.cat !== cat) { cat = f.cat; h += `<div class="cat">${esc(cat)}</div>`; }
    h += `<button type="button" class="rt" style="grid-template-columns:minmax(0,1fr) auto" data-act="food-pick" data-i="${i}"><span><b>${esc(f.n)}</b>${f.u ? `<br><span class="sm mute">${esc(f.u)}</span>` : ''}</span><span class="sm mute">${f.ug ? `${fmt(f.kcal * f.ug / 100)} kcal` : `${fmt(f.kcal)} kcal/100 g`}</span></button>`;
  }
  return h;
}
function pickSheet(date) {
  S.pickDate = date; S.pq = '';
  sheet('Agregar comida', `<input id="afq" data-in="afq" placeholder="Busca: chaufa, sushi, hamburguesa, pizza…" aria-label="Buscar comida" autocomplete="off">
  <div class="chips">${PICK_ORDER.map(c => `<button type="button" data-act="pick-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div id="apl">${pickRows()}</div>
  <div class="btns"><button type="button" class="btn" data-act="mf-new">+ Crear alimento o receta</button><button type="button" class="btn ghost" data-act="food-manual">Escribir a mano</button></div>`);
}
function foodUpd() {
  const el = $('#fcalc'), f = S.fsel; if (!el || !f) return;
  const m = foodMac(f, num($('#fg')?.value));
  el.innerHTML = `<div><b>${fmt(m.kcal)}</b><span>kcal</span></div><div><b>${d1(m.p)}g</b><span>proteína</span></div><div><b>${d1(m.c)}g</b><span>carbos</span></div><div><b>${d1(m.f)}g</b><span>grasas</span></div>`;
}

/* ---------- armar comida (sin internet ni IA: porciones calculadas con la tabla) ---------- */
const BI = [
  { id: 'posta', g: 'prot', n: 'Posta negra', f: 'Posta negra cruda', k: 'posta negra', how: 'cruda' },
  { id: 'rosada', g: 'prot', n: 'Posta rosada', f: 'Posta rosada cruda', k: 'posta rosada', how: 'cruda' },
  { id: 'molida', g: 'prot', n: 'Carne molida 7%', f: 'Carne molida 7% cruda', k: 'molida', how: 'cruda' },
  { id: 'pechuga', g: 'prot', n: 'Pechuga de pollo', f: 'Pechuga de pollo cruda', k: 'pollo', how: 'cruda' },
  { id: 'atun', g: 'prot', n: 'Atún al agua', f: 'Atún al agua escurrido', k: 'atún', unit: 60, max: 240 },
  { id: 'huevo', g: 'prot', n: 'Huevos', f: 'Huevo entero', k: 'huevo', unit: 50, max: 200 },
  { id: 'whey', g: 'prot', n: 'Proteína en polvo', f: 'Proteína en polvo (whey)', k: 'proteína en polvo', unit: 15, max: 45 },
  { id: 'yogur', g: 'prot', n: 'Yogur Protein', f: 'Yogur Protein (tipo Soprole)', k: 'yogur protein', unit: 155, max: 310 },
  { id: 'goodnes', g: 'prot', n: 'Postre Goodnes Protein', f: 'Postre Goodnes Protein', k: 'goodnes', unit: 100, max: 200 },
  { id: 'jamon', g: 'prot', n: 'Jamón de pavo', f: 'Jamón de pavo', k: 'jamón', unit: 20, max: 100 },
  { id: 'arroz', g: 'carb', n: 'Arroz', f: 'Arroz blanco cocido', k: 'arroz', how: 'cocido', raw: 2.8, max: 300 },
  { id: 'pasta', g: 'carb', n: 'Spaghetti', f: 'Spaghetti cocido', k: 'spaghetti', how: 'cocido', raw: 2.7, max: 280 },
  { id: 'papa', g: 'carb', n: 'Papas', f: 'Papa cocida', k: 'papa', how: 'cocida', max: 400 },
  { id: 'porotos', g: 'carb', n: 'Porotos granados', f: 'Porotos granados cocidos', k: 'porotos', how: 'cocidos', max: 250 },
  { id: 'choclo', g: 'carb', n: 'Choclo', f: 'Choclo en grano cocido', k: 'choclo', how: 'cocido', max: 200 },
  { id: 'pan', g: 'carb', n: 'Pan', f: 'Pan de hamburguesa', k: 'pan', unit: 30, max: 120 },
  { id: 'avena', g: 'carb', n: 'Avena', f: 'Avena', k: 'avena', max: 80 },
  { id: 'verduras', g: 'veg', n: 'Mezcla de verduras', f: 'Mezcla de verduras con brócoli', k: 'verduras' },
  { id: 'ensalada', g: 'veg', n: 'Ensalada de tomate y lechuga', f: 'Tomate', k: 'tomate' },
  { id: 'pimenton', g: 'veg', n: 'Pimentón y cebolla', f: 'Pimentón', k: 'pimentón' },
  { id: 'palmito', g: 'veg', n: 'Palmitos', f: 'Palmitos', k: 'palmito' },
  { id: 'platano', g: 'fruta', n: 'Plátano', f: 'Plátano', k: 'plátano', fix: [120, 60] },
  { id: 'frutilla', g: 'fruta', n: 'Frutillas', f: 'Frutillas', k: 'frutilla', fix: [150, 100] },
  { id: 'cereza', g: 'fruta', n: 'Cerezas', f: 'Cerezas', k: 'cereza', fix: [100, 70] },
  { id: 'arandano', g: 'fruta', n: 'Arándanos o berries', f: 'Arándanos', k: 'arándano', fix: [100, 80] },
  { id: 'palta', g: 'extra', n: 'Palta', f: 'Palta', k: 'palta', fix: [50, 40] },
  { id: 'aceite', g: 'extra', n: 'Aceite de oliva', f: 'Aceite de oliva o vegetal', k: 'aceite', fix: [5, 5] },
  { id: 'mani', g: 'extra', n: 'Maní', f: 'Maní salado', k: 'maní', fix: [15, 10] },
  { id: 'queso', g: 'extra', n: 'Queso gauda', f: 'Queso gauda', k: 'gauda', fix: [15, 15] },
  { id: 'leche', g: 'extra', n: 'Leche', f: 'Leche semidescremada', k: 'leche', fix: [250, 200] }
];
const BG = [['prot', 'Proteína'], ['carb', 'Carbohidrato'], ['veg', 'Verduras'], ['fruta', 'Fruta'], ['extra', 'Grasas y extras']];
const SLOTS = ['Desayuno', 'Almuerzo', 'Colación', 'Cena'];
const SLOT_FR = { Desayuno: .25, Almuerzo: .33, 'Colación': .12, Cena: .28 };
const food = n => D.FOODS.find(f => f.n === n);
const tomorrowKey = () => addDays(todayKey(), 1);
const half = n => { const w = Math.floor(n), h = n - w >= .5; return (w ? String(w) : '') + (h ? '½' : '') || '0'; };
function slotMeal(meals, slot) {
  const rx = { Desayuno: /desayuno/i, Almuerzo: /almuerzo/i, Cena: /cena/i, 'Colación': /colaci|pre-entreno|merienda|snack|post/i }[slot];
  let best = -1;
  (meals || []).forEach((m, i) => { if (rx.test(m.n) && (best < 0 || num(m.kcal) > num(meals[best].kcal))) best = i; });
  return best;
}
function slotTarget(uid, slot) {
  const meals = uid === S.uid ? S.plan.meals : D.PLANS[uid].meals, g = uid === S.uid ? goals() : D.PLANS[uid].goals, i = slotMeal(meals, slot);
  return i >= 0 ? { kcal: num(meals[i].kcal), p: num(meals[i].p) } : { kcal: g.kcal * SLOT_FR[slot], p: g.p * SLOT_FR[slot] };
}
function buildPlate(uid, slot, ids) {
  const T = slotTarget(uid, slot), big = slot === 'Almuerzo' || slot === 'Cena', e = uid === 'emilio' ? 0 : 1;
  const sel = ids.map(id => BI.find(b => b.id === id)).filter(Boolean);
  const mac = (b, g) => foodMac(food(b.f), g), add = (a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), Z = { kcal: 0, p: 0, c: 0, f: 0 };
  const items = [], veg = sel.filter(b => b.g === 'veg'), prot = sel.filter(b => b.g === 'prot'), carb = sel.filter(b => b.g === 'carb');
  const vegTotal = big ? (e ? 250 : 200) : 80;
  veg.forEach(b => items.push({ b, g: Math.round(vegTotal / veg.length / 10) * 10 }));
  sel.filter(b => b.fix).forEach(b => items.push({ b, g: b.fix[e] }));
  let fixed = items.reduce((a, it) => add(a, mac(it.b, it.g)), Z), protIt = [], carbIt = [], carbM = Z, protM = Z;
  const roundG = (b, g, lo) => b.unit ? Math.max(b.unit, Math.min(b.max, Math.round(g / b.unit) * b.unit)) : Math.max(lo, Math.min(b.max || 300, Math.round(g / 10) * 10));
  for (let pass = 0; pass < 2; pass++) {
    const pNeed = Math.max(0, T.p - fixed.p - carbM.p);
    protIt = prot.map(b => ({ b, g: roundG(b, (pNeed / prot.length) / (food(b.f).p / 100), 60) }));
    protM = protIt.reduce((a, it) => add(a, mac(it.b, it.g)), Z);
    const kNeed = Math.max(0, T.kcal - fixed.kcal - protM.kcal);
    carbIt = carb.map(b => ({ b, g: kNeed < 40 ? 0 : roundG(b, (kNeed / carb.length) / (food(b.f).kcal / 100), 30) })).filter(it => it.g > 0);
    carbM = carbIt.reduce((a, it) => add(a, mac(it.b, it.g)), Z);
  }
  const all = [...protIt, ...carbIt, ...items];
  return { T, items: all, tot: all.reduce((a, it) => add(a, mac(it.b, it.g)), Z) };
}
function qty(b, g) {
  if (b.id === 'huevo') return `${g / 50} huevo${g > 50 ? 's' : ''}`;
  if (b.id === 'whey') return `${half(g / S.wh.g)} scoop (${g} g) de proteína en polvo`;
  if (b.id === 'yogur' || b.id === 'goodnes') return `${g / b.unit} ${g > b.unit ? 'potes' : 'pote'} de ${b.n}`;
  if (b.id === 'atun') return `${half(g / 120)} lata${g > 120 ? 's' : ''} de atún (${g} g escurrido)`;
  if (b.id === 'pan') return `${half(g / 60)} pan${g > 60 ? 'es' : ''} (${g} g)`;
  if (b.id === 'jamon') return `${g / 20} láminas de jamón de pavo (${g} g)`;
  if (b.id === 'leche') return `${g} ml de leche`;
  if (b.id === 'platano') return g >= 120 ? '1 plátano' : '½ plátano';
  if (b.id === 'aceite') return '1 cdta de aceite de oliva (5 g)';
  return `${g} g de ${b.n.toLowerCase()}${b.how ? ` ${b.how}` : ''}${b.raw ? ` (≈ ${Math.round(g / b.raw / 5) * 5} g crudo)` : ''}`;
}
const CARB_PREP = { arroz: 'Cuece el arroz: 1 taza por 2 de agua, 15 minutos tapado.', pasta: 'Cuece la pasta en agua con sal 9-10 minutos.', papa: 'Cuece las papas 20 minutos o ásalas en cubos.', porotos: 'Calienta los porotos granados.', choclo: 'Calienta el choclo.', pan: 'Tuesta el pan.', avena: 'Cocina la avena con agua o leche 3 minutos.' };
function plateStyles(ids) {
  const has = id => ids.includes(id), names = g => ids.map(id => BI.find(b => b.id === id)).filter(b => b && b.g === g).map(b => b.n.toLowerCase());
  const P = names('prot').join(' y ') || 'la proteína', C = names('carb').join(' y '), V = names('veg').join(' y ') || 'verduras', F = names('fruta').join(' y ');
  const cPrep = ids.map(id => CARB_PREP[id]).filter(Boolean);
  const meat = ['posta', 'rosada', 'molida', 'pechuga'].some(has), out = [];
  const withC = C ? ` con ${C}` : '';
  if (has('molida') && (has('pasta') || has('arroz'))) out.push({ n: `${C.replace(/^./, c => c.toUpperCase())} con salsa de carne`, s: ['Sofríe cebolla y ajo, agrega la carne molida y dórala.', 'Suma salsa de tomate y orégano; cocina 10 minutos.', ...cPrep, `Sirve con ${V} al lado.`] });
  if (meat) {
    out.push({ n: `${P.replace(/^./, c => c.toUpperCase())} a la plancha${withC}`, s: ['Condimenta con sal, pimienta y orégano y cocina en sartén bien caliente: posta 2-3 minutos por lado; pollo 5-6 minutos por lado, hasta que no quede rosado; molida dorada y suelta.', ...cPrep, `Saltea ${V} 4-5 minutos o haz ensalada con limón.`] });
    out.push({ n: `Salteado al wok de ${P}${withC}`, s: [`Corta ${P} en tiras y saltea en sartén muy caliente con 1 cdta de aceite; retira.`, `Saltea ${V} 4-5 minutos.`, 'Vuelve la carne, agrega 1 cda de salsa de soya (y salsa de ostras si quieres).', ...cPrep, 'Sirve todo junto.'] });
    out.push({ n: `${P.replace(/^./, c => c.toUpperCase())} al horno${withC}`, s: ['Horno a 200 °C. Pon la proteína en una fuente con sal, ajo, pimienta y unas gotas de aceite.', 'Hornea: pollo 25-30 minutos, posta 12-15 minutos; si hay papas en cubos, 30-35 minutos.', ...cPrep.filter(x => !/papas/.test(x)), `Acompaña con ${V}.`] });
    out.push({ n: `Bowl de ${P}${withC}`, s: [`Cocina ${P} a la plancha y córtala en cubos.`, ...cPrep, `Arma el bowl: ${C || 'la base'} abajo, la proteína encima, ${V}${has('palta') ? ' y palta' : ''}, con limón.`] });
  }
  if (has('huevo')) {
    out.push({ n: `Huevos revueltos${withC}`, s: ['Bate los huevos con sal; cocina a fuego medio revolviendo hasta que cuajen.', ...cPrep, ...(names('veg').length ? [`Agrega ${V} picado al revuelto.`] : [])] });
    out.push({ n: 'Tortilla de huevos', s: [`Bate los huevos con sal${names('veg').length ? ` y ${V} picado` : ''}.`, 'Cocina tapado a fuego bajo 4-5 minutos y da vuelta.', ...cPrep] });
  }
  if (has('atun')) { out.push({ n: `Ensalada de atún${withC}`, s: ['Escurre el atún.', ...cPrep, `Mezcla con ${V}${C ? ` y ${C}` : ''}; aliña con limón, sal y aceite.`] }); if (has('pan')) out.push({ n: 'Sándwich de atún', s: ['Mezcla el atún con limón o mostaza.', 'Arma el pan con tomate y lechuga.'] }); }
  if (has('whey') || has('yogur') || has('goodnes')) {
    if (has('whey')) out.push({ n: `Batido proteico${F ? ` de ${F}` : ''}`, s: [`Licúa la proteína en polvo con ${F || 'la fruta'} y ${has('leche') ? 'la leche' : 'agua fría'} 30 segundos.`] });
    if (has('yogur') || has('goodnes')) out.push({ n: `Bowl de yogur${F ? ` con ${F}` : ''}`, s: [`Pon el yogur${has('whey') ? ' mezclado con la proteína en polvo' : ''} en un bowl.`, `Agrega ${F || 'la fruta'}${has('mani') ? ' y el maní' : ''} encima.`] });
    if (has('avena')) out.push({ n: 'Avena proteica', s: ['Cocina la avena con agua o leche 3 minutos.', 'Apaga, mezcla la proteína o el yogur.', `Pon ${F || 'fruta'} encima.`] });
  }
  if (!out.length) out.push({ n: 'Plato armado', s: [`Prepara ${P} a la plancha u horno.`, ...cPrep, `Acompaña con ${V}.`] });
  return out.slice(0, 5);
}
function vArmar() {
  const B = S.bld, pid = Object.keys(D.PROFILES).find(id => id !== S.uid), when = B.date === todayKey() ? 'hoy' : B.date === tomorrowKey() ? 'mañana' : longDate(B.date).toLowerCase();
  let h = `<div class="card"><h2>Armar comida</h2><p class="sm mute" style="margin:4px 0 12px">Marca lo que tienes o lo que vas a descongelar y te armo el plato con los gramos justos para tu meta.</p>
  <div class="chips" role="group" aria-label="Para cuándo"><button data-act="b-date" data-v="${todayKey()}" aria-pressed="${B.date === todayKey()}">Hoy</button><button data-act="b-date" data-v="${tomorrowKey()}" aria-pressed="${B.date === tomorrowKey()}">Mañana</button>${B.date !== todayKey() && B.date !== tomorrowKey() ? `<button aria-pressed="true">${esc(longDate(B.date))}</button>` : ''}</div>
  <div class="chips" role="group" aria-label="Qué comida" style="margin-top:8px">${SLOTS.map(s => `<button data-act="b-slot" data-v="${s}" aria-pressed="${B.slot === s}">${s}</button>`).join('')}</div>
  <div class="chips" style="margin-top:8px"><button data-act="b-both" aria-pressed="${B.both}">Porciones para los dos</button></div></div>`;
  h += `<div class="card"><div class="hd"><h2>¿Qué tienes?</h2>${B.sel.length ? '<button class="btn ghost" data-act="b-clear">Limpiar</button>' : ''}</div>${BG.map(([g, l]) => `<div class="cat">${l}</div><div class="chips">${BI.filter(b => b.g === g).map(b => `<button data-act="b-tog" data-id="${b.id}" aria-pressed="${B.sel.includes(b.id)}">${esc(b.n)}${pantryHas(b.k) ? '' : ' ·'}</button>`).join('')}</div>`).join('')}<p class="sm mute" style="margin:10px 0 0">El punto (·) marca lo que no está en tu despensa.</p></div>`;
  if (!B.sel.length) return h + `<div class="card empty"><h3>Elige al menos una proteína</h3><p class="sm mute">Por ejemplo: pechuga de pollo + arroz + mezcla de verduras.</p></div>` + wheyCard();
  const st = plateStyles(B.sel), style = st[Math.min(B.style, st.length - 1)], mine = buildPlate(S.uid, B.slot, B.sel), hers = B.both && pid ? buildPlate(pid, B.slot, B.sel) : null;
  const plateHtml = (who, r) => `<div><b>${esc(who)}</b><ul class="exl" style="margin-top:4px">${r.items.map(it => `<li>${esc(qty(it.b, it.g))}</li>`).join('')}</ul><div class="mac" style="margin-top:6px"><span><b>${fmt(r.tot.kcal)}</b> kcal</span><span>P <b>${fmt(r.tot.p)}</b> g</span><span>C <b>${fmt(r.tot.c)}</b> g</span><span>G <b>${fmt(r.tot.f)}</b> g</span></div><div class="sm mute">Meta de esta comida: ${fmt(r.T.kcal)} kcal · ${fmt(r.T.p)} g de proteína</div>${r.T.kcal - r.tot.kcal > 120 ? `<div class="sm" style="color:var(--acc2)">Faltan ≈ ${fmt(r.T.kcal - r.tot.kcal)} kcal: suma un carbohidrato (pan, avena, arroz, papa) o fruta.</div>` : r.T.p - r.tot.p > 10 ? `<div class="sm" style="color:var(--acc2)">Faltan ≈ ${fmt(r.T.p - r.tot.p)} g de proteína: suma otra proteína.</div>` : ''}</div>`;
  h += `<div class="card rec"><div class="chips" role="group" aria-label="Cómo prepararlo">${st.map((x, i) => `<button data-act="b-style" data-i="${i}" aria-pressed="${x === style}">${esc(x.n)}</button>`).join('')}</div>
  <h2 style="margin-top:12px">${esc(style.n)}</h2><div class="sm mute">${esc(B.slot)} de ${esc(when)}</div>
  <div class="big"><div><b>${fmt(mine.tot.kcal)}</b><span>kcal</span></div><div><b>${fmt(mine.tot.p)}g</b><span>proteína</span></div><div><b>${fmt(mine.tot.c)}g</b><span>carbos</span></div><div><b>${fmt(mine.tot.f)}g</b><span>grasas</span></div></div>
  <div style="display:grid;gap:12px">${plateHtml(P().name, mine)}${hers ? plateHtml(D.PROFILES[pid].name, hers) : ''}</div>
  ${hers && cookTotal(mine, hers) ? `<p class="status sm" style="margin:10px 0 0"><b>Cocinen en total:</b> ${esc(cookTotal(mine, hers))}</p>` : ''}
  <details open><summary>Preparación</summary><ol>${style.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>
  <div class="btns" style="margin-top:10px"><button class="btn pri" data-act="b-use">Usar en mi ${esc(B.slot.toLowerCase())} de ${esc(when)}</button><button class="btn" data-act="b-ate">Lo comí ahora</button></div></div>`;
  return h + wheyCard();
}
/* proteína en polvo: tamaño del scoop del tarro y combinaciones con gramos */
const WHEY = 'Proteína en polvo (whey)';
function applyWhey() {
  const w = S.wh, f = food(WHEY), b = BI.find(x => x.id === 'whey');
  if (f) { f.kcal = Math.round(w.kcal / w.g * 1000) / 10; f.p = Math.round(w.p / w.g * 1000) / 10; f.u = `1 scoop ≈ ${w.g} g · ${d1(w.p)} g de proteína (según tu tarro)`; f.ug = w.g; }
  if (b) { b.unit = Math.max(5, Math.round(w.g / 2)); b.max = b.unit * 3; }
}
function combos() {
  const g = S.wh.g, h2 = Math.max(5, Math.round(g / 2)), L = 'Leche semidescremada';
  return [
    { n: 'Solo con agua', d: `1 scoop (${g} g) + 300 ml de agua fría`, it: [[WHEY, g]], para: 'Los dos', t: 'El más liviano. Sirve como post-entreno si la comida está cerca.' },
    { n: 'Batido de frutillas', d: `1 scoop (${g} g) + 150 g de frutillas + 250 ml de agua`, it: [[WHEY, g], ['Frutillas', 150]], para: 'Estefanía', t: 'Poca azúcar: la mejor opción para Estefanía.' },
    { n: 'Berries y maní', d: `½ scoop (${h2} g) + 80 g de berries + 10 g de maní, con agua o en yogur`, it: [[WHEY, h2], ['Mix de berries congelados', 80], ['Maní salado', 10]], para: 'Estefanía' },
    { n: 'Yogur con proteína', d: `1 yogur Protein (155 g) + ½ scoop (${h2} g)`, it: [['Yogur Protein (tipo Soprole)', 155], [WHEY, h2]], para: 'Los dos', t: 'Colación con mucha proteína.' },
    { n: 'Con leche', d: `1 scoop (${g} g) + 250 ml de leche semidescremada`, it: [[WHEY, g], [L, 250]], para: 'Emilio' },
    { n: 'Batido de plátano', d: `1 scoop (${g} g) + 1 plátano (120 g) + 250 ml de leche`, it: [[WHEY, g], ['Plátano', 120], [L, 250]], para: 'Emilio', t: 'Desayuno rápido o post-entreno.' },
    { n: 'Post-entreno', d: `1 scoop (${g} g) + 1 plátano (120 g) + agua`, it: [[WHEY, g], ['Plátano', 120]], para: 'Emilio', t: 'Si la cena va a tardar más de una hora.' },
    { n: 'Avena proteica', d: `40 g de avena + 1 scoop (${g} g) + 100 g de frutillas, cocida en agua`, it: [['Avena', 40], [WHEY, g], ['Frutillas', 100]], para: 'Los dos', t: 'Si compran avena.' }
  ].map(c => ({ ...c, m: c.it.reduce((a, [n, gr]) => { const m = foodMac(food(n), gr); return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }; }, { kcal: 0, p: 0, c: 0, f: 0 }) }));
}
function wheyCard() {
  const w = S.wh, me = P().name, list = combos().map((c, i) => ({ c, i })).sort((a, b) => ((b.c.para === me) - (a.c.para === me)));
  return `<div class="card" id="whey"><details ${S.bld.sel.includes('whey') ? 'open' : ''}><summary><h2 style="display:inline">Proteína en polvo: combinaciones</h2></summary>
  <p class="sm" style="margin:10px 0 8px"><b>Tu tarro:</b> mira la tabla nutricional («porción» o «medida») y ajusta si tu scoop es distinto.</p>
  <div class="g4" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label class="f">g por scoop<input id="wg" data-in="wh" inputmode="decimal" value="${esc(w.g)}"></label><label class="f">Proteína (g)<input id="wp" data-in="wh" inputmode="decimal" value="${esc(w.p)}"></label><label class="f">Calorías<input id="wk" data-in="wh" inputmode="decimal" value="${esc(w.kcal)}"></label></div>
  <p class="status sm" style="margin:10px 0 0"><b>Cuánta tomar:</b> Emilio, hasta 2 scoops al día (por ejemplo, desayuno o colación y post-entreno). Estefanía, 1 scoop al día, con agua o yogur y fruta baja en azúcar. La mayor parte de la proteína debe venir de la comida.</p>
  ${list.map(({ c, i }) => `<div class="meal" style="grid-template-columns:minmax(0,1fr) auto"><div><div class="n">${esc(c.n)} <span class="tag" style="background:var(--bg);color:var(--ink)">${c.para === 'Los dos' ? 'Los dos' : esc(c.para)}</span></div><div class="sm">${esc(c.d)}</div>${macLine(c.m)}${c.t ? `<div class="sm mute">${esc(c.t)}</div>` : ''}</div><button class="btn" data-act="combo" data-i="${i}">Lo tomé</button></div>`).join('')}
  </details></div>`;
}
function cookTotal(mine, hers) {
  const parts = mine.items.filter(it => (it.b.g === 'prot' || it.b.g === 'carb') && !it.b.unit).map(it => {
    const o = hers.items.find(x => x.b.id === it.b.id), t = it.g + (o ? o.g : 0);
    const raw = it.b.raw ? ' (≈ ' + Math.round(t / it.b.raw / 5) * 5 + ' g crudo)' : '';
    return (t + ' g de ' + it.b.n.toLowerCase() + ' ' + (it.b.how || '')).trim() + raw;
  });
  return parts.join(' · ');
}
function useBuilt(asExtra) {
  const B = S.bld, st = plateStyles(B.sel), style = st[Math.min(B.style, st.length - 1)], r = buildPlate(S.uid, B.slot, B.sel);
  const m = { n: style.n, d: r.items.map(it => qty(it.b, it.g)).join(' + '), it: r.items.map(it => ({ f: it.b.f, g: it.g })), kcal: r0(r.tot.kcal), p: r0(r.tot.p), c: r0(r.tot.c), f: r0(r.tot.f) };
  if (asExtra) { editDay(d => { (d.extra || (d.extra = [])).push({ n: m.n, kcal: m.kcal, p: m.p, c: m.c, f: m.f }); }, todayKey()); toast(`Sumé ${fmt(m.kcal)} kcal a tu día`); return; }
  const i = slotMeal(S.plan.meals, B.slot);
  editDay(d => { if (i >= 0) { d.swap = d.swap || {}; d.swap[i] = m; if (d.meals) delete d.meals[i]; } else (d.extra || (d.extra = [])).push(m); }, B.date);
  toast(B.date === todayKey() ? `Listo: tu ${B.slot.toLowerCase()} de hoy es ${m.n}` : `Listo: quedó en tu ${B.slot.toLowerCase()} de ${B.date === tomorrowKey() ? 'mañana' : longDate(B.date)}`);
}

/* ---------- lo que de verdad comieron ---------- */
const shortFood = n => String(n).replace(/ \(.*\)$/, '').replace(/ (cruda|crudo|cocido|cocida|cocidos|escurrido|entero|o vegetal|semidescremada|con brócoli|congelados)\b/g, '').toLowerCase();
function itemsMac(items) {
  return items.reduce((a, x) => { const f = food(x.f); if (!f) return a; const m = foodMac(f, num(x.g)); return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }; }, { kcal: 0, p: 0, c: 0, f: 0 });
}
function leftLine(e, g) {
  const k = g.kcal - e.kcal, p = g.p - e.p;
  if (!e.kcal) return '';
  const kTxt = k > 30 ? `Te faltan <b>${fmt(k)}</b> kcal` : k < -30 ? `<span style="color:var(--acc2)">Te pasaste por <b>${fmt(-k)}</b> kcal</span>` : 'Calorías <b>justas</b>';
  const pTxt = p > 5 ? ` y <b>${fmt(p)}</b> g de proteína` : ' · proteína <b>cumplida</b>';
  return `<p class="sm" style="margin:12px 0 0;text-align:center">${kTxt}${pTxt}</p>`;
}
function eatSheet(i) {
  const d = dayOf(S.date), m = d.swap?.[i] || S.plan.meals[i], prev = d.meals?.[i], plan = m.it || [];
  const rows = prev?.items ? prev.items.map(x => ({ f: x.f, g: num(x.g), rec: plan.find(y => y.f === x.f)?.g ?? null })) : plan.map(x => ({ f: x.f, g: num(x.g), rec: num(x.g) }));
  plan.forEach(x => { if (!rows.some(r => r.f === x.f)) rows.push({ f: x.f, g: 0, rec: num(x.g) }); });
  S.eat = { i, m, rows, factor: prev ? (prev.factor ?? (num(m.kcal) ? num(prev.kcal) / num(m.kcal) : 1)) : 1 };
  eatRender();
}
function eatTotals() {
  const e = S.eat;
  if (e.rows.length) return itemsMac(e.rows.filter(r => num(r.g) > 0));
  const f = num(e.factor), m = e.m;
  return { kcal: num(m.kcal) * f, p: num(m.p) * f, c: num(m.c) * f, f: num(m.f) * f };
}
function eatSum() {
  const t = eatTotals(), m = S.eat.m, dk = t.kcal - num(m.kcal), dp = t.p - num(m.p);
  return `<div class="big"><div><b>${fmt(t.kcal)}</b><span>kcal</span></div><div><b>${fmt(t.p)}g</b><span>proteína</span></div><div><b>${fmt(t.c)}g</b><span>carbos</span></div><div><b>${fmt(t.f)}g</b><span>grasas</span></div></div>
  <p class="sm" style="margin:0;text-align:center">${Math.abs(dk) <= 15 ? 'Igual que el plan' : dk < 0 ? `<b>${fmt(-dk)}</b> kcal menos que el plan` : `<span style="color:var(--acc2)"><b>${fmt(dk)}</b> kcal más que el plan</span>`}${Math.abs(dp) > 3 ? ` · proteína ${dp < 0 ? `<b>${fmt(-dp)}</b> g menos` : `<b>${fmt(dp)}</b> g más`}` : ''}</p>`;
}
function eatRender() {
  const e = S.eat, m = e.m;
  let body = `<p class="sm mute" style="margin:0">Plan: ${esc(m.d || m.n)} · ${fmt(m.kcal)} kcal · P ${fmt(m.p)} g</p>`;
  if (e.rows.length) {
    body += `<div style="display:grid;gap:8px">${e.rows.map((r, k) => `<div class="rx" style="grid-template-columns:minmax(0,1fr) 92px 44px"><span><b>${esc(shortFood(r.f).replace(/^./, c => c.toUpperCase()))}</b><br><span class="sm mute">${r.rec != null ? `Plan: ${fmt(r.rec)} g` : 'Agregado'}</span></span><input id="eg-${k}" data-in="eg" data-k="${k}" inputmode="decimal" value="${r.g || ''}" placeholder="0" aria-label="Gramos de ${esc(r.f)}"><button type="button" class="del" data-act="eat-del" data-k="${k}" aria-label="Quitar">×</button></div>`).join('')}</div>
    <div class="btns"><button type="button" class="btn ghost" data-act="eat-plan">Todo como el plan</button><button type="button" class="btn ghost" data-act="eat-none">No comí nada</button></div>
    <div class="g2" style="grid-template-columns:minmax(0,1fr) 80px auto"><input id="eaf" list="eafl" placeholder="Agregar otro alimento" aria-label="Alimento"><input id="eag" inputmode="decimal" placeholder="g" aria-label="Gramos"><button type="button" class="btn" data-act="eat-add">+</button></div><datalist id="eafl">${D.FOODS.map(f => `<option value="${esc(f.n)}">`).join('')}</datalist>`;
  } else {
    body += `<p class="sm" style="margin:0">¿Cuánto de la porción comiste?</p><div class="chips">${[[0, 'Nada'], [.25, '¼'], [.5, '½'], [.75, '¾'], [1, 'Todo'], [1.25, '1¼'], [1.5, '1½'], [2, 'Doble']].map(([v, l]) => `<button type="button" data-act="eat-fac" data-v="${v}" aria-pressed="${Math.abs(num(e.factor) - v) < .01}">${l}</button>`).join('')}</div>`;
  }
  body += `<div class="rec" id="eatsum">${eatSum()}</div>`;
  sheet(`¿Cuánto comiste? · ${m.n}`, body, () => {
    const t = eatTotals(), i = e.i;
    if (t.kcal < 1) { editDay(d => { if (d.meals) delete d.meals[i]; }); toast('Comida desmarcada'); return; }
    const rec = { n: m.n, kcal: r0(t.kcal), p: r0(t.p), c: r0(t.c), f: r0(t.f) };
    if (e.rows.length) rec.items = e.rows.filter(r => num(r.g) > 0).map(r => ({ f: r.f, g: num(r.g) })); else rec.factor = num(e.factor);
    editDay(d => { d.meals = d.meals || {}; d.meals[i] = rec; });
    toast(`Guardado: ${fmt(rec.kcal)} kcal y ${fmt(rec.p)} g de proteína`);
  }, 'Guardar lo que comí');
}

/* ---------- mis alimentos y recetas (guardados en este teléfono) ---------- */
const plural = u => /[aeiouáéíóú]$/i.test(u) ? u + 's' : u.replace(/ón$/, 'on') + 'es';
function loadMyFoods() {
  for (let i = D.FOODS.length - 1; i >= 0; i--) if (D.FOODS[i].mine) D.FOODS.splice(i, 1);
  const list = LS.get('myfoods', []);
  (Array.isArray(list) ? list : []).forEach(f => D.FOODS.push({ ...f, mine: true, cat: 'Mis alimentos' }));
}
const myFoods = () => D.FOODS.map((f, i) => ({ f, i })).filter(x => x.f.mine);
function saveMyFoods(list) { LS.set('myfoods', list.map(({ mine, cat, ...f }) => f)); loadMyFoods(); }
const per = f => f.ug ? foodMac(f, f.ug) : foodMac(f, 100);
function myFoodSheet() { S.mf = { mode: 'porcion', n: '', u: 'porción', g: '', k: '', p: '', c: '', f: '', s: 1, rows: [] }; mfRender(); }
function mfTotals() { const m = S.mf, t = itemsMac(m.rows.filter(r => num(r.g) > 0)), sv = Math.max(1, num(m.s) || 1); return { kcal: t.kcal / sv, p: t.p / sv, c: t.c / sv, f: t.f / sv }; }
function mfSum() { const t = mfTotals(); return `<div class="big"><div><b>${fmt(t.kcal)}</b><span>kcal</span></div><div><b>${fmt(t.p)}g</b><span>proteína</span></div><div><b>${fmt(t.c)}g</b><span>carbos</span></div><div><b>${fmt(t.f)}g</b><span>grasas</span></div></div><p class="sm mute" style="margin:0;text-align:center">Por porción</p>`; }
function mfRender() {
  const m = S.mf, inp = (k, l, ph, mode = 'decimal') => `<label class="f">${l}<input id="mf-${k}" data-in="mf" data-k="${k}" inputmode="${mode}" value="${esc(m[k])}" placeholder="${esc(ph)}"></label>`;
  let body = `<label class="f">Nombre<input id="mf-n" data-in="mf" data-k="n" value="${esc(m.n)}" placeholder="Ej: Wafles de avena, Café con leche descremada"></label>
  <div class="chips"><button type="button" data-act="mf-mode" data-v="porcion" aria-pressed="${m.mode === 'porcion'}">Ya sé sus calorías</button><button type="button" data-act="mf-mode" data-v="receta" aria-pressed="${m.mode === 'receta'}">Calcular con ingredientes</button></div>`;
  if (m.mode === 'porcion') {
    body += `<div class="g2">${inp('u', 'Unidad', 'porción, taza, wafle…', 'text')}${inp('g', 'Gramos o ml por unidad', '100')}</div><div class="g4">${inp('k', 'kcal', '0')}${inp('p', 'Prot', '0')}${inp('c', 'Carb', '0')}${inp('f', 'Grasa', '0')}</div><p class="sm mute" style="margin:0">Valores por 1 unidad (los ves en la etiqueta: «por porción»).</p>`;
  } else {
    body += `${inp('s', 'Porciones que rinde', '1')}<div style="display:grid;gap:8px">${m.rows.map((r, k) => `<div class="rx" style="grid-template-columns:minmax(0,1fr) 92px 44px"><span><b>${esc(r.f)}</b></span><input id="mfr-${k}" data-in="mfr" data-k="${k}" inputmode="decimal" value="${r.g || ''}" placeholder="g" aria-label="Gramos de ${esc(r.f)}"><button type="button" class="del" data-act="mf-rdel" data-k="${k}" aria-label="Quitar">×</button></div>`).join('') || '<p class="sm mute" style="margin:0">Agrega los ingredientes con sus gramos.</p>'}</div>
    <div class="g2" style="grid-template-columns:minmax(0,1fr) 80px auto"><input id="mfaf" list="mfafl" placeholder="Ingrediente (ej: Huevo entero)" aria-label="Ingrediente"><input id="mfag" inputmode="decimal" placeholder="g" aria-label="Gramos"><button type="button" class="btn" data-act="mf-add">+</button></div><datalist id="mfafl">${D.FOODS.filter(f => !f.mine).map(f => `<option value="${esc(f.n)}">`).join('')}</datalist>
    <div class="rec" id="mfsum">${mfSum()}</div>`;
  }
  sheet('Crear alimento o receta', body, () => {
    const n = String(m.n || '').trim(); if (!n) { toast('Ponle un nombre'); return false; }
    const list = myFoods().map(x => x.f).filter(f => norm(f.n) !== norm(n)), r1 = x => Math.round(x * 10) / 10;
    let nf;
    if (m.mode === 'porcion') {
      const g = num(m.g) || 100, u = String(m.u || 'porción').trim() || 'porción';
      if (m.k === '' || num(m.k) < 0) { toast('Escribe las calorías por unidad'); return false; }
      nf = { id: rid(), n, kcal: r1(num(m.k) / g * 100), p: r1(num(m.p) / g * 100), c: r1(num(m.c) / g * 100), f: r1(num(m.f) / g * 100), ug: g, un: [u, plural(u)], u: `1 ${u} ≈ ${fmt(g)} g · ${fmt(num(m.k))} kcal` };
    } else {
      const rows = m.rows.filter(r => num(r.g) > 0); if (!rows.length) { toast('Agrega al menos un ingrediente'); return false; }
      const tg = rows.reduce((a, r) => a + num(r.g), 0), t = itemsMac(rows), sv = Math.max(1, num(m.s) || 1), ug = Math.round(tg / sv);
      nf = { id: rid(), n, kcal: r1(t.kcal / tg * 100), p: r1(t.p / tg * 100), c: r1(t.c / tg * 100), f: r1(t.f / tg * 100), ug, un: ['porción', 'porciones'], u: `1 porción ≈ ${fmt(ug)} g · rinde ${sv}`, it: rows.map(r => ({ f: r.f, g: num(r.g) })) };
    }
    saveMyFoods([...list, nf]); toast(`«${n}» guardado: ya aparece en Agregar y en la Tabla`);
  }, 'Guardar');
}
function myFoodsCard() {
  const list = myFoods();
  return `<div class="card"><div class="hd"><h2>Mis alimentos y recetas</h2><button class="btn pri" data-act="mf-new">+ Crear</button></div>${list.length ? list.map(({ f, i }) => { const m = per(f); return `<div class="item"><button class="lnk" data-act="food" data-i="${i}" style="text-decoration:none"><b>${esc(f.n)}</b><br><span class="sm mute">${esc(f.u || '')}</span></button><span class="sm mute">${fmt(m.kcal)} kcal · P ${fmt(m.p)}</span><button class="del" data-act="mf-del" data-id="${esc(f.id)}" aria-label="Borrar ${esc(f.n)}">×</button></div>`; }).join('') : '<p class="sm mute" style="margin:0">Crea lo que comen seguido (wafles, un café a tu gusto, un batido) y quedará en el buscador con sus macros.</p>'}</div>`;
}

/* ---------- notas de ejercicios ---------- */
const exNote = n => (S.prof?.exNotes || {})[norm(n)] || '';

/* ---------- Pregúntale a Chloe: respuestas con reglas y tus datos (sin IA) ---------- */
const ASK = [['comer', '¿Qué como ahora?'], ['proteina', 'Me falta proteína'], ['pase', 'Me pasé de calorías'], ['dulce', 'Antojo dulce'], ['casa', 'Hoy no voy al gym'], ['agua', '¿Cuánta agua me falta?'], ['semana', '¿Cómo voy esta semana?']];
function askCard() {
  return `<div class="card"><div style="display:flex;gap:10px;align-items:center"><img src="logo-160.png" width="44" height="44" alt="" style="border-radius:50%;flex:none"><div><h2>Pregúntale a Chloe</h2><div class="sm mute">Sugerencias según lo que llevas hoy</div></div></div>
  <form id="askf" class="g2" style="grid-template-columns:minmax(0,1fr) auto;margin-top:12px"><input id="askq" name="q" placeholder="Ej: ¿qué ceno?, tengo hambre, me pasé" aria-label="Pregunta para Chloe"><button class="btn pri">Preguntar</button></form>
  <div class="chips" style="margin-top:8px">${ASK.map(([id, l]) => `<button data-act="ask" data-v="${id}">${l}</button>`).join('')}</div></div>`;
}
function intentOf(q) {
  const s = norm(q);
  if (/prote/.test(s)) return 'proteina';
  if (/pase|exced|rompi|me fui|atrac|de mas|demasiad|mucho/.test(s)) return 'pase';
  if (/dulce|antojo|chocolate|postre|helado|torta/.test(s)) return 'dulce';
  if (/\bcen(a|o|ar|amos)\b/.test(s)) return 'cena';
  if (/almuerz|almorz/.test(s)) return 'almuerzo';
  if (/gym|gimnasio|en casa|no puedo entrenar|no voy|no fui/.test(s)) return 'casa';
  if (/agua|hidrat/.test(s)) return 'agua';
  if (/semana|como voy|progreso|resumen|avance/.test(s)) return 'semana';
  if (/como|comer|hambre|snack|colacion|desayun|picar|merienda|once/.test(s)) return 'comer';
  return 'ayuda';
}
const optBtn = (k, label = 'Lo comí') => `<button type="button" class="btn" data-act="ask-add" data-k="${k}">${label}</button>`;
function optRow(o, k) { const m = itemsMac(o.it); return `<div class="meal" style="grid-template-columns:minmax(0,1fr) auto"><div><div class="n">${esc(o.n)}</div><div class="sm">${esc(o.it.map(x => `${fmt(x.g)} g ${shortFood(x.f)}`).join(' + '))}</div>${macLine(m)}${o.t ? `<div class="sm mute">${esc(o.t)}</div>` : ''}</div>${optBtn(k)}</div>`; }
const it = (...pairs) => pairs.map(([f, g]) => ({ f, g }));
function answer(intent) {
  const g = goals(), e = eaten(S.date), rk = g.kcal - e.kcal, rp = g.p - e.p, me = P().name, emi = S.uid === 'emilio';
  S.askOpts = [];
  const push = o => { S.askOpts.push(o); return optRow(o, S.askOpts.length - 1); };
  let h = '';
  if (intent === 'cena' || intent === 'almuerzo') { Object.assign(S.bld, { date: S.date, slot: intent === 'cena' ? 'Cena' : 'Almuerzo', style: 0 }); S.tab = 'coc'; S.seg = 'armar'; if (!$('#sheet').hidden) closeSheet(); else render(); window.scrollTo(0, 0); toast('Marca lo que tienes y te armo el plato'); return; }
  if (intent === 'comer') {
    const hr = new Date().getHours() + new Date().getMinutes() / 60, d = dayOf(S.date);
    const next = S.plan.meals.map((m, i) => ({ m: d.swap?.[i] || m, i, t: S.plan.meals[i].t })).find(x => !d.meals?.[x.i] && x.t && (parseInt(x.t) + 1.5 >= hr));
    h += `<p style="margin:0">Llevas <b>${fmt(e.kcal)}</b> de ${fmt(g.kcal)} kcal y <b>${fmt(e.p)}</b> de ${fmt(g.p)} g de proteína.</p>`;
    if (next) h += `<div class="status sm"><b>Según tu plan te toca:</b> ${esc(next.t)} ${esc(next.m.n)} (${fmt(next.m.kcal)} kcal, ${fmt(next.m.p)} g de proteína)<br>${esc(next.m.d || '')}</div>`;
    if (rk <= 120) {
      h += `<p style="margin:0">Ya casi llegas a tu meta. Si tienes hambre, algo liviano y con proteína:</p>`;
      [{ n: 'Postre Goodnes Protein', it: it(['Postre Goodnes Protein', 100]) }, { n: 'Yogur Protein', it: it(['Yogur Protein (tipo Soprole)', 155]) }, { n: 'Frutillas', it: it(['Frutillas', 150]) }, { n: 'Té o café sin azúcar', it: it(['Té o agua de hierbas', 200]) }].forEach(o => h += push(o));
    } else {
      const tipo = hr < 10.5 ? 'Desayuno' : hr < 12.5 ? 'Colación' : hr < 16 ? 'Almuerzo o cena' : hr < 19.5 ? 'Colación' : 'Almuerzo o cena';
      const recs = D.RECIPES.filter(r => r.tipo === tipo && (r.para === me || r.para === 'Los dos') && r.per.kcal <= rk + 60).sort((a, b) => b.per.p / b.per.kcal - a.per.p / a.per.kcal).slice(0, 3);
      h += `<p style="margin:0">Ideas para ${tipo === 'Almuerzo o cena' ? (hr < 16 ? 'almorzar' : 'cenar') : tipo.toLowerCase()} que caben en lo que te queda (${fmt(rk)} kcal):</p>`;
      recs.forEach(r => h += `<div class="meal" style="grid-template-columns:minmax(0,1fr) auto"><div><div class="n">${esc(r.name)}</div>${macLine(r.per)}</div><button type="button" class="btn" data-act="rec-ate" data-id="${esc(r.id)}">Lo comí</button></div>`);
      myFoods().filter(({ f }) => per(f).kcal <= rk + 60).slice(0, 2).forEach(({ f }) => h += push({ n: f.n, it: it([f.n, f.ug || 100]), t: 'De tus alimentos' }));
      if (!recs.length) h += `<p class="sm mute" style="margin:0">No encontré recetas que quepan; prueba en Cocina → Armar con lo que tengas.</p>`;
      h += `<button type="button" class="btn ghost full" data-act="ask" data-v="${hr < 16 ? 'almuerzo' : 'cena'}">Armar un plato con lo que tengo</button>`;
    }
  } else if (intent === 'proteina') {
    if (rp <= 0) h += `<p style="margin:0">¡Ya cumpliste tu proteína de hoy (${fmt(e.p)} de ${fmt(g.p)} g)!</p>`;
    else {
      h += `<p style="margin:0">Te faltan <b>${fmt(rp)} g</b> de proteína y te quedan ${fmt(Math.max(0, rk))} kcal. Opciones que la completan con pocas calorías:</p>`;
      const P1 = [['Atún al agua escurrido', 60, 240], ['Yogur Protein (tipo Soprole)', 155, 310], ['Postre Goodnes Protein', 100, 200], ['Proteína en polvo (whey)', Math.max(5, Math.round(S.wh.g / 2)), S.wh.g * 1.5], ['Clara de huevo', 33, 200], ['Pechuga de pollo cruda', 10, 250], ['Posta negra cruda', 10, 250], ['Jamón de pavo', 20, 100]];
      P1.map(([n, step, max]) => { const f = food(n); const gr = Math.min(max, Math.max(step, Math.ceil(rp / (f.p / 100) / step) * step)); return { n, gr, m: foodMac(f, gr) }; }).sort((a, b) => a.m.kcal / a.m.p - b.m.kcal / b.m.p).slice(0, 5)
        .forEach(x => h += push({ n: x.n.replace(/ \(.*\)$/, ''), it: it([x.n, x.gr]), t: pantryHas(shortFood(x.n).split(' ')[0]) ? 'Lo tienes en la despensa' : '' }));
    }
  } else if (intent === 'pase') {
    const over = e.kcal - g.kcal;
    if (over <= 0) h += `<p style="margin:0">Todavía no te pasas: te quedan <b>${fmt(-over)}</b> kcal hoy.</p>`;
    else {
      const kmin = emi ? 6 : 4.5, mins = Math.min(60, Math.max(10, Math.round(over / kmin / 2 / 5) * 5)), cut = Math.min(300, Math.round(over / 3 / 10) * 10);
      h += `<p style="margin:0">Te pasaste por <b>${fmt(over)} kcal</b>. Tranquilo${emi ? '' : 'a'}: un día no arruina el progreso; lo que cuenta es el promedio de la semana.</p>
      <ul class="exl" style="margin:0;padding-left:18px;list-style:disc">
      <li>Si te queda una comida hoy, que sea proteína con verduras: por ejemplo ${emi ? '150 g de posta o pechuga + ensalada (≈ 230 kcal)' : '130 g de pechuga + ensalada (≈ 200 kcal)'}.</li>
      <li>Muévete un poco: ${mins} minutos de ${emi ? 'bici reclinada suave o ergómetro de brazos (cuidando la rodilla)' : 'caminata rápida'} queman cerca de la mitad de lo extra. No hace falta quemarlo todo.</li>
      <li>Si quieres compensar, come unas ${fmt(cut)} kcal menos en cada uno de los próximos 3 días (nunca saltándote comidas ni bajando la proteína).</li>
      <li>Toma agua y mañana vuelves a tu plan normal.</li></ul>`;
    }
  } else if (intent === 'dulce') {
    h += `<p style="margin:0">Opciones dulces que te cuidan (te quedan ${fmt(Math.max(0, rk))} kcal):</p>`;
    [{ n: 'Yogur Protein con berries', it: it(['Yogur Protein (tipo Soprole)', 155], ['Mix de berries congelados', 80]), t: 'Endulza con alulosa si quieres.' },
      { n: 'Postre Goodnes Protein', it: it(['Postre Goodnes Protein', 100]) },
      { n: 'Wafles proteicos', it: it(['Wafles proteicos', 160]), t: 'Receta en Cocina → Recetas.' },
      { n: 'Cerezas o frutillas', it: it(['Cerezas', 100]) },
      { n: 'Darse el gusto: chocolate', it: it(['Chocolate', 30]), t: 'Una barra chica, registrada. Sin culpa.' }].forEach(o => h += push(o));
  } else if (intent === 'casa') {
    const L = emi ? [['Flexiones inclinadas (manos en la mesa)', 3, '10-15'], ['Remo con mochila', 3, '12-15'], ['Press de hombros con mochila o botellas', 3, '12-15'], ['Elevaciones laterales con botellas', 3, '15-20'], ['Curl de bíceps con mochila', 3, '12-15'], ['Encogimientos con mochila', 3, '15-20'], ['Pantorrilla sentado con peso en las rodillas', 4, '15-20'], ['Plancha', 3, '30-45 s']]
      : [['Puente de glúteos', 4, '15-20'], ['Sentadilla a la silla', 3, '12-15'], ['Zancada hacia atrás', 3, '10 por pierna'], ['Patada de glúteo en cuatro apoyos', 3, '15 por pierna'], ['Abducción acostada de lado', 3, '15-20 por lado'], ['Elevación de pantorrillas de pie', 3, '15-20'], ['Plancha', 3, '20-40 s'], ['Caminata', 1, '30 min']];
    S.askHome = L;
    h += `<p style="margin:0">Rutina en casa de 30-40 minutos${emi ? ', sin cargar las rodillas' : ''}. Descansa 45-60 s entre series:</p><ul class="exl">${L.map(([n, s, r]) => `<li><b>${esc(n)}</b>: ${s} × ${esc(r)} · <a href="${videoUrl(n)}" target="_blank" rel="noopener">ver video</a></li>`).join('')}</ul>
    <button type="button" class="btn pri full" data-act="ask-home">Registrar como entreno de hoy</button>`;
  } else if (intent === 'agua') {
    const glass = num(S.plan.water?.glass) || 250, w = num(dayOf(S.date).water), left = g.water - w;
    if (left <= 0) h += `<p style="margin:0">¡Meta de agua lograda! Llevas ${fmt(w)} ml.</p>`;
    else { const n = Math.ceil(left / glass), hr = new Date().getHours(), hrs = Math.max(1, 22 - hr); h += `<p style="margin:0">Te faltan <b>${fmt(left)} ml</b>: unos <b>${n} vasos</b> de ${glass} ml. ${hr < 22 ? `Hasta las 22:00 sería más o menos 1 vaso cada ${Math.max(15, Math.round(hrs * 60 / n / 5) * 5)} minutos.` : ''}</p><button type="button" class="btn w full" data-act="water" data-n="${glass}">Ya tomé un vaso (+${glass} ml)</button>`; }
  } else if (intent === 'semana') {
    const ks = Array.from({ length: 7 }, (_, i) => addDays(S.date, -6 + i)), logged = ks.filter(k => eaten(k).kcal > 0);
    const done = ks.filter(workDone).length, planned = ks.filter(k => routineFor(k)).length, water = ks.filter(k => num(dayOf(k).water) >= g.water).length;
    const ak = logged.length ? logged.reduce((a, k) => a + eaten(k).kcal, 0) / logged.length : 0, ap = logged.length ? logged.reduce((a, k) => a + eaten(k).p, 0) / logged.length : 0;
    const ws = ks.filter(k => num(dayOf(k).weight)), dw = ws.length > 1 ? num(dayOf(ws.at(-1)).weight) - num(dayOf(ws[0]).weight) : null;
    h += `<div class="stat"><div><b>${done}/${planned}</b><span>entrenos</span></div><div><b>${logged.length ? fmt(ak) : '—'}</b><span>kcal promedio</span></div><div><b>${logged.length ? fmt(ap) : '—'}</b><span>g de proteína</span></div></div>
    <div class="stat"><div><b>${water}/7</b><span>días con agua</span></div><div><b>${dw == null ? '—' : (dw > 0 ? '+' : '') + d1(dw)}</b><span>kg en 7 días</span></div><div><b>${logged.length}/7</b><span>días registrados</span></div></div>
    <p style="margin:0">${done >= planned && planned ? '¡Cumpliste todos tus entrenos! ' : planned - done > 0 ? `Te faltaron ${planned - done} entreno${planned - done > 1 ? 's' : ''}. ` : ''}${logged.length ? (ak > g.kcal * 1.08 ? 'Estás comiendo un poco sobre tu meta. ' : ak < g.kcal * .8 ? 'Estás comiendo bastante bajo tu meta: ojo con perder músculo. ' : 'Tus calorías van bien. ') + (ap < g.p * .85 ? 'Sube la proteína.' : 'La proteína va bien.') : 'Registra tus comidas para que pueda darte un resumen.'}</p>`;
  } else {
    h += `<p style="margin:0">Todavía no sé responder eso, pero puedo ayudarte con esto:</p><div class="chips">${ASK.map(([id, l]) => `<button type="button" data-act="ask" data-v="${id}">${l}</button>`).join('')}</div>`;
  }
  h += `<p class="sm mute" style="margin:0">Chloe calcula con tus registros y reglas simples; no reemplaza a un nutricionista.</p>`;
  sheet('Chloe dice…', h);
}

/* ---------- horario del día y sueño ---------- */
const toMin = hm => { const [h, m] = String(hm || '').split(':').map(Number); return isFinite(h) ? h * 60 + (m || 0) : null; };
const toHM = m => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
const r15 = m => Math.round(m / 15) * 15;
const SLOTS_GYM = [['manana', 'Mañana'], ['mediodia', 'Mediodía'], ['tarde', 'Tarde'], ['noche', 'Noche'], ['no', 'No entreno']];
function schedOf(k) {
  const d = dayOf(k), sc = d.sched || {}, last = LS.get('sched:' + S.uid, {}) || {}, rt = routineFor(k);
  const gymT = S.plan.gymTime || '19:00', gh = toMin(gymT) / 60;
  const slot = sc.slot || (rt ? (gh < 11 ? 'manana' : gh < 15 ? 'mediodia' : gh < 19 ? 'tarde' : 'noche') : 'no');
  return { wake: sc.wake || last.wake || '07:00', wakeTom: sc.wakeTom || last.wakeTom || sc.wake || last.wake || '07:00', slot, gym: sc.gym || (slot === 'no' ? '' : defaultGym(slot, sc.wake || last.wake || '07:00', gymT)), bed: sc.bed };
}
function defaultGym(slot, wake, gymT) {
  const w = toMin(wake);
  return slot === 'manana' ? toHM(r15(Math.max(w + 45, 6 * 60))) : slot === 'mediodia' ? '13:00' : slot === 'tarde' ? (toMin(gymT) >= 15 * 60 && toMin(gymT) < 19 * 60 ? gymT : '18:00') : slot === 'noche' ? (toMin(gymT) >= 19 * 60 ? gymT : '20:00') : '';
}
function planDay(sc) {
  const meals = S.plan.meals, n = meals.length, W = toMin(sc.wake), WT = toMin(sc.wakeTom) + 1440;
  const bed = WT - (7 * 60 + 45), bed9 = WT - (9 * 60 + 15), G = sc.slot !== 'no' && sc.gym ? toMin(sc.gym) : null, E = G != null ? G + 80 : null;
  const notes = [];
  let b = W + 30, c = bed - 150;
  if (G != null && G < b + 60) { notes.push({ t: W + 10, n: 'Antes de entrenar', d: 'Algo chico: 1 plátano o un café (con ½ scoop si quieres).' }); b = E + 20; }
  if (G != null && E > c) { c = Math.min(bed - 60, E + 15); notes.push({ t: c, n: 'Cena post-entreno', d: 'Que sea la cena, liviana y con proteína.' }); }
  let t = n === 1 ? [b] : meals.map((_, k) => b + k * (c - b) / (n - 1));
  if (G != null && G >= b + 60) {
    const P = G - 75; let j = -1, best = 1e9;
    t.forEach((x, k) => { if (k > 0 && k < n - 1 && Math.abs(x - P) < best) { best = Math.abs(x - P); j = k; } });
    if (j > 0 && best < 150) t[j] = P;
    const nx = t.findIndex(x => x > G);
    if (nx > 0 && nx < n - 1 && t[nx] > E + 75) t[nx] = E + 45;
  }
  for (let k = 1; k < n; k++) if (t[k] < t[k - 1] + 90) t[k] = t[k - 1] + 90;
  if (t[n - 1] > bed - 60) { const over = t[n - 1] - (bed - 60); for (let k = 1; k < n; k++) t[k] -= over * k / (n - 1); }
  t = t.map(r15);
  return { times: t.map(toHM), bed: r15(bed), bed9: r15(bed9), G, E, W, WT, notes, sleepH: (WT - r15(bed) - 15) / 60 };
}
function schedCard() {
  const k = todayKey(), sc = schedOf(k), pd = planDay(sc), isToday = S.date === k;
  if (!isToday) return '';
  const ag = [{ t: pd.W, n: 'Despertar', d: '' }, ...pd.notes, ...S.plan.meals.map((m, i) => ({ t: toMin(pd.times[i]) + (toMin(pd.times[i]) < pd.W - 60 ? 1440 : 0), n: /pre-entreno/i.test(m.n) && (pd.G == null || toMin(pd.times[i]) > pd.G) ? 'Colación' : m.n, d: `${fmt(m.kcal)} kcal · P ${fmt(m.p)} g` })),
    ...(pd.G != null ? [{ t: pd.G, n: 'Gimnasio', d: `${toHM(pd.G)} a ${toHM(pd.E)} (fuerza + cardio)`, gym: 1 }] : []), { t: pd.bed - 60, n: 'Deja las pantallas', d: 'Luz baja, ducha tibia' }, { t: pd.bed, n: 'Acostarse', d: `para dormir ${d1(pd.sleepH)} h`, bed: 1 }].sort((a, b) => a.t - b.t);
  return `<div class="card"><details ${S.schOpen ? 'open' : ''} id="schd"><summary><h2 style="display:inline">Mi horario de hoy</h2> <span class="sm mute">· acostarse ${toHM(pd.bed)}</span></summary>
  <div class="g2" style="margin-top:10px"><label class="f">Hoy me levanté<input type="time" id="sw" data-in="sch" data-k="wake" value="${esc(sc.wake)}"></label><label class="f">Mañana me levanto<input type="time" id="swt" data-in="sch" data-k="wakeTom" value="${esc(sc.wakeTom)}"></label></div>
  <div class="cat">Hoy entreno</div><div class="chips">${SLOTS_GYM.map(([id, l]) => `<button data-act="sch-slot" data-v="${id}" aria-pressed="${sc.slot === id}">${l}</button>`).join('')}</div>
  ${sc.slot !== 'no' ? `<label class="f" style="margin-top:8px;max-width:180px">Hora del gimnasio<input type="time" id="sg" data-in="sch" data-k="gym" value="${esc(sc.gym)}"></label>` : ''}
  <div class="status" style="margin-top:12px"><b>Acuéstate a las ${toHM(pd.bed)}</b> para dormir ${d1(pd.sleepH)} h (5 ciclos de sueño). Si puedes, a las ${toHM(pd.bed9)} para 9 h (6 ciclos): mejor para recuperar músculo.</div>
  <ul class="exl" style="margin-top:10px">${ag.map(a => `<li style="${a.gym ? 'color:var(--acc)' : a.bed ? 'color:var(--b)' : ''}"><b>${toHM(a.t)}</b> · ${esc(a.n)}${a.d ? ` <span class="sm mute">— ${esc(a.d)}</span>` : ''}</li>`).join('')}</ul>
  <p class="sm mute" style="margin:8px 0 0">Las horas de las comidas de hoy se ajustan solas en la lista de Comidas.</p>
  <div class="btns" style="margin-top:10px"><button class="btn" data-act="sleep-ics">Alarma para dormir esta noche</button><button class="btn ghost" data-act="sleep-help">Avisos con el teléfono bloqueado</button></div></details></div>`;
}
function saveSched(patch) {
  const k = todayKey(), cur = schedOf(k), sc = { ...cur, ...patch };
  if (patch.slot && !('gym' in patch)) sc.gym = patch.slot === 'no' ? '' : defaultGym(patch.slot, sc.wake, S.plan.gymTime || '19:00');
  const pd = planDay(sc); sc.bed = pd.bed;
  editDay(d => { d.sched = { wake: sc.wake, wakeTom: sc.wakeTom, slot: sc.slot, gym: sc.gym, bed: pd.bed, times: Object.fromEntries(pd.times.map((t, i) => [i, t])) }; }, k);
  LS.set('sched:' + S.uid, { wake: sc.wake, wakeTom: sc.wakeTom });
}
const mealTime = (d, i, pm) => d.sched?.times?.[i] || pm.t || '';
/* alerta de sueño con la app abierta */
function bedInfo() {
  const now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
  const td = dayOf(todayKey()).sched, yd = dayOf(addDays(todayKey(), -1)).sched;
  if (yd?.bed > 1440 && nm < 12 * 60) return { bed: yd.bed - 1440, now: nm, key: addDays(todayKey(), -1) };
  if (td?.bed != null) return { bed: td.bed, now: nm, key: todayKey() };
  return null;
}
function checkBed() {
  if (!S.uid) return;
  const b = bedInfo(), el = $('#sleepb'); if (!b) { el?.remove(); return; }
  const diff = b.bed - b.now, stage = diff <= 0 ? 'late' : diff <= 30 ? 'soon' : '';
  if (b.now < 5 * 60 && b.bed > 20 * 60) { el?.remove(); return; }
  const key = b.key + stage;
  if (!stage || S.sleepDismiss === key || diff < -240) { el?.remove(); return; }
  const txt = stage === 'soon' ? `En ${diff} min es tu hora de dormir (${toHM(b.bed)}).` : `Ya pasó tu hora de dormir (${toHM(b.bed)}). Acuéstate para recuperarte bien.`;
  if (el) { el.querySelector('span').textContent = txt; return; }
  document.body.insertAdjacentHTML('beforeend', `<div id="sleepb" role="alert" style="position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:25;background:var(--b);color:#fff;border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px rgba(0,0,0,.3)"><span>${esc(txt)}</span><button class="btn" data-act="sleep-ok" data-k="${esc(key)}" style="min-height:40px;background:#fff;color:#15171b;border:0">Ok</button></div>`);
}
function sleepIcs() {
  const k = todayKey(), sc = schedOf(k), pd = planDay(sc), b = pd.bed, day = b >= 1440 ? addDays(k, 1) : k, hm = toHM(b).replace(':', '');
  const now = new Date(), stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`, dt = day.replace(/-/g, '') + 'T' + hm + '00';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ChloeMotion//ES', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${rid()}@chloemotion`, `DTSTAMP:${stamp}`, `DTSTART:${dt}`, `DTEND:${dt}`, `SUMMARY:Hora de dormir (te levantas a las ${sc.wakeTom})`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:En 30 minutos a dormir', 'TRIGGER:-PT30M', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Hora de dormir', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  try { const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), a = document.createElement('a'); a.href = url; a.download = `dormir-${day}.ics`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000); toast(`Abre el archivo y toca «Agregar»: te avisará a las ${toHM(b - 30)} y ${toHM(b)}`); }
  catch { toast('No se pudo crear la alarma'); }
}

function vPlan() {
  const g = goals(), plan = S.plan, notes = D.PLANS[S.uid]?.notes || [];
  let h = `<div class="card"><div class="hd"><div style="display:flex;gap:10px;align-items:center"><span class="av" style="width:44px;height:44px;font-size:20px;background:${P().color}">${esc(P().name[0])}</span><div><h2>${esc(P().name)}</h2><div class="sm mute">Metas diarias</div></div></div><button class="btn" data-act="goals">Editar</button></div>
  <div class="stat" style="grid-template-columns:repeat(5,minmax(0,1fr))"><div><b>${fmt(g.kcal)}</b><span>kcal</span></div><div><b>${fmt(g.p)}</b><span>prot g</span></div><div><b>${fmt(g.c)}</b><span>carb g</span></div><div><b>${fmt(g.f)}</b><span>grasa g</span></div><div><b>${(g.water / 1000).toLocaleString('es-CL')}</b><span>agua L</span></div></div></div>`;
  if (notes.length) h += `<div class="card" style="background:var(--soft);border-color:transparent"><details><summary><h2 style="display:inline">Indicaciones de tu plan</h2></summary>${notes.map(x => `<p class="sm" style="margin:10px 0 0">${esc(x)}</p>`).join('')}</details></div>`;
  h += `<div class="card"><div class="hd"><h2>Rutina semanal</h2></div>${[1, 2, 3, 4, 5, 6, 0].map(dw => { const r = plan.week?.[dw]; return `<button class="rt" data-act="rout" data-dw="${dw}"><span class="dw">${DOW[dw].slice(0, 3)}</span><span><b>${esc(r?.ex?.length ? r.title : 'Descanso')}</b><br><span class="sm mute">${r?.ex?.length ? r.ex.map(x => esc(x.n)).join(', ') : 'Sin ejercicios'}</span></span><span class="mute">›</span></button>`; }).join('')}</div>`;
  h += `<div class="card"><div class="hd"><h2>Comidas del día</h2><button class="btn" data-act="meal-edit" data-i="-1">+ Comida</button></div>${plan.meals.map((m, i) => `<button class="rt" data-act="meal-edit" data-i="${i}"><span class="dw" style="font-size:16px">${esc(m.t || '--:--')}</span><span><b>${esc(m.n)}</b>${m.d ? `<br><span class="sm">${esc(m.d)}</span>` : ''}${macLine(m)}</span><span class="mute">›</span></button>`).join('')}<p class="sm mute" style="margin:8px 0 0">Total: ${fmt(plan.meals.reduce((a, m) => a + num(m.kcal), 0))} kcal · P ${fmt(plan.meals.reduce((a, m) => a + num(m.p), 0))} g · C ${fmt(plan.meals.reduce((a, m) => a + num(m.c), 0))} g. Carnes, arroz y papas: pesos indicados como se dice en cada comida (crudo o cocido).</p></div>`;
  const wt = plan.water || {};
  h += `<div class="card"><h2>Recordatorios en el iPhone</h2><p class="sm" style="margin:6px 0 12px">Las alertas llegan desde el Calendario del iPhone aunque la app esté cerrada. Elige horarios, toca «Descargar alarmas» en Safari y luego «Agregar todo».</p>
  <div class="g2"><label class="f">Agua desde<input type="time" id="wfrom" data-in="wfrom" value="${esc(wt.from || '08:00')}"></label><label class="f">hasta<input type="time" id="wto" data-in="wto" value="${esc(wt.to || '22:00')}"></label><label class="f">Cada (horas)<select id="wevery" data-in="wevery">${[1, 1.5, 2, 3].map(x => `<option value="${x}" ${num(wt.every || 2) === x ? 'selected' : ''}>${String(x).replace('.', ',')}</option>`).join('')}</select></label><label class="f">Vaso (ml)<select id="wglass" data-in="wglass">${[200, 250, 300, 500].map(x => `<option ${num(wt.glass || 250) === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f">Hora del gimnasio<input type="time" id="gym" data-in="gym" value="${esc(plan.gymTime || '19:00')}"></label></div>
  <div class="chips" style="margin-top:12px">${[['a', 'Agua'], ['m', 'Comidas'], ['e', 'Entreno']].map(([k, l]) => `<button data-act="rem" data-k="${k}" aria-pressed="${S.rem.includes(k)}">${l}</button>`).join('')}</div>
  <div class="btns" style="margin-top:12px"><button class="btn pri" data-act="ics">Descargar alarmas</button><button class="btn" data-act="ics-copy">Ver horarios</button></div></div>`;
  h += `<div class="card"><div class="hd"><h2>Progreso de peso</h2></div><svg class="chart" id="wchart" role="img" aria-label="Gráfico de peso"></svg><div class="legend" id="wleg"></div></div>`;
  h += `<div class="card"><h2>Respaldo</h2><p class="sm" style="margin:6px 0 12px">Tus registros viven en este teléfono. Copia un respaldo de vez en cuando (por ejemplo a Notas o WhatsApp) para no perderlos si cambias de celular.</p><div class="btns"><button class="btn" data-act="bk-out">Copiar respaldo</button><button class="btn" data-act="bk-in">Restaurar respaldo</button></div></div>`;
  h += `<div class="card"><div class="btns"><button class="btn ghost" data-act="reset-plan">Volver a mi plan original</button><button class="btn ghost" data-act="switch">Cambiar de perfil</button></div></div>`;
  return h;
}
function drawChart() {
  const svg = $('#wchart'); if (!svg) return;
  const W = svg.clientWidth || 300, H = 150;
  const pts = Object.entries(S.days).filter(([, d]) => num(d.weight) > 0).map(([k, d]) => [parseKey(k).getTime(), num(d.weight)]).sort((a, b) => a[0] - b[0]).slice(-90);
  if (!pts.length) { svg.innerHTML = `<text x="${W / 2}" y="80" text-anchor="middle" fill="currentColor" opacity=".6" font-size="14">Registra tu peso en Hoy para ver la curva</text>`; $('#wleg').innerHTML = ''; return; }
  const x0 = pts[0][0], x1 = pts.at(-1)[0], mn = Math.min(...pts.map(p => p[1])), mx = Math.max(...pts.map(p => p[1])), y0 = mn - .5, y1 = mx + .5;
  const X = t => 40 + (x1 === x0 ? (W - 50) / 2 : (t - x0) / (x1 - x0) * (W - 50)), Y = v => 10 + (1 - (v - y0) / (y1 - y0)) * (H - 30);
  const c = P().color;
  svg.innerHTML = `<line x1="40" x2="${W - 6}" y1="${H - 20}" y2="${H - 20}" stroke="var(--line)"/><text x="0" y="${Y(mx) + 4}" font-size="12" fill="currentColor" opacity=".6">${d1(mx)}</text>${mx !== mn ? `<text x="0" y="${Y(mn) + 4}" font-size="12" fill="currentColor" opacity=".6">${d1(mn)}</text>` : ''}<polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/><circle cx="${X(pts.at(-1)[0])}" cy="${Y(pts.at(-1)[1])}" r="4" fill="${c}"/>`;
  const dlt = pts.at(-1)[1] - pts[0][1];
  $('#wleg').innerHTML = `<span><i style="background:${c}"></i>Ahora ${d1(pts.at(-1)[1])} kg (${dlt > 0 ? '+' : ''}${d1(dlt)} kg desde ${shortDate(keyOf(new Date(pts[0][0])))})</span>`;
}
const chartRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => drawChart()) : null;

function render() {
  S.dirty = false; header();
  if (!S.uid) { $('#view').innerHTML = vLogin(); return; }
  $('#view').innerHTML = { hoy: vHoy, ent: vEnt, cal: vCal, coc: vCoc, plan: vPlan }[S.tab]();
  if (S.tab === 'plan') { drawChart(); const c = $('#wchart'); if (c && chartRO) chartRO.observe(c); }
}

/* ---------- hojas ---------- */
function exSheet(n) {
  const gd = guide(n), hs = history(n), best = hs.flatMap(h => h.ex.sets).reduce((b, s) => Math.max(b, num(s.kg)), 0);
  sheet(n, `${exNote(n) ? `<p class="status sm" style="margin:0"><b>Tu nota:</b> ${esc(exNote(n))}</p>` : ''}${gd ? `<div><h3>Cómo se hace</h3><ol style="margin:6px 0 0;padding-left:20px">${gd.s.map(x => `<li style="margin-bottom:4px">${esc(x)}</li>`).join('')}</ol><p class="status" style="margin:10px 0 0"><b>Ojo:</b> ${esc(gd.e)}</p></div>` : '<p class="sm mute" style="margin:0">Mira el video para ver la técnica.</p>'}
  <a class="btn pri full" href="${videoUrl(n)}" target="_blank" rel="noopener">${ICON.play} Ver videos de la técnica</a>
  <div><h3>Tu historial</h3>${best ? `<div class="stat" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:8px"><div><b>${d1(best)} kg</b><span>mejor peso</span></div><div><b>${hs.length}</b><span>sesiones</span></div></div>` : ''}${hs.length ? `<ul class="exl">${hs.slice(0, 40).map(h => `<li><b>${shortDate(h.k)}</b>: ${h.ex.sets.filter(hasData).map(setTxt).join(' · ')}</li>`).join('')}</ul>` : '<p class="mute sm" style="margin:4px 0 0">Todavía no hay registros de este ejercicio.</p>'}</div>`);
}
function goalsSheet() {
  const g = goals();
  sheet('Metas diarias', `<div class="g2"><label class="f">Calorías (kcal)<input name="kcal" inputmode="numeric" value="${g.kcal}"></label><label class="f">Agua (ml)<input name="water" inputmode="numeric" value="${g.water}"></label><label class="f">Proteína (g)<input name="p" inputmode="numeric" value="${g.p}"></label><label class="f">Carbohidratos (g)<input name="c" inputmode="numeric" value="${g.c}"></label><label class="f">Grasas (g)<input name="f" inputmode="numeric" value="${g.f}"></label></div><p class="sm mute" style="margin:0">Metas sugeridas para ti: ${fmt(D.PLANS[S.uid].goals.kcal)} kcal y ${D.PLANS[S.uid].goals.p} g de proteína.</p>`, fd => {
    S.prof.goals = { kcal: r0(fd.kcal), p: r0(fd.p), c: r0(fd.c), f: r0(fd.f), water: r0(fd.water) }; saveProf(); toast('Metas guardadas');
  });
}
function routSheet(dw) {
  const r = clone(S.plan.week?.[dw] || { title: '', ex: [] });
  const row = (x = {}) => `<div class="rx"><input name="n" placeholder="Ejercicio" value="${esc(x.n || '')}" aria-label="Ejercicio" list="exlist2"><input name="s" inputmode="numeric" placeholder="Series" value="${esc(x.s || '')}" aria-label="Series"><input name="r" placeholder="Repes" value="${esc(x.r || '')}" aria-label="Repeticiones"><button type="button" class="del" data-act="rx-del" aria-label="Quitar">×</button></div>`;
  S.rxRow = row;
  sheet(`Rutina del ${DOW[dw].toLowerCase()}`, `<label class="f">Nombre del día<input name="title" value="${esc(r.title)}" placeholder="Ej: Pierna y glúteo"></label><div id="rxs" style="display:grid;gap:6px">${(r.ex.length ? r.ex : [{}, {}, {}]).map(row).join('')}</div><datalist id="exlist2">${allExercises().map(n => `<option value="${esc(n)}">`).join('')}</datalist><button type="button" class="btn ghost" data-act="rx-add">+ Ejercicio</button><p class="sm mute" style="margin:0">Deja todo vacío para que sea día de descanso.</p>`, (fd, form) => {
    const ex = [...form.querySelectorAll('.rx')].map(el => { const n = el.querySelector('[name=n]').value.trim(), old = r.ex.find(o => o.n === n); return { n, s: r0(el.querySelector('[name=s]').value) || 3, r: el.querySelector('[name=r]').value.trim(), ...(old?.t ? { t: old.t } : {}) }; }).filter(x => x.n);
    S.plan.week = S.plan.week || {};
    if (ex.length) S.plan.week[dw] = { title: String(fd.title || '').trim() || 'Entreno', ex }; else delete S.plan.week[dw];
    savePlan(); toast('Rutina guardada');
  });
}
function mealSheet(i) {
  const m = i >= 0 ? S.plan.meals[i] : { t: '', n: '', d: '' };
  sheet(i >= 0 ? 'Editar comida' : 'Nueva comida', `<div class="g2"><label class="f">Hora<input type="time" name="t" value="${esc(m.t)}"></label><label class="f">Nombre<input name="n" value="${esc(m.n)}" placeholder="Desayuno"></label></div><label class="f">Qué se come (con gramos)<textarea name="d" style="min-height:80px">${esc(m.d)}</textarea></label><div class="g4"><label class="f">kcal<input name="kcal" inputmode="numeric" value="${esc(m.kcal ?? '')}"></label><label class="f">Prot<input name="p" inputmode="numeric" value="${esc(m.p ?? '')}"></label><label class="f">Carb<input name="c" inputmode="numeric" value="${esc(m.c ?? '')}"></label><label class="f">Grasa<input name="f" inputmode="numeric" value="${esc(m.f ?? '')}"></label></div><p class="sm mute" style="margin:0">Para calcular macros usa la Tabla en Cocina.</p>${i >= 0 ? `<button type="button" class="btn ghost" data-act="meal-del" data-i="${i}">Borrar esta comida</button>` : ''}`, fd => {
    const nm = { t: fd.t, n: String(fd.n).trim() || 'Comida', d: String(fd.d).trim(), kcal: r0(fd.kcal), p: r0(fd.p), c: r0(fd.c), f: r0(fd.f) };
    if (i >= 0 && m.it && nm.d === m.d && nm.kcal === r0(m.kcal) && nm.p === r0(m.p)) nm.it = m.it;
    if (i >= 0) S.plan.meals[i] = nm; else S.plan.meals.push(nm);
    S.plan.meals.sort((a, b) => String(a.t).localeCompare(String(b.t))); savePlan(); toast('Comida guardada');
  });
}
function foodSheet() {
  sheet('Agregar comida', `<label class="f">Qué comiste<input name="n" placeholder="Ej: 2 huevos revueltos con pan"></label><div class="g4"><label class="f">kcal<input name="kcal" inputmode="numeric"></label><label class="f">Prot<input name="p" inputmode="numeric"></label><label class="f">Carb<input name="c" inputmode="numeric"></label><label class="f">Grasa<input name="f" inputmode="numeric"></label></div><p class="sm mute" style="margin:0">¿No sabes los macros? En Cocina → Tabla eliges el alimento, pones los gramos y se suma solo.</p>`, fd => {
    const n = String(fd.n || '').trim(); if (!n) { toast('Escribe qué comiste'); return false; }
    editDay(d => { (d.extra || (d.extra = [])).push({ n, kcal: r0(fd.kcal), p: r0(fd.p), c: r0(fd.c), f: r0(fd.f) }); }); toast('Agregado');
  }, 'Agregar');
}

/* ---------- recordatorios ---------- */
function icsText() {
  const plan = S.plan, w = plan.water || {}, rem = S.rem, start = todayKey().replace(/-/g, '');
  const now = new Date(), stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const e = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = l => { let o = '', s = l; while (s.length > 72) { o += s.slice(0, 72) + '\r\n '; s = s.slice(72); } return o + s; };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ChloeMotion//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:ChloeMotion ' + P().name];
  const ev = (sum, hm, rule, desc, pre) => {
    const [h, m] = hm.split(':').map(Number), endM = Math.min(1439, h * 60 + m + 15);
    L.push('BEGIN:VEVENT', `UID:${rid()}@duplafit`, `DTSTAMP:${stamp}`, `DTSTART:${start}T${pad(h)}${pad(m)}00`, `DTEND:${start}T${pad(Math.floor(endM / 60))}${pad(endM % 60)}00`, rule, fold(`SUMMARY:${e(sum)}`));
    if (desc) L.push(fold(`DESCRIPTION:${e(desc)}`));
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${e(sum)}`), `TRIGGER:-PT${pre || 0}M`, 'END:VALARM', 'END:VEVENT');
  };
  const list = [];
  if (rem.includes('a')) {
    const [fh, fm] = (w.from || '08:00').split(':').map(Number), [th, tm] = (w.to || '22:00').split(':').map(Number), step = (num(w.every) || 2) * 60;
    for (let t = fh * 60 + fm; t <= th * 60 + tm; t += step) { const hm = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; ev(`Tomar agua (${w.glass || 250} ml)`, hm, 'RRULE:FREQ=DAILY'); list.push(`${hm} agua`); }
  }
  if (rem.includes('m')) plan.meals.forEach(m => { if (/^\d\d:\d\d$/.test(m.t)) { ev(m.n, m.t, 'RRULE:FREQ=DAILY', `${m.d || ''}\n${m.kcal || 0} kcal · P ${m.p || 0} g · C ${m.c || 0} g · G ${m.f || 0} g`); list.push(`${m.t} ${m.n}`); } });
  if (rem.includes('e')) {
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], days = Object.entries(plan.week || {}).filter(([, r]) => r?.ex?.length);
    if (days.length && /^\d\d:\d\d$/.test(plan.gymTime || '')) {
      days.forEach(([dw, r]) => ev(`Gimnasio: ${r.title}`, plan.gymTime, `RRULE:FREQ=WEEKLY;BYDAY=${BY[dw]}`, r.ex.map(x => `${x.n} ${x.s}×${x.r}`).join('\n'), 30));
      list.push(`${plan.gymTime} gimnasio (${days.map(([dw]) => DOW[dw].slice(0, 3)).join(', ')}), aviso 30 min antes`);
    }
  }
  L.push('END:VCALENDAR');
  return { ics: L.join('\r\n') + '\r\n', list };
}

/* ---------- respaldo ---------- */
function backupOut() {
  const txt = JSON.stringify({ app: 'duplafit', v: 1, uid: S.uid, prof: S.prof, plan: S.plan, days: S.days, pantry: S.pantry });
  sheet('Copiar respaldo', `<p class="sm" style="margin:0">Copia este texto y guárdalo (Notas, WhatsApp a ti mismo…). Para recuperarlo usa «Restaurar respaldo».</p><textarea readonly id="bkt" style="min-height:160px;font-size:13px">${esc(txt)}</textarea><button type="button" class="btn pri" data-act="bk-copy">Copiar</button>`);
}
function backupIn() {
  sheet('Restaurar respaldo', `<p class="sm" style="margin:0">Pega aquí un respaldo copiado antes. Reemplaza los datos de ${esc(P().name)} en este teléfono.</p><textarea name="t" style="min-height:160px;font-size:13px"></textarea>`, fd => {
    let b; try { b = JSON.parse(String(fd.t || '')); } catch { toast('Ese texto no es un respaldo válido'); return false; }
    if (b?.app !== 'duplafit' || !b.plan || !b.days) { toast('Ese texto no es un respaldo de ChloeMotion'); return false; }
    if (b.uid && b.uid !== S.uid) { toast(`Ese respaldo es de ${D.PROFILES[b.uid]?.name || 'otro perfil'}`); return false; }
    S.prof = b.prof || S.prof; S.plan = b.plan; S.days = b.days; if (Array.isArray(b.pantry)) { S.pantry = b.pantry; savePantry(); }
    saveProf(); savePlan(); saveDays(); toast('Respaldo restaurado');
  }, 'Restaurar');
}

/* ---------- eventos ---------- */
const A = {
  login: el => { login(el.dataset.id); window.scrollTo(0, 0); render(); toast(`¡Hola, ${P().name}! Tu plan ya está cargado.`); },
  switch: () => sheet('Cambiar de perfil', `<p style="margin:0">¿Quieres salir de ${esc(P().name)}? Tus datos quedan guardados en este teléfono.</p><div style="display:grid;gap:8px">${Object.entries(D.PROFILES).filter(([id]) => id !== S.uid).map(([id, p]) => `<button type="button" class="btn full" data-act="login-x" data-id="${id}"><span class="av" style="background:${p.color}">${esc(p.name[0])}</span>Entrar como ${esc(p.name)}</button>`).join('')}<button type="button" class="btn ghost full" data-act="logout">Salir</button></div>`),
  'login-x': el => { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; A.login(el); },
  logout: () => { LS.del('me'); S.uid = null; closeSheet(); },
  tab: el => { S.tab = el.dataset.id; window.scrollTo(0, 0); render(); },
  day: el => { S.date = el.dataset.k; render(); },
  wk: el => { S.date = addDays(S.date, r0(el.dataset.n)); render(); },
  water: el => { editDay(d => { d.water = Math.max(0, num(d.water) + num(el.dataset.n)); }); render(); },
  glass: el => { const gl = num(S.plan.water?.glass) || 250, i = r0(el.dataset.i), cur = Math.floor(num(dayOf(S.date).water) / gl); editDay(d => { d.water = (i < cur ? i : i + 1) * gl; }); render(); },
  meal: el => { const i = el.dataset.i, m = dayOf(S.date).swap?.[i] || S.plan.meals[i]; editDay(d => { d.meals = d.meals || {}; if (d.meals[i]) delete d.meals[i]; else d.meals[i] = { n: m.n, ...(m.it ? { items: clone(m.it) } : {}), kcal: num(m.kcal), p: num(m.p), c: num(m.c), f: num(m.f) }; }); render(); },
  eat: el => eatSheet(r0(el.dataset.i)),
  'eat-plan': () => { S.eat.rows.forEach(r => { if (r.rec != null) r.g = r.rec; }); S.eat.rows = S.eat.rows.filter(r => r.rec != null); eatRender(); },
  'eat-none': () => { S.eat.rows.forEach(r => r.g = 0); S.eat.factor = 0; eatRender(); },
  'eat-del': el => { S.eat.rows.splice(r0(el.dataset.k), 1); eatRender(); },
  'eat-add': () => { const n = $('#eaf')?.value.trim(), g = num($('#eag')?.value), f = D.FOODS.find(x => norm(x.n) === norm(n)); if (!f) { toast('Elige un alimento de la lista'); return; } if (!g) { toast('Escribe los gramos'); return; } S.eat.rows.push({ f: f.n, g, rec: null }); eatRender(); },
  'eat-fac': el => { S.eat.factor = num(el.dataset.v); eatRender(); },
  'extra-del': el => { editDay(d => { d.extra.splice(r0(el.dataset.i), 1); }); render(); toast('Quitado'); },
  'add-food': () => pickSheet(S.date),
  'mf-new': () => myFoodSheet(),
  'mf-mode': el => { S.mf.mode = el.dataset.v; mfRender(); },
  'mf-add': () => { const n = $('#mfaf')?.value.trim(), g = num($('#mfag')?.value), f = D.FOODS.find(x => !x.mine && norm(x.n) === norm(n)); if (!f) { toast('Elige un ingrediente de la lista'); return; } if (!g) { toast('Escribe los gramos'); return; } S.mf.rows.push({ f: f.n, g }); mfRender(); },
  'mf-rdel': el => { S.mf.rows.splice(r0(el.dataset.k), 1); mfRender(); },
  'mf-del': el => { const f = myFoods().find(x => x.f.id === el.dataset.id)?.f; if (!f) return; saveMyFoods(myFoods().map(x => x.f).filter(x => x.id !== f.id)); render(); toast(`«${f.n}» borrado`); },
  ask: el => answer(el.dataset.v),
  'sch-slot': el => { S.schOpen = true; saveSched({ slot: el.dataset.v }); render(); checkBed(); },
  'sleep-ics': () => sleepIcs(),
  'sleep-ok': el => { S.sleepDismiss = el.dataset.k; $('#sleepb')?.remove(); },
  'sleep-help': () => sheet('Avisos con el teléfono bloqueado', `<p style="margin:0">Una página web no puede mandar notificaciones con la app cerrada. Para que el iPhone te avise igual:</p><ol class="sm" style="padding-left:20px;margin:0"><li><b>Cada noche:</b> toca «Alarma para dormir esta noche» y luego «Agregar»: el Calendario te avisa 30 minutos antes y a la hora de acostarte.</li><li><b>Para siempre (recomendado):</b> abre la app <b>Reloj → Alarmas → Sueño | Despertar → Configurar</b>. Pon tu hora de despertar y la de dormir que te da ChloeMotion; el iPhone te recordará acostarte y te despertará.</li><li>Con la app abierta, ChloeMotion te avisa 30 minutos antes y cuando ya pasó la hora.</li></ol>`),
  'ask-add': el => { const o = S.askOpts?.[r0(el.dataset.k)]; if (!o) return; const m = itemsMac(o.it); editDay(d => { (d.extra || (d.extra = [])).push({ n: o.n, kcal: r0(m.kcal), p: r0(m.p), c: r0(m.c), f: r0(m.f) }); }, todayKey()); el.disabled = true; el.textContent = 'Agregado'; toast(`Sumé ${fmt(m.kcal)} kcal y ${fmt(m.p)} g de proteína`); },
  'ask-home': () => { editDay(d => { d.work = { title: 'Entreno en casa', done: false, note: '', ex: S.askHome.map(([n, s, r]) => ({ n, s, r, sets: Array.from({ length: s }, () => ({ kg: '', r: '', ok: false })) })) }; }, todayKey()); S.date = todayKey(); S.tab = 'ent'; closeSheet(); window.scrollTo(0, 0); toast('Entreno en casa listo para registrar'); },
  'food-pick': el => foodCalc(r0(el.dataset.i), S.pickDate || todayKey()),
  'food-manual': () => foodSheet(),
  'pick-cat': el => { S.pq = el.dataset.v; const i = $('#afq'); if (i) i.value = S.pq; const l = $('#apl'); if (l) l.innerHTML = pickRows(); },
  weight: () => { const v = num($('#weight')?.value); if (!v) { toast('Escribe tu peso'); return; } editDay(d => { d.weight = v; }); toast('Peso guardado'); render(); },
  'set-ok': el => { editWork(w => { const x = w.ex[el.dataset.e], si = r0(el.dataset.s), s = x.sets[si]; s.ok = !s.ok; if (s.ok) { if (s.kg === '') s.kg = lastKg(lastFor(x.n, S.date), si) || ''; if (s.r === '' && !/min|s$/.test(String(x.r))) s.r = String(x.r || '').match(/\d+/)?.[0] || ''; } }); render(); },
  'set-add': el => { editWork(w => { w.ex[el.dataset.e].sets.push({ kg: '', r: '', ok: false }); }); render(); },
  'set-del': el => { editWork(w => { w.ex[el.dataset.e].sets.pop(); }); render(); },
  'ex-del': el => { editWork(w => { w.ex.splice(r0(el.dataset.i), 1); }); render(); },
  'work-done': () => { let done; editWork(w => { w.done = !w.done; done = w.done; }); toast(done ? '¡Entreno guardado!' : 'Entreno reabierto'); render(); },
  hist: el => exSheet(el.dataset.n),
  cal: el => { const [y, m] = S.calM.split('-').map(Number); S.calM = keyOf(new Date(y, m - 1 + r0(el.dataset.n), 1)).slice(0, 7); render(); },
  'cal-day': el => { S.calSel = el.dataset.k; if (!S.calSel.startsWith(S.calM)) S.calM = S.calSel.slice(0, 7); render(); },
  'cal-go': () => { S.date = S.calSel; S.tab = 'hoy'; window.scrollTo(0, 0); render(); },
  seg: el => { S.seg = el.dataset.id; render(); },
  ct: el => { S.ct = el.dataset.v; render(); },
  rt: el => { S.rt = el.dataset.v; render(); },
  rp: el => { S.rp = el.dataset.v; render(); },
  'pan-del': el => { const it = S.pantry.find(x => x.id === el.dataset.id); S.pantry = S.pantry.filter(x => x.id !== el.dataset.id); savePantry(); render(); if (it) toast(`${it.n} quitado`); },
  'pan-reset': () => { S.pantry = seedPantry(); savePantry(); render(); toast('Despensa cargada'); },
  'pan-edit': el => {
    const it = S.pantry.find(x => x.id === el.dataset.id); if (!it) return;
    sheet(it.n, `<label class="f">Nombre<input name="n" value="${esc(it.n)}"></label><label class="f">Cantidad<input name="q" value="${esc(it.q || '')}" placeholder="Ej: 500 g, 6 unidades"></label><label class="f">Tipo<select name="cat">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${it.cat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`, fd => { Object.assign(it, { n: String(fd.n).trim() || it.n, q: String(fd.q).trim(), cat: fd.cat }); savePantry(); });
  },
  paste: () => sheet('Pegar una lista', `<p class="sm" style="margin:0">Un alimento por línea o separados por comas. Ej:<br>1 kg pechuga de pollo<br>12 huevos<br>avena, lentejas, plátanos</p><label class="f">Lista<textarea name="t" style="min-height:180px"></textarea></label>`, fd => {
    const have = new Set(S.pantry.map(x => norm(x.n))); let n = 0;
    String(fd.t || '').split(/\n|,|;/).map(parseItem).filter(Boolean).forEach(it => { if (have.has(norm(it.n))) return; have.add(norm(it.n)); S.pantry.push({ id: rid(), ...it, cat: guessCat(it.n) }); n++; });
    savePantry(); toast(`Agregué ${n} alimentos`);
  }, 'Agregar todo'),
  'b-date': el => { S.bld.date = el.dataset.v; render(); },
  'b-slot': el => { S.bld.slot = el.dataset.v; render(); },
  'b-both': () => { S.bld.both = !S.bld.both; render(); },
  'b-tog': el => { const id = el.dataset.id, s = S.bld.sel; S.bld.sel = s.includes(id) ? s.filter(x => x !== id) : [...s, id]; S.bld.style = 0; LS.set('bld', S.bld.sel); render(); },
  'b-clear': () => { S.bld.sel = []; LS.set('bld', []); render(); },
  'b-style': el => { S.bld.style = r0(el.dataset.i); render(); },
  'b-use': () => useBuilt(false),
  'b-ate': () => useBuilt(true),
  combo: el => { const c = combos()[r0(el.dataset.i)]; if (!c) return; editDay(d => { (d.extra || (d.extra = [])).push({ n: c.n + ' (proteína)', kcal: r0(c.m.kcal), p: r0(c.m.p), c: r0(c.m.c), f: r0(c.m.f) }); }, todayKey()); toast(`Sumé ${fmt(c.m.kcal)} kcal y ${fmt(c.m.p)} g de proteína a tu día`); },
  thaw: () => { Object.assign(S.bld, { date: tomorrowKey(), slot: 'Almuerzo', style: 0 }); S.tab = 'coc'; S.seg = 'armar'; window.scrollTo(0, 0); render(); },
  'swap-open': el => { const m = S.plan.meals[r0(el.dataset.i)], slot = SLOTS.find(s => slotMeal([m], s) === 0) || 'Almuerzo'; Object.assign(S.bld, { date: S.date, slot, style: 0 }); S.tab = 'coc'; S.seg = 'armar'; window.scrollTo(0, 0); render(); },
  unswap: el => { const i = el.dataset.i; editDay(d => { if (d.swap) delete d.swap[i]; if (d.meals) delete d.meals[i]; }); render(); toast('Volvió la comida del plan'); },
  'rec-ate': el => { const r = D.RECIPES.find(x => x.id === el.dataset.id); if (!r) return; const p = r.per; editDay(d => { (d.extra || (d.extra = [])).push({ n: r.name, kcal: r0(p.kcal), p: r0(p.p), c: r0(p.c), f: r0(p.f) }); }, todayKey()); toast(`Sumé ${fmt(p.kcal)} kcal a tu día de hoy`); },
  food: el => foodCalc(r0(el.dataset.i)),
  'food-u': el => { const i = $('#fg'); if (i) { i.value = el.dataset.g; foodUpd(); } },
  goals: () => goalsSheet(),
  rout: el => routSheet(r0(el.dataset.dw)),
  'rx-add': () => $('#rxs').insertAdjacentHTML('beforeend', S.rxRow()),
  'rx-del': el => el.closest('.rx').remove(),
  'meal-edit': el => mealSheet(r0(el.dataset.i)),
  'meal-del': el => { S.plan.meals.splice(r0(el.dataset.i), 1); savePlan(); closeSheet(); toast('Comida borrada'); },
  rem: el => { const k = el.dataset.k; S.rem = S.rem.includes(k) ? S.rem.replace(k, '') : S.rem + k; render(); },
  ics: () => {
    const { ics, list } = icsText(); if (!list.length) { toast('Elige al menos un recordatorio'); return; }
    try {
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), a = document.createElement('a');
      a.href = url; a.download = `chloemotion-${S.uid}.ics`; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
      toast('Abre el archivo y toca «Agregar todo»');
    } catch { toast('No se pudo descargar: usa «Ver horarios».'); }
  },
  'ics-copy': () => { const { list } = icsText(); sheet('Tus horarios', `<p class="sm" style="margin:0">Si la descarga no funciona, crea estos como alarmas o recordatorios repetidos en el iPhone:</p><ul class="exl">${list.map(x => `<li>${esc(x)}</li>`).join('') || '<li>Elige al menos un tipo de recordatorio</li>'}</ul>`); },
  'bk-out': () => backupOut(),
  'bk-in': () => backupIn(),
  'bk-copy': async () => { const t = $('#bkt'); try { await navigator.clipboard.writeText(t.value); toast('Respaldo copiado'); } catch { t.focus(); t.select(); toast('Mantén presionado y elige Copiar'); } },
  'reset-plan': () => sheet('Volver al plan original', `<p style="margin:0">Se restauran la rutina, las comidas y las metas que venían cargadas para ${esc(P().name)}. Tus registros (pesos, series, agua) no se borran.</p>`, () => { S.plan = fromTemplate(S.uid); S.prof.goals = clone(D.PLANS[S.uid].goals); savePlan(); saveProf(); toast('Plan original restaurado'); }, 'Restaurar plan'),
  upd: () => { location.replace(location.pathname + '?v=' + Date.now()); },
  close: () => closeSheet()
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = A[el.dataset.act]; if (f) { e.preventDefault(); f(el, e); }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'shf') { const fd = Object.fromEntries(new FormData(f)); const r = S.onSubmit?.(fd, f); if (r !== false) closeSheet(); return; }
  if (f.id === 'exf') { const n = f.n.value.trim(); if (!n) return; editWork(w => { const last = lastFor(n, S.date); w.ex.push({ n, s: 3, r: '', sets: Array.from({ length: Math.max(1, last?.ex.sets.length || 3) }, () => ({ kg: '', r: '', ok: false })) }); }); render(); return; }
  if (f.id === 'askf') { const q = f.q.value.trim(); if (!q) { toast('Escribe tu pregunta'); return; } answer(intentOf(q)); return; }
  if (f.id === 'panf') { const it = parseItem(f.t.value); if (!it) return; S.pantry.push({ id: rid(), ...it, cat: guessCat(it.n) }); savePantry(); render(); $('#pant')?.focus(); toast(`${it.n} agregado`); }
});
document.addEventListener('input', e => {
  const el = e.target, k = el.dataset?.in; if (!k) return;
  if (k === 'fq') { S.fq = el.value; const l = $('#flist'); if (l) l.innerHTML = foodRows(); }
  else if (k === 'fg') foodUpd();
  else if (k === 'sch') { /* se guarda al confirmar (change) */ }
  else if (k === 'exnote') { S.prof.exNotes = S.prof.exNotes || {}; const nk = norm(el.dataset.n); if (el.value.trim()) S.prof.exNotes[nk] = el.value; else delete S.prof.exNotes[nk]; saveProf(); }
  else if (k === 'mf') { S.mf[el.dataset.k] = el.value; if (el.dataset.k === 's') { const sm = $('#mfsum'); if (sm) sm.innerHTML = mfSum(); } }
  else if (k === 'mfr') { const r = S.mf.rows[r0(el.dataset.k)]; if (r) { r.g = num(el.value); const sm = $('#mfsum'); if (sm) sm.innerHTML = mfSum(); } }
  else if (k === 'afq') { S.pq = el.value; const l = $('#apl'); if (l) l.innerHTML = pickRows(); }
  else if (k === 'eg') { const r = S.eat?.rows[r0(el.dataset.k)]; if (r) { r.g = num(el.value); const sm = $('#eatsum'); if (sm) sm.innerHTML = eatSum(); } }
  else if (k === 'kg' || k === 'r') editWork(w => { w.ex[el.dataset.e].sets[el.dataset.s][k] = el.value.trim(); });
  else if (k === 'note') editWork(w => { w.note = el.value; });
});
document.addEventListener('change', e => {
  const el = e.target, k = el.dataset?.in; if (!k) return;
  if (k === 'routine' && el.value !== '') { const rt = S.plan.week[el.value]; editDay(d => { d.work = workFromPlan(S.date, rt); }); render(); toast(`Rutina: ${rt.title}`); }
  else if (k === 'wh') { const g = num($('#wg')?.value), p = num($('#wp')?.value), kc = num($('#wk')?.value); if (g > 0 && p > 0 && kc > 0 && p <= g) { S.wh = { g, p, kcal: kc }; LS.set('whey', S.wh); applyWhey(); render(); toast('Scoop actualizado'); } else toast('Revisa los números del scoop'); }
  else if (k === 'sch') { if (el.value) { S.schOpen = true; saveSched({ [el.dataset.k]: el.value }); render(); checkBed(); } }
  else if (['wfrom', 'wto', 'wevery', 'wglass', 'gym'].includes(k)) {
    S.plan.water = { from: '08:00', to: '22:00', every: 2, glass: 250, ...(S.plan.water || {}) };
    if (k === 'wfrom') S.plan.water.from = el.value; if (k === 'wto') S.plan.water.to = el.value; if (k === 'wevery') S.plan.water.every = num(el.value); if (k === 'wglass') S.plan.water.glass = num(el.value); if (k === 'gym') S.plan.gymTime = el.value;
    savePlan();
  }
});
/* aviso de versión nueva: compara con version.json sin caché */
const APP_V = 12;
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const v = (await r.json()).v;
    if (num(v) > APP_V && !$('#upd')) {
      document.body.insertAdjacentHTML('beforeend', '<div id="upd" role="status" style="position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));z-index:30;background:var(--ink);color:var(--bg);border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 6px 24px rgba(0,0,0,.3)"><span>Hay una versión nueva de la app.</span><button class="btn pri" data-act="upd" style="min-height:40px">Actualizar</button></div>');
    }
  } catch {}
}
checkUpdate();
setInterval(checkBed, 60000);
document.addEventListener('toggle', e => { if (e.target.id === 'schd') S.schOpen = e.target.open; }, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkBed(); });
/* al volver a la app otro día, mostrar hoy */
let lastDay = todayKey();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && todayKey() !== lastDay) { if (S.date === lastDay) S.date = todayKey(); lastDay = todayKey(); if ($('#sheet').hidden) render(); } });

/* ---------- arranque ---------- */
S.pantry = LS.get('pantry', null);
if (!Array.isArray(S.pantry)) { S.pantry = seedPantry(); savePantry(); }
if (LS.get('pantryV', 1) < 2) { for (const [n, q, cat] of [['Pechuga de pollo', 'congelada', 'prot'], ['Proteína en polvo', 'tarro', 'prot']]) if (!S.pantry.some(x => norm(x.n) === norm(n))) S.pantry.push({ id: rid(), n, q, cat }); savePantry(); LS.set('pantryV', 3); }
if (LS.get('pantryV', 1) < 3) { S.pantry.forEach(x => { if (norm(x.n) === 'pollo') { x.n = 'Pechuga de pollo'; x.q = x.q === 'congelado' ? 'congelada' : x.q; } }); savePantry(); LS.set('pantryV', 3); }
{ const sel = LS.get('bld', []); if (Array.isArray(sel)) S.bld.sel = sel.filter(id => BI.some(b => b.id === id)); }
loadMyFoods();
{ const w = LS.get('whey', null); S.wh = w && num(w.g) > 0 && num(w.p) > 0 && num(w.kcal) > 0 ? w : { g: 30, p: 22.5, kcal: 114 }; applyWhey(); }
const me0 = LS.get('me', null);
if (me0 && D.PROFILES[me0]) login(me0);
try { navigator.storage?.persist?.(); } catch {}
render();
checkBed();
}
