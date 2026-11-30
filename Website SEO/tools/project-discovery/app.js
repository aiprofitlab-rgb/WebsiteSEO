/* Project discovery: the form itself. Questions live in questions.js, the proposal guide
   in guide.js; this file only draws, saves and sends.

   WHERE A FINISHED BRIEF GOES: a Google Apps Script web app bound to the "Project
   discovery" sheet (project-discovery-apps-script.gs, set up once, see
   docs/project-discovery.md). Paste its /exec URL here. While it is empty the page still
   works: Send lands on the copy / share / WhatsApp / email screen and never claims it sent. */
const BRIEF_ENDPOINT = "https://script.google.com/macros/s/AKfycbxbQ7G6bRzhMkQk3-o3FSejE64hT7kppFdo3OhV25_87tcqn0uvL3DnCqDZYkiu_08L/exec";
/* api.whatsapp.com, never wa.me: some Omani mobile networks drop DNS for wa.me. */
const CONTACT = { email:"hello@aiprofitlab.io", wa:"+968 9924 5250", num:"96899245250" };
const SITE = "https://aiprofitlab.io";
const MAX_FILE = 12 * 1024 * 1024, MAX_TOTAL = 25 * 1024 * 1024;

/* ---------------- state ---------------- */
const QS = new URLSearchParams(location.search);
const qp = (k, n) => (QS.get(k) || "").trim().slice(0, n || 80);
const AGENT_NAME = qp("by", 60);              /* ?by=Ahmed  the agent is filling it in */
const REF_NAME = qp("ref", 60);               /* ?ref=Ahmed the agent sent it, the client fills it in */
const AGENT_MODE = QS.has("by");
const PREPARED = qp("b");
const DRAFT_KEY = "apl-project-discovery-v1" + (AGENT_MODE ? "-agent" : "");
const newSid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const LANGS = ["en", "ar", "fa"], okLang = (l) => LANGS.includes(l) ? l : "en";
const S = { lang:okLang(document.documentElement.lang), at:"welcome", a:{}, sid:newSid(), done:null, fix:null };
const files = [];                              /* File objects: in memory only */
try {
  const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
  if (d && d.a) { S.a = d.a; S.at = d.at || "welcome"; S.lang = okLang(d.lang); if (d.sid) S.sid = String(d.sid); }
} catch (e) {}
/* Personal links fill EMPTY answers only, so someone who has started is never overwritten. */
[["b", "business"], ["n", "name"], ["w", "whatsapp"]].forEach(([p, k]) => { const v = qp(p, 120); if (v && !String(S.a[k] || "").trim()) S.a[k] = v; });
if (QS.has("s") && !picked(S.a).length) S.a.services = qp("s", 120).split(",").map(x => x.trim()).filter(x => svc(x));

let saveTimer = null;
function persist(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ a:S.a, at:S.at, lang:S.lang, sid:S.sid })); } catch (e) {} }, 250);
}
function ar(n){ return Number(n).toLocaleString("ar-EG"); }
const I = () => LI(S.lang);
const tr = (p) => Array.isArray(p) ? (p[I()] != null ? p[I()] : p[0]) : (p || "");
const num = (n) => S.lang === "ar" ? ar(n) : S.lang === "fa" ? faN(n) : String(n);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const waUrl = (text, n) => "https://api.whatsapp.com/send?" + (n ? "phone=" + n + "&" : "") + "text=" + encodeURIComponent(text);
const digits = (s) => { let d = String(s || "").replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/\D/g, "").replace(/^00/, ""); return d.length === 8 ? "968" + d : d; };

/* ---------------- parts and screens: rebuilt from the answers ---------------- */
function parts(){
  const core = (k) => ({ key:k, t:CORE[k].t, screens:CORE[k].screens });
  const out = [core("business"), core("why"), core("needs")];
  const ask = picked(S.a).length ? asked(S.a) : [];
  ask.forEach(s => out.push({ key:"m:" + s, t:svc(s).l, screens:MODULES[s], mod:s }));
  out.push(core("working"), core("money"));
  if (AGENT_MODE) out.push({ key:"agent", t:AGENT.t, screens:AGENT.screens });
  return out;
}
/* A "which comes first" screen is pointless for a single service. */
const skip = (sc) => sc.id === "order" && picked(S.a).length < 2;
function screens(){
  return parts().flatMap((p, pi) => { const l = p.screens.filter(sc => !skip(sc)); return l.map((sc, i) => ({ id:sc.id, h:sc.h, p:sc.p, f:sc.f, part:p, pi, i, n:l.length })); });
}
const visible = (sc) => sc.f.filter(f => isShown(f, S.a));
const view = () => S.done ? "done" : S.at === "welcome" ? "welcome" : S.at === "review" ? "review" : "q";
function cur(){
  if (view() !== "q") return null;
  const l = screens(), i = l.findIndex(s => s.id === S.at);
  if (i < 0) { S.at = "pick"; return l.find(s => s.id === "pick"); }
  return l[i];
}
const COST = { area:40, many:16, one:9, text:18, email:12, tel:14, services:25, prio:20, first:8, upload:25 };
const mins = (l) => Math.max(1, Math.round(l.reduce((t, sc) => t + visible(sc).reduce((n, f) => n + (COST[f.t] || 12), 0), 0) / 60));

/* ---------------- motion: house curve, nothing bouncy, off for reduced motion ---------------- */
const hasGsap = typeof window.gsap !== "undefined";
let reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (hasGsap) gsap.matchMedia().add({ r:"(prefers-reduced-motion: reduce)", ok:"(prefers-reduced-motion: no-preference)" }, c => { reduce = !!c.conditions.r; });
const EASE = "power3.out", CLR = "transform,opacity,visibility";
const motion = () => hasGsap && !reduce;
const dirSign = () => document.documentElement.dir === "rtl" ? -1 : 1;
function animateIn(){
  if (!motion()) return;
  const form = $("#form"), tl = gsap.timeline({ defaults:{ ease:EASE, overwrite:"auto" } });
  tl.fromTo($$(".step-head h1 .wipe>span", form), { yPercent:106 }, { yPercent:0, duration:.85 }, 0);
  const it = $$(".step-head .eyebrow,.step-head .lede,.fields>.q:not([hidden]),.welcome-body>*,.rev>*,.done-col>*,.nav", form);
  tl.fromTo(it, { autoAlpha:0, y:18 }, { autoAlpha:1, y:0, duration:.6, stagger:{ amount:Math.min(.36, it.length * .05) }, clearProps:CLR }, .06);
  /* The one standout moment: on review, the finished scope sheet builds itself. */
  const big = $(".rev-sheet .sheet", form);
  if (big) tl.fromTo(big, { autoAlpha:0, y:26 }, { autoAlpha:1, y:0, duration:.8, clearProps:CLR }, .1)
    .fromTo($$(".sc-head,.sh-sec", big), { autoAlpha:0, y:12 }, { autoAlpha:1, y:0, duration:.5, stagger:.08, clearProps:CLR }, .3)
    .fromTo($$(".line .bar i", big), { scaleX:0 }, { scaleX:(i, el) => +el.dataset.p, duration:.9, stagger:.07 }, .45);
}
function swap(fn, dir){
  const form = $("#form");
  if (!motion() || !form.children.length) { fn(); return; }
  const dx = 20 * dir * dirSign();
  gsap.to(form, { autoAlpha:0, x:-dx, duration:.18, ease:"power2.in", overwrite:"auto", onComplete(){
    fn(); gsap.fromTo(form, { autoAlpha:0, x:dx }, { autoAlpha:1, x:0, duration:.4, ease:EASE, clearProps:CLR }); animateIn();
  } });
}
function toast(m){
  const t = $("#toast"); t.textContent = m;
  if (motion()) { gsap.killTweensOf(t); gsap.timeline().fromTo(t, { autoAlpha:0, y:10 }, { autoAlpha:1, y:0, duration:.3, ease:EASE }).to(t, { autoAlpha:0, duration:.3, delay:2 }); }
  else { t.style.cssText = "visibility:visible;opacity:1"; setTimeout(() => { t.style.cssText = ""; }, 2400); }
}

/* ---------------- fields ---------------- */
const TICK = '<span class="tick" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-4.9"/></svg></span>';
const ICON = {
  web:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M6.5 7h.01M9 7h.01"/>', shop:'<path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  erp:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13v7M13 16.5h7"/>', dash:'<path d="M4 20V10M10 20V4M16 20v-7M20 20H4"/>',
  social:'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M10 9.5l5 2.5-5 2.5z"/>', ads:'<path d="M4 10v4l10 4V6z"/><path d="M14 9a3 3 0 0 1 0 6M7 15v4"/>', seo:'<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>',
  ai:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>', auto:'<path d="M5 12a7 7 0 0 1 12-5l2 2M19 12a7 7 0 0 1-12 5l-2-2"/><path d="M19 5v4h-4M5 19v-4h4"/>',
  brand:'<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>', media:'<rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="12" cy="13" r="3.2"/><path d="M8 7l1.5-2.5h5L16 7"/>', app:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>', other:'<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>'
};
const opt = (o) => o[I() + 1];
/* Typed answers find their own direction; chosen ones follow the page, or "700–1,500" reads backwards. */
const dirOf = (f) => ["text", "area", "tel", "email"].includes(f.t) ? ' dir="auto"' : "";
function fieldHTML(f){
  const v = S.a[f.k], id = "f-" + f.k, hid = isShown(f, S.a) ? "" : " hidden";
  const reqd = f.req ? `<span class="req">${tr(UI.req)}</span>` : "";
  const hint = f.h ? `<div class="hint" id="h-${f.k}">${esc(tr(f.h))}</div>` : "", desc = f.h ? ` aria-describedby="h-${f.k}"` : "", ph = f.ph ? ` placeholder="${esc(tr(f.ph))}"` : "";
  const err = `<div class="err" id="e-${f.k}" role="alert"></div>`;
  const wrapL = (inner) => `<div class="q" data-q="${f.k}"${hid}><label for="${id}">${esc(tr(f.q))}${reqd}</label>${hint}${inner}${err}</div>`;
  const wrapG = (role, inner) => `<div class="q" data-q="${f.k}" role="${role}" aria-labelledby="l-${f.k}"${hid}><div class="lbl" id="l-${f.k}">${esc(tr(f.q))}${reqd}</div>${hint}${inner}${err}</div>`;
  switch (f.t) {
    case "text": case "email": case "tel":
      return wrapL(`<input type="${f.t}" id="${id}" data-k="${f.k}" value="${esc(v || "")}"${ph}${f.ac ? ` autocomplete="${f.ac}"` : ""}${desc}${f.ltr || f.t !== "text" ? ' dir="ltr" class="ltr-field"' : ' dir="auto"'}>`);
    case "area":
      return wrapL(`<textarea id="${id}" data-k="${f.k}" class="${f.short ? "short" : ""}${f.ltr ? " ltr-field" : ""}" dir="${f.ltr ? "ltr" : "auto"}"${ph}${desc}>${esc(v || "")}</textarea>`);
    case "one":
      return wrapG("radiogroup", `<div class="chips">${f.o.map(o => `<label class="chip${o[0] === "ns" ? " ns" : ""}"><input type="radio" name="${f.k}" data-one="${f.k}" value="${o[0]}"${v === o[0] ? " checked" : ""}><span>${esc(opt(o))}</span></label>`).join("")}</div>`);
    case "many": {
      const sel = Array.isArray(v) ? v : [], full = f.max && sel.length >= f.max ? 1 : 0;
      return wrapG("group", `<div class="chips">${f.o.map(o => `<label class="chip${o[0] === "ns" ? " ns" : ""}" data-full="${full}"><input type="checkbox" data-many="${f.k}" value="${o[0]}"${sel.includes(o[0]) ? " checked" : ""}><span>${esc(opt(o))}</span></label>`).join("")}</div>`);
    }
    case "services": {
      const sel = Array.isArray(v) ? v : [];
      return wrapG("group", `<div class="cards svcs">${SERVICES.map(s => `<label class="card svc"><input type="checkbox" data-svc value="${s.v}"${sel.includes(s.v) ? " checked" : ""}>${TICK}<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[s.v]}</svg></span><h3>${esc(tr(s.l))}</h3><p>${esc(tr(s.d))}</p></label>`).join("")}</div>`);
    }
    case "prio":
      return wrapG("group", `<div class="prio">${picked(S.a).map(s => `<div class="r"><span id="pr-${s}">${esc(tr(svc(s).l))}</span><div class="seg3" role="radiogroup" aria-labelledby="pr-${s}">${["now", "next", "later"].map((w, j) => `<label><input type="radio" name="prio-${s}" data-prio="${s}" value="${w}"${(v || {})[s] === w ? " checked" : ""}><span>${tr(UI.prio)[j]}</span></label>`).join("")}</div></div>`).join("")}</div>`);
    case "first":
      return wrapG("radiogroup", `<div class="chips">${picked(S.a).map(s => `<label class="chip"><input type="radio" name="first" data-one="first" value="${s}"${v === s ? " checked" : ""}><span>${esc(tr(svc(s).l))}</span></label>`).join("")}</div>`);
    case "upload":
      return wrapG("group", `<div class="up"><div class="files" id="files">${fileChips()}</div>
        <div><label class="btn btn-ghost up-btn" style="padding:9px 18px;font-size:.9rem">${tr(UI.up)}<input type="file" class="sr" id="upIn" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip"></label></div>
        <div class="ferr" id="ferr" role="alert"></div>
        <textarea class="short ltr-field" dir="ltr" data-links="${f.k}" placeholder="${esc(tr(UI.upPh))}" aria-labelledby="l-${f.k}">${esc((v || {}).links || "")}</textarea><div class="note">${tr(UI.upNote)}</div></div>`);
  }
  return "";
}
const kb = (n) => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1) + " MB";
const fileChips = () => files.map((x, i) => `<span class="file"><span title="${esc(x.name)}" dir="auto">${esc(x.name)}</span><span class="sz" dir="ltr">${kb(x.size)}</span><button type="button" data-unfile="${i}" aria-label="${tr(UI.remove)} ${esc(x.name)}">×</button></span>`).join("");
function addFiles(list){
  let msg = "";
  list.forEach(x => {
    if (x.size > MAX_FILE) msg = tr(UI.tooBig)(x.name);
    else if (files.reduce((n, y) => n + y.size, 0) + x.size > MAX_TOTAL) msg = tr(UI.tooMuch)(x.name);
    else if (!files.some(y => y.name === x.name && y.size === x.size)) files.push(x);
  });
  $("#files").innerHTML = fileChips(); $("#ferr").textContent = msg;
}
function fieldError(f){
  if (!isShown(f, S.a)) return "";
  if (f.req && !isFilled(f, S.a)) return tr(f.t === "services" ? UI.pick : UI.fill);
  if (f.t === "email" && S.a[f.k] && !/^\S+@\S+\.\S{2,}$/.test(String(S.a[f.k]).trim())) return tr(UI.badMail);
  return "";
}

/* ---------------- header progress ---------------- */
function buildSegs(){
  $("#segs").innerHTML = parts().map((p, i) => `<button type="button" class="seg" data-part="${i}" aria-label="${esc(tr(p.t))}" title="${esc(tr(p.t))}"><i></i></button>`).join("");
}
function progress(){
  const v = view(), sc = cur(), l = screens();
  if ($$("#segs .seg").length !== parts().length) buildSegs();
  $$("#segs .seg").forEach((b, pi) => {
    const to = v === "review" || v === "done" ? 1 : v === "welcome" ? 0 : pi < sc.pi ? 1 : pi === sc.pi ? (sc.i + 1) / sc.n : 0, i = b.firstElementChild;
    if (sc && sc.pi === pi) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    if (motion()) gsap.to(i, { scaleX:to, duration:.6, ease:EASE, overwrite:"auto" }); else i.style.transform = "scaleX(" + to + ")";
  });
  const rest = v === "welcome" ? l : v === "q" ? l.slice(l.findIndex(s => s.id === sc.id)) : [];
  $("#progT").textContent = v === "q" ? tr(sc.part.t) : v === "welcome" ? tr(UI.eyebrow) : tr(UI.revE);
  /* Before anything is picked the detail screens don't exist yet, so no estimate. */
  $("#progL").textContent = v === "review" ? tr(UI.ready) : v === "q" && picked(S.a).length ? tr(UI.left)(mins(rest)) : "";
}

/* ---------------- screens ---------------- */
function head(eyebrow, h, p){
  return `<div class="step-head"><div class="eyebrow"><span class="ast" aria-hidden="true">✼</span><span>${esc(eyebrow)}</span></div><h1 tabindex="-1"><span class="wipe"><span>${esc(h)}</span></span></h1>${p ? `<p class="lede">${esc(p)}</p>` : ""}</div>`;
}
const arrow = '<span class="arr" aria-hidden="true">→</span>', arrowB = '<span class="arr back" aria-hidden="true">→</span>';
/* Always the plain link: prospects never see an agent's name in it. */
const shareLink = () => SITE + "/" + S.lang + "/project-discovery/";
function renderWelcome(){
  const ps = [CORE.business.t, CORE.why.t, CORE.needs.t, UI.modPart, CORE.working.t, CORE.money.t];
  return head(PREPARED ? tr(UI.prepared)(PREPARED) : tr(UI.eyebrow), tr(UI.h1), tr(UI.lede)) + `<div class="welcome-body">
    ${AGENT_MODE ? `<div class="agentbox"><span class="agent-tag">${tr(UI.agent)}${AGENT_NAME ? ": " + esc(AGENT_NAME) : ""}</span><p>${tr(UI.agentP)}</p><div class="row-btns"><a class="btn btn-ghost" target="_blank" rel="noopener" href="${esc(waUrl(tr(UI.agentMsg)(shareLink())))}">${tr(UI.agentWa)}</a><button type="button" class="btn btn-ghost" data-act="link">${tr(UI.agentCopy)}</button></div></div>` : ""}
    <div class="facts">${tr(UI.facts).map(x => `<span>${x}</span>`).join("")}</div>
    <ol class="chapters">${ps.map((t, i) => `<li><span class="n">${num(i + 1).padStart(2, num(0))}</span><b>${esc(tr(t))}</b></li>`).join("")}</ol>
    ${S.lang === "ar" ? `<div class="ar-note">${tr(UI.arNote)}</div>` : ""}</div>
    <div class="nav"><div class="go"><button type="button" class="btn btn-primary" data-nav="next">${tr(UI.start)} ${arrow}</button></div></div>`;
}
function unsent(){
  return S.fix ? `<div class="unsent" role="status"><p><strong>${tr(UI.notSent)}</strong> ${tr(S.fix === "missing" ? UI.notSentM : UI.notSentF)}</p><button type="button" class="btn btn-primary" data-nav="review">${tr(UI.backRev)} ${arrow}</button></div>` : "";
}
function renderScreen(sc){
  const l = screens(), last = l[l.length - 1].id === sc.id;
  return head(tr(sc.part.t) + (sc.n > 1 ? " · " + tr(UI.of)(sc.i + 1, sc.n) : ""), tr(sc.h), sc.p ? tr(sc.p) : "") + unsent() + `<div class="fields">${sc.f.map(fieldHTML).join("")}</div>
    <div class="nav"><button type="button" class="btn btn-ghost" data-nav="back">${arrowB} ${tr(UI.back)}</button><span class="saved">${tr(UI.saved)}</span>
    <div class="go"><button type="button" class="btn btn-primary" data-nav="next">${tr(last ? UI.toReview : UI.next)} ${arrow}</button></div></div>`;
}
function refreshShown(){
  const sc = cur(); if (!sc) return;
  sc.f.forEach(f => {
    if (!f.show) return;
    const el = $(`[data-q="${f.k}"]`), on = isShown(f, S.a); if (!el || el.hidden === !on) return;
    el.hidden = !on;
    if (on && motion()) gsap.fromTo(el, { autoAlpha:0, y:-8 }, { autoAlpha:1, y:0, duration:.4, ease:EASE, clearProps:CLR });
  });
}

/* ---------------- the scope sheet ---------------- */
let lastP = {};
function sheetHTML(){
  const a = S.a, P = picked(a), G = groups(a), ask = P.length ? asked(a) : [];
  const cl = {}; let n = 0, m = 0;
  ask.forEach(s => { cl[s] = clarity(a, s); n += cl[s].n; m += cl[s].of; });
  const pct = m ? Math.round(n / m * 100) : 0, C = 2 * Math.PI * 9;
  const line = (s) => { const c = cl[s]; return `<div class="line${c && c.st === "ready" ? " is-ready" : ""}" data-s="${s}"><span>${esc(tr(svc(s).l))}${a.first === s && P.length > 1 ? ` <span class="star">${tr(UI.first)}</span>` : ""}</span><span class="m">${c ? (c.n === c.of ? tr(UI.complete) : tr(UI.of)(c.n, c.of)) : tr(UI.details)}</span>${c ? `<span class="bar"><i data-p="${c.pct.toFixed(3)}" style="transform:scaleX(${c.pct.toFixed(3)})"></i></span>` : ""}</div>`; };
  const i18 = (k) => val(FIELDS[k], a, S.lang);
  const facts = [["when", "deadline"], ["b1", "budget1"], ["bm", "budgetM"], ["who", "decider"]].map(([u, k]) => [tr(UI.f[u]), i18(k)]).filter(r => r[1]);
  return `<div class="sh-top"><span class="sh-title"><span class="ast" aria-hidden="true">✼</span>${tr(UI.sheet)}</span><span class="sh-pct"><svg class="ring" viewBox="0 0 22 22" aria-hidden="true"><circle class="bg" cx="11" cy="11" r="9"/><circle class="fg" cx="11" cy="11" r="9" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg><span dir="ltr">${num(pct)}${S.lang === "en" ? "%" : "٪"}</span></span></div>
    <div class="sc-head"><div class="sc-name${a.business ? "" : " is-ghost"}" dir="auto">${esc(a.business || tr(UI.ghostName))}</div>${a.does ? `<p class="sc-does" dir="auto">${esc(String(a.does).slice(0, 110))}${a.does.length > 110 ? "…" : ""}</p>` : ""}</div>
    ${P.length ? ["now", "next", "later"].map((w, j) => G[w].length ? `<div class="sh-sec"><div class="sh-k">${tr(UI.prio)[j]}</div><div class="lines">${G[w].map(line).join("")}</div></div>` : "").join("") : `<div class="sh-sec"><div class="ghost">${tr(UI.ghostSvc)}</div></div>`}
    <div class="sh-sec">${facts.length ? `<dl class="facts2">${facts.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>` : `<div class="ghost">${tr(UI.ghostFacts)}</div>`}</div>`;
}
function paintInto(el, big, quiet){
  if (!el) return;
  el.innerHTML = `<div class="sheet${big ? " big" : ""}">${sheetHTML()}</div>`;
  if (quiet || !motion()) return;
  $$(".line", el).forEach(li => {
    const s = li.dataset.s, i = $(".bar i", li);
    if (!(s in lastP)) gsap.fromTo(li, { autoAlpha:0, x:-10 * dirSign() }, { autoAlpha:1, x:0, duration:.45, ease:EASE, clearProps:CLR });
    if (i) gsap.fromTo(i, { scaleX:lastP[s] || 0 }, { scaleX:+i.dataset.p, duration:.55, ease:EASE });
  });
}
function paint(quiet){
  paintInto($("#sideSheet"), false, quiet);
  if ($("#drawer").open) paintInto($("#drawerSheet"), false, quiet);
  const r = $(".rev-sheet"); if (r) paintInto(r, true, true);
  const d = $(".done-sheet"); if (d) paintInto(d, true, true);
  lastP = {}; $$("#sideSheet .line").forEach(li => { const i = $(".bar i", li); lastP[li.dataset.s] = i ? +i.dataset.p : 0; });
  const l = screens(), sc = cur(), pctEl = $("#sideSheet .sh-pct span");
  $("#peekT").textContent = tr(UI.scopeShort); $("#peekP").textContent = picked(S.a).length && pctEl ? pctEl.textContent : "";
  $("#peek").setAttribute("aria-label", tr(UI.yourScope));
  $("#dockBack").setAttribute("aria-label", tr(UI.back));
  $("#dockNext").innerHTML = tr(sc && l[l.length - 1].id === sc.id ? UI.toReview : UI.next) + " " + arrow;
}
let queued = false;
function schedulePaint(){ if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; paint(false); progress(); }); }

const drawer = $("#drawer");
function openDrawer(){
  if (drawer.showModal) drawer.showModal(); else drawer.setAttribute("open", "");
  paintInto($("#drawerSheet"), false, true);
  if (motion()) { gsap.fromTo(".drawer .panel", { yPercent:100 }, { yPercent:0, duration:.45, ease:EASE, overwrite:"auto" }); gsap.fromTo(".drawer .scrim", { autoAlpha:0 }, { autoAlpha:1, duration:.3, overwrite:"auto" }); }
}
function closeDrawer(){
  const shut = () => { if (drawer.close) drawer.close(); else drawer.removeAttribute("open"); $("#peek").focus({ preventScroll:true }); };
  if (!motion()) { shut(); return; }
  gsap.to(".drawer .panel", { yPercent:100, duration:.3, ease:"power2.in", overwrite:"auto", onComplete:shut }); gsap.to(".drawer .scrim", { autoAlpha:0, duration:.28, overwrite:"auto" });
}
drawer.addEventListener("cancel", e => { e.preventDefault(); closeDrawer(); });

/* ---------------- review, done ---------------- */
function reviewList(){
  return parts().map(p => {
    const fs = p.screens.filter(sc => !skip(sc)).flatMap(sc => visible(sc));
    const ok = (f) => f.t === "upload" ? files.length || isFilled(f, S.a) && val(f, S.a) : isFilled(f, S.a);
    const n = fs.filter(ok).length, miss = fs.some(f => fieldError(f));
    return `<details class="rv"${miss ? " open" : ""}><summary><span class="rv-t">${esc(tr(p.t))}</span><span class="rv-n">${tr(UI.of)(n, fs.length)}</span>${miss ? `<span class="rv-miss">${tr(UI.need)}</span>` : ""}</summary><div class="rv-body"><button type="button" class="edit" data-go="${p.screens[0].id}">${tr(UI.edit)}</button><dl>
      ${fs.map(f => { const t = f.t === "upload" ? files.map(x => x.name).concat(val(f, S.a) || []).join("\n") : val(f, S.a, S.lang), m = fieldError(f); return `<div><dt>${esc(tr(f.q))}</dt><dd${dirOf(f)} class="${m ? "miss" : t ? "" : "empty"}">${m ? tr(UI.need) : t ? esc(t) : tr(UI.none)}</dd></div>`; }).join("")}</dl></div></details>`;
  }).join("");
}
function renderReview(){
  return head(tr(UI.revE), tr(UI.revH), tr(UI.revP)) + `<div class="rev-layout"><div class="rev-sheet"></div><div class="rev">${reviewList()}</div></div>
    <div class="nav"><div class="unsent" role="status"><p><strong>${tr(UI.notSent)}</strong> ${tr(UI.notSentR)}${BRIEF_ENDPOINT ? `<small>${tr(UI.ping)}</small>` : ""}</p></div>
    <button type="button" class="btn btn-ghost" data-nav="back">${arrowB} ${tr(UI.back)}</button><div class="go"><button type="button" class="btn btn-primary" id="sendBtn" data-nav="send">${tr(UI.send)} ${arrow}</button></div></div>`;
}
const meta = () => ({ lang:S.lang, prices:PRICES, agent:AGENT_NAME || REF_NAME, at:new Date().toLocaleString("en-GB", { timeZone:"Asia/Muscat", dateStyle:"medium", timeStyle:"short" }) });
const usText = () => briefText(S.a, meta(), "us");
/* "Answers" is always the client's copy, in agent mode too, so notes can't be sent to a
   client by mistake. Only the buttons inside the proposal guide carry the notes. */
const shareText = () => briefText(S.a, meta(), "client");
const guideAll = () => guideNow() + "\n\n---\n\n" + usText();
const guideNow = () => guideText(S.a, buildGuide(S.a, meta()), meta());
function guideHTML(){
  const a = S.a, g = buildGuide(a, meta()), ul = (l) => `<ul>${l.map(x => `<li dir="auto">${esc(x)}</li>`).join("")}</ul>`;
  if (!g.route) return "";
  return `<div class="guide-in" lang="en"><section class="how"><h2>${esc(g.route.t)}</h2><p>${esc(g.route.why)}</p>${ul(g.route.steps)}</section>
    ${g.settle.length ? `<section><h2>Settle before you quote</h2>${ul(g.settle)}</section>` : ""}
    ${g.follow.rows.length ? `<section><h2>Still to ask (${g.follow.rows.length})</h2>${g.follow.lang !== "en" ? ul(g.follow.rows.map(r => (r.s ? nm(r.s) + ": " : "") + r.f.q[0])) + "<br>" : ""}<pre class="msg" dir="auto">${esc(g.follow.msg)}</pre><div class="row-btns"><button type="button" class="btn btn-ghost" data-act="ask">${tr(UI.askCopy)}</button>${digits(a.whatsapp) ? `<a class="btn btn-ghost" target="_blank" rel="noopener" href="${esc(waUrl(g.follow.msg, digits(a.whatsapp)))}">${tr(UI.askWa)}</a>` : ""}</div></section>` : ""}
    <section><h2>Scope, service by service</h2>${g.services.map(x => `<div class="gs"><h3>${WHEN_EN[x.when]} · ${esc(x.name)}</h3><div class="st">${ST_EN[x.cl.st]}${x.cl.st === "later" ? "" : " (" + x.cl.n + " of " + x.cl.of + ")"} · ${esc(priceText(x.price))}</div>${x.scope.length ? `<dl>${x.scope.map(r => `<dt>${esc(r[0])}</dt><dd dir="auto">${esc(r[1])}</dd>`).join("")}</dl>` : ""}${x.bigger.length ? `<p class="big"><b>Makes it bigger:</b> ${esc(x.bigger.join("; "))}.</p>` : ""}</div>`).join("")}</section>
    <section><h2>Their words</h2><blockquote dir="auto">${esc(a.problem || "")}</blockquote><blockquote dir="auto">${esc(a.success || "")}</blockquote></section>
    ${g.incl.in.length ? `<section><h2>Included</h2>${ul(g.incl.in)}</section>` : ""}${g.incl.out.length ? `<section><h2>Not included</h2>${ul(g.incl.out)}</section>` : ""}${g.incl.ask.length ? `<section><h2>Decide and state either way</h2>${ul(g.incl.ask)}</section>` : ""}
    ${g.lead.length ? `<section><h2>What to lead with</h2>${ul(g.lead)}</section>` : ""}
    <div class="row-btns"><button type="button" class="btn btn-primary" data-act="guide">${tr(UI.guideCopy)}</button>${navigator.share ? `<button type="button" class="btn btn-ghost" data-act="shareGuide">${tr(UI.guideShare)}</button>` : ""}<button type="button" class="btn btn-ghost" data-act="printGuide">${tr(UI.print)}</button></div></div>`;
}
function renderDone(){
  const ok = S.done.saved, failed = S.done.failed;
  const h = ok ? (AGENT_MODE ? UI.agOkH : UI.okH) : AGENT_MODE ? UI.agOutH : UI.outH, p = ok ? (AGENT_MODE ? UI.agOkP : UI.okP) : AGENT_MODE ? UI.agOutP : UI.outP;
  return head(tr(UI.doneE), tr(h), tr(p)) + `<div class="done-grid"><div class="done-sheet"></div><div class="done-col" style="display:grid;gap:22px">
    ${failed ? `<p class="fail">${tr(UI.failP)}</p>` : ""}
    ${ok && !AGENT_MODE ? `<ol class="next-steps">${tr(UI.steps).map((x, i) => `<li><span class="n">${num(i + 1)}</span><span>${x}</span></li>`).join("")}</ol>` : ""}
    <div class="done-box"><div class="row-btns">
      ${failed ? `<button type="button" class="btn btn-primary" data-nav="send" id="sendBtn">${tr(UI.retry)}</button>` : ""}
      ${!ok && navigator.share ? `<button type="button" class="btn ${failed ? "btn-ghost" : "btn-primary"}" data-act="share">${tr(UI.share)}</button>` : ""}
      <button type="button" class="btn btn-ghost" data-act="copy">${tr(UI.copy)}</button><button type="button" class="btn btn-ghost" data-act="print">${tr(UI.print)}</button></div>
      <div class="contact"><div><span class="k">${tr(UI.waK)}</span><span class="v" dir="ltr">${CONTACT.wa}</span><a target="_blank" rel="noopener" href="${esc(waUrl(tr(UI.waMsg)(S.a.business || ""), CONTACT.num))}">${tr(UI.openWa)}</a></div>
      <div><span class="k">${tr(UI.emailK)}</span><span class="v" dir="ltr">${CONTACT.email}</span><a href="mailto:${CONTACT.email}?subject=${encodeURIComponent("Project discovery: " + (S.a.business || ""))}">${tr(UI.openMail)}</a></div></div></div>
    ${AGENT_MODE ? `<details class="guide"><summary>${tr(UI.guide)} <small>${tr(UI.guideS)}</small></summary>${guideHTML()}</details>` : ""}
    </div></div><div class="nav"><div class="go"><button type="button" class="btn btn-ghost" data-act="new">${tr(UI.fresh)}</button></div></div>`;
}
function printDoc(kind){
  const L = S.lang, rows = (t, fs) => { const r = fs.filter(f => isShown(f, S.a) && f.t !== "upload" && isFilled(f, S.a)); return r.length ? `<h2>${esc(t)}</h2>` + r.map(f => `<div class="qa"><span>${esc(tr(f.q))}</span><span${dirOf(f)}>${esc(val(f, S.a, L))}</span></div>`).join("") : ""; };
  const body = kind === "guide" ? `<h1>${esc(S.a.business || "")}</h1>` + guideHTML() : `<h1>${esc(S.a.business || "")}</h1>` + parts().filter(p => p.key !== "agent").map(p => rows(tr(p.t), p.screens.flatMap(s => s.f))).join("");
  $("#print").innerHTML = `<div class="ph"><img src="/assets/brand/wordmark-primary.svg" alt="AI Profit Lab"><span>${tr(kind === "guide" ? UI.guide : UI.eyebrow)} · <span>${new Date().toLocaleDateString({ en:"en-GB", ar:"ar-OM", fa:"fa-IR-u-ca-gregory" }[L], { dateStyle:"long" })}</span></span></div>${body}<div class="pf" dir="ltr">aiprofitlab.io · ${CONTACT.email} · ${CONTACT.wa}</div>`;
  const t = document.title; document.title = (kind === "guide" ? "Proposal guide - " : "Project brief - ") + (S.a.business || "");
  const img = $("#print img"), go = () => { window.print(); document.title = t; };
  if (img.complete) go(); else { img.onload = img.onerror = go; }
}

function render(animate, dir){
  document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === "en" ? "ltr" : "rtl";
  $$(".lang button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
  document.title = tr(UI.title);
  $$("[data-only]").forEach(el => { el.hidden = el.dataset.only !== S.lang; });
  const home = $(".home"), hl = { en:"En", ar:"Ar", fa:"Fa" }[S.lang]; home.href = home.dataset["home" + hl]; home.setAttribute("aria-label", home.dataset["aria" + hl]);
  $("#sideNote").textContent = tr(UI.sideNote); $("#side").setAttribute("aria-label", tr(UI.sheet)); $("#drawerT").textContent = tr(UI.yourScope); $("#drawerClose").textContent = tr(UI.backQ);
  const draw = () => {
    const v = view(), sc = cur();
    document.body.dataset.view = v;
    $("#form").innerHTML = v === "done" ? renderDone() : v === "welcome" ? renderWelcome() : v === "review" ? renderReview() : renderScreen(sc);
    $(".shell").classList.toggle("wide", v === "review" || v === "done");
    progress(); paint(true);
    if (animate) { const h = $("#form h1"); if (h) h.focus({ preventScroll:true }); }
  };
  if (animate) swap(draw, dir || 1); else draw();
}
function go(id, dir){
  S.at = id; persist();
  if (id === "review") { S.fix = null; ping("review"); }
  buildSegs(); render(true, dir);
  window.scrollTo({ top:0, behavior:reduce ? "auto" : "smooth" });
}
function next(){
  const sc = cur(), l = screens();
  if (!sc) { if (S.at === "welcome") go(l[0].id, 1); return; }
  if (!validate(sc)) return;
  const i = l.findIndex(s => s.id === sc.id);
  go(i + 1 < l.length ? l[i + 1].id : "review", 1);
}
function back(){
  const l = screens();
  if (S.at === "review") { go(l[l.length - 1].id, -1); return; }
  const i = l.findIndex(s => s.id === S.at); go(i > 0 ? l[i - 1].id : "welcome", -1);
}
function validate(sc){
  let first = null;
  visible(sc).forEach(f => {
    const m = fieldError(f), q = $(`[data-q="${f.k}"]`); if (!q) return;
    q.classList.toggle("invalid", !!m); $("#e-" + f.k).textContent = m; if (m && !first) first = q;
  });
  if (!first) return true;
  first.scrollIntoView({ behavior:reduce ? "auto" : "smooth", block:"center" });
  const i = $("input,textarea", first); if (i) setTimeout(() => i.focus({ preventScroll:true }), reduce ? 0 : 320);
  return false;
}
function touched(k){
  const q = $(`[data-q="${k}"]`), f = FIELDS[k];
  if (q && f && q.classList.contains("invalid") && !fieldError(f)) { q.classList.remove("invalid"); $("#e-" + k).textContent = ""; }
  persist(); refreshShown(); schedulePaint();
}

/* ---------------- send ---------------- */
const readFile = (x) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ name:x.name, type:x.type || "application/octet-stream", data:String(r.result).split(",")[1] || "" }); r.onerror = () => rej(new Error("read " + x.name)); r.readAsDataURL(x); });
function payload(){
  const a = S.a, m = meta(), g = buildGuide(a, m), E = (k) => val(FIELDS[k], a, "en");
  return { form:"project-discovery", v:1, sid:S.sid, lang:S.lang, mode:AGENT_MODE ? "agent" : "client", agent:AGENT_NAME || REF_NAME, business:a.business || "", name:a.name || "", email:a.email || "", whatsapp:a.whatsapp || "", waDigits:digits(a.whatsapp),
    services:picked(a).map(nm).join(", "), now:g.G.now.map(nm).join(", "), first:E("first"), deadline:[E("deadline"), a.deadlineWhy].filter(Boolean).join(": "), budget1:E("budget1"), budgetM:E("budgetM"), decider:E("decider"), decideWhen:E("decideWhen"),
    route:g.route ? g.route.t : "", ready:g.ready + " of " + g.total, open:g.follow.rows.length, followUp:g.follow.msg, guide:guideText(a, g, m), text:usText(), rows:answerRows(a), json:JSON.stringify(a) };
}
async function send(){
  const bad = screens().find(sc => visible(sc).some(f => fieldError(f)));
  if (bad) { S.fix = "missing"; S.done = null; go(bad.id, -1); setTimeout(() => validate(cur()), reduce ? 60 : 700); return; }
  const btn = $("#sendBtn"); if (btn) { btn.disabled = true; btn.textContent = tr(files.length ? UI.uploading : UI.sending); }
  let saved = false, failed = false;
  if (BRIEF_ENDPOINT) {
    try {
      const up = await Promise.all(files.map(readFile));
      /* text/plain on purpose: an application/json body triggers a CORS preflight, which
         an Apps Script web app cannot answer. */
      const r = await fetch(BRIEF_ENDPOINT, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body:JSON.stringify(Object.assign(payload(), { files:up })) });
      if (!r.ok) throw new Error("http " + r.status);
      const d = await r.json(); if (!d || !d.ok) throw new Error(d && d.error ? d.error : "rejected");
      saved = true;
    } catch (e) { failed = true; ping("send_failed", String(e && e.message).slice(0, 120)); }
  }
  S.done = { saved, failed };
  if (saved) { try { clearTimeout(saveTimer); localStorage.removeItem(DRAFT_KEY); } catch (e) {} files.length = 0; }
  render(true, 1); window.scrollTo({ top:0, behavior:reduce ? "auto" : "smooth" });
}
/* Tells the script someone reached the review, or that Send failed: contact details and a
   count, never answers. If no brief follows, Nahid gets a "NOT SENT" email. */
let lastPing = 0;
function ping(stage, why){
  if (!BRIEF_ENDPOINT) return;
  if (stage === "review") { if (Date.now() - lastPing < 60000) return; lastPing = Date.now(); }
  const a = S.a, fs = screens().flatMap(visible);
  const body = JSON.stringify({ kind:"progress", stage, why:why || "", sid:S.sid, agent:AGENT_NAME || REF_NAME, business:a.business || "", name:a.name || "", email:a.email || "", whatsapp:a.whatsapp || "", lang:S.lang, answered:fs.filter(f => isFilled(f, a)).length, of:fs.length });
  try { if (!(navigator.sendBeacon && navigator.sendBeacon(BRIEF_ENDPOINT, new Blob([body], { type:"text/plain;charset=utf-8" })))) fetch(BRIEF_ENDPOINT, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body, keepalive:true }).catch(() => {}); } catch (e) {}
}
async function copyText(t){
  try { await navigator.clipboard.writeText(t); toast(tr(UI.copied)); return; } catch (e) {}
  const x = document.createElement("textarea"); x.value = t; x.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(x); x.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} x.remove(); toast(tr(ok ? UI.copied : UI.copyFail));
}

/* ---------------- events ---------------- */
const form = $("#form");
form.addEventListener("submit", e => e.preventDefault());
form.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.k) { S.a[t.dataset.k] = t.value; touched(t.dataset.k); }
  else if (t.dataset.links) { S.a[t.dataset.links] = { links:t.value }; persist(); }
});
form.addEventListener("change", e => {
  const t = e.target, d = t.dataset;
  if (d.one) { S.a[d.one] = t.value; touched(d.one); }
  else if (d.many) {
    const f = FIELDS[d.many]; let sel = Array.isArray(S.a[d.many]) ? S.a[d.many].slice() : [];
    if (t.checked) {
      /* "Not sure yet" and "none" stand alone; picking anything else clears them. */
      const solo = (x) => x === "ns" || x === "none";
      sel = solo(t.value) ? [t.value] : sel.filter(x => !solo(x)).concat(t.value);
      if (f.max && sel.length > f.max) { t.checked = false; sel.pop(); }
    } else sel = sel.filter(x => x !== t.value);
    S.a[d.many] = f.o.map(o => o[0]).filter(x => sel.includes(x));
    $$(`[data-many="${d.many}"]`).forEach(x => { x.checked = sel.includes(x.value); x.closest(".chip").dataset.full = f.max && sel.length >= f.max ? 1 : 0; });
    touched(d.many);
  } else if ("svc" in d) {
    let sel = picked(S.a); sel = t.checked ? sel.concat(t.value) : sel.filter(x => x !== t.value);
    S.a.services = SERVICES.map(s => s.v).filter(x => sel.includes(x));
    if (!t.checked) { if (S.a.prio) { delete S.a.prio[t.value]; } if (S.a.first === t.value) delete S.a.first; }
    if (motion()) gsap.fromTo(t.closest(".card"), { scale:.975 }, { scale:1, duration:.35, ease:EASE, overwrite:"auto", clearProps:"transform" });
    touched("services");
  } else if (d.prio) { S.a.prio = Object.assign({}, S.a.prio, { [d.prio]:t.value }); touched("prio"); }
  else if (t.id === "upIn") { addFiles(Array.from(t.files || [])); t.value = ""; }
});
/* Enter moves on from a one-line field; Ctrl/Cmd+Enter from a long answer. */
form.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing || view() !== "q") return;
  const t = e.target, line = t.tagName === "INPUT" && /^(text|email|tel)$/.test(t.type);
  if (line || (t.tagName === "TEXTAREA" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); next(); }
});
document.addEventListener("click", e => {
  const b = e.target.closest("button,[data-close]"); if (!b) return; const d = b.dataset;
  if (b.hasAttribute("data-close")) return closeDrawer();
  if (b.id === "peek") return openDrawer();
  if (d.lang) { if (S.lang !== d.lang) { S.lang = d.lang; persist(); buildSegs(); render(true, 1); } return; }
  if (d.part != null) { if (view() === "welcome") return; const p = parts()[+d.part]; S.fix = view() === "review" ? "edit" : S.fix; S.done = null; return go(p.screens[0].id, -1); }
  if (d.unfile != null) { files.splice(+d.unfile, 1); $("#files").innerHTML = fileChips(); return; }
  if (d.go) { S.done = null; S.fix = "edit"; return go(d.go, -1); }
  if (d.nav === "next") return next();
  if (d.nav === "back") return back();
  if (d.nav === "review") return go("review", 1);
  if (d.nav === "send") return send();
  switch (d.act) {
    case "link": return copyText(shareLink());
    case "copy": return copyText(shareText());
    case "guide": return copyText(guideAll());
    case "shareGuide": return navigator.share({ title:"Proposal guide: " + (S.a.business || ""), text:guideAll() }).catch(() => {});
    case "ask": return copyText(buildGuide(S.a, meta()).follow.msg);
    case "print": return printDoc("brief");
    case "printGuide": return printDoc("guide");
    case "share": return navigator.share({ title:"Project brief: " + (S.a.business || ""), text:shareText() }).catch(() => {});
    case "new": {
      if (S.done && !S.done.saved && !window.confirm(tr(UI.freshAsk))) return;
      S.a = {}; S.done = null; S.fix = null; S.sid = newSid(); files.length = 0; lastP = {}; try { localStorage.removeItem(DRAFT_KEY); } catch (x) {} return go("welcome", -1);
    }
  }
});
window.matchMedia("(min-width: 1041px)").addEventListener("change", m => { if (m.matches && drawer.open) drawer.close(); paint(true); });
/* Only from the review, or while fixing something for it: the draft is saved, but a
   finished form that nobody sent is worth one question. */
window.addEventListener("beforeunload", e => { if (S.done || !(view() === "review" || S.fix)) return; e.preventDefault(); e.returnValue = ""; });

/* ---------------- boot ---------------- */
(function check(){
  const all = Object.keys(FIELDS), n = [...Object.values(CORE), ...Object.values(MODULES).map(x => ({ screens:x })), AGENT].flatMap(p => p.screens).flatMap(s => s.f).length;
  if (all.length !== n) console.error("project discovery: duplicate question key");
  if (FA_MISSING.length) console.error("project discovery: no Persian for", FA_MISSING);
})();
buildSegs();
render(false);
if (view() === "review") ping("review");
if (motion()) {
  gsap.fromTo(".top .wrap > *", { autoAlpha:0, y:-8 }, { autoAlpha:1, y:0, duration:.55, ease:EASE, stagger:.07, clearProps:CLR });
  gsap.fromTo(".side", { autoAlpha:0, y:16 }, { autoAlpha:1, y:0, duration:.7, ease:EASE, delay:.2, clearProps:CLR });
  animateIn();
}
