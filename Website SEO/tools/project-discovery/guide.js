/* Project discovery: turns the answers into a proposal guide for AI Profit Lab.
   Fixed rules over the answers, no AI and no credits: the same answers always give the
   same guide. English only, because it is for us. The client never sees it.

   Nothing here invents a price. PRICES comes from tools/v4/pay.py at build time (the
   published figures); every other service is marked "to price". */

const FIELDS = {};
const modFields = (s) => (MODULES[s] || []).flatMap(x => x.f);
[...Object.values(CORE), ...Object.values(MODULES).map(x => ({ screens:x })), AGENT]
  .forEach(p => p.screens.forEach(sc => sc.f.forEach(f => { FIELDS[f.k] = f; })));

const isShown = (f, a) => !f.show || !!f.show(a);
/* Open = nothing usable yet: empty, or only "Not sure yet". */
function isOpen(f, a){
  const v = a[f.k];
  if (f.t === "many") return !Array.isArray(v) || !v.filter(x => x !== "ns").length;
  if (f.t === "services") return !Array.isArray(v) || !v.length;
  if (f.t === "prio") return !v || !Object.keys(v).length;
  if (f.t === "upload") return false;
  const s = String(v == null ? "" : v).trim();
  return !s || s === "ns";
}
/* Answered at all, "Not sure yet" included: for counting, not for pricing. */
function isFilled(f, a){
  const v = a[f.k];
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === "object") return Object.keys(v).length > 0;
  return !!String(v == null ? "" : v).trim();
}
const svc = (v) => SERVICES.find(s => s.v === v);
const picked = (a) => SERVICES.map(s => s.v).filter(v => inc(a, "services", v));
const prioOf = (a, s) => {
  const p = (a.prio || {})[s];
  if (p) return p;
  if (a.first === s) return "now";
  return Object.keys(a.prio || {}).length ? "next" : "now";
};
const groups = (a) => {
  const g = { now:[], next:[], later:[] };
  picked(a).forEach(s => g[prioOf(a, s)].push(s));
  if (a.first) Object.values(g).forEach(l => l.sort((x, y) => (y === a.first) - (x === a.first)));
  return g;
};
/* Details are asked only for what comes now or next. If everything is "later", ask it all. */
const asked = (a) => { const g = groups(a), l = g.now.concat(g.next); return l.length ? l : g.later; };
/* How much of what we need to price a service is known. */
function clarity(a, s){
  const fs = modFields(s).filter(f => f.price && isShown(f, a));
  const open = fs.filter(f => isOpen(f, a));
  const of = fs.length, n = of - open.length;
  const pct = of ? n / of : 1;
  return { n, of, open, pct, st: pct >= .8 ? "ready" : pct >= .5 ? "nearly" : "open" };
}
const GENERAL = ["deadline", "budget1", "budgetM", "decider"];
const generalOpen = (a) => GENERAL.map(k => FIELDS[k]).filter(f => isOpen(f, a) );

const LANG_EN = { en:"English", ar:"Arabic", fa:"Persian" };
const LI = (L) => L === "ar" ? 1 : L === "fa" ? 2 : 0;
/* ---- plain text of an answer ---- */
function val(f, a, L){
  const v = a[f.k], i = LI(L) + 1, sep = i > 1 ? "، " : ", ";
  const lab = (x) => { const o = (f.o || []).find(y => y[0] === x); return o ? o[i] : x; };
  if (f.t === "services") return (Array.isArray(v) ? v : []).map(x => { const s = svc(x); return s ? s.l[i - 1] : x; }).join(sep);
  if (f.t === "prio") return Object.keys(v || {}).filter(s => inc(a, "services", s)).map(s => svc(s).l[i - 1] + ": " + ({ now:["now","الآن","الان"], next:["next","بعدها","بعدش"], later:["later","لاحقاً","بعداً"] }[v[s]] || ["","",""])[i - 1]).join(i > 1 ? "؛ " : "; ");
  if (f.t === "first") { const s = svc(v); return s ? s.l[i - 1] : ""; }
  if (f.t === "upload") return String((v || {}).links || "").trim();
  if (Array.isArray(v)) return v.map(lab).join(sep);
  if (f.t === "one") return v ? lab(v) : "";
  return String(v == null ? "" : v).trim();
}
const en = (k, a) => val(FIELDS[k], a, "en");
const has = (a, k, v) => inc(a, k, v);

/* ---------------- what makes each service bigger ---------------- */
const BIGGER = {
  web:[ [a => a.webPages === "16+", "16 or more pages"], [a => (a.webLang || []).length > 1, "More than one language"], [a => (a.webLang || []).length > 2, "Three or more languages"],
        [a => ["200-1k","1k+"].includes(a.webCat), "A large catalogue (how does it get loaded and updated?)"], [a => any(a,"webJob",["pay"]), "Online payments (gateway application, testing)"],
        [a => has(a,"webJob","login"), "Customer login"], [a => has(a,"webJob","book"), "Bookings"], [a => has(a,"webFeat","form"), "Forms that write into their system"],
        [a => a.webText === "us" || a.webText === "both", "We write the text"], [a => ["shoot","old"].includes(a.webPhoto), "Photos are missing or weak"], [a => a.webNow === "fix", "Working inside someone else's website: look at it before pricing"] ],
  shop:[ [a => ["200-1k","1k+"].includes(a.shopN), "Many products to load"], [a => a.shopVar === "yes", "Sizes, colours or options"], [a => ["b2b","both"].includes(a.shopWho), "Business prices per customer"],
        [a => any(a,"shopPay",["card","apple"]) && a.shopGate !== "yes", "No card gateway yet: the merchant application takes time"], [a => any(a,"shopDel",["gcc","world"]), "Shipping abroad"],
        [a => ["pos","erp"].includes(a.shopStock), "Stock must stay in step with their system"], [a => ["no","part"].includes(a.shopPhoto), "Product photos or descriptions are missing"], [a => (a.shopLang || []).length > 1, "More than one language"] ],
  erp:[ [a => (a.erpMod || []).filter(x => x !== "ns").length >= 6, "Six or more parts of the business: split into stages"], [a => has(a,"erpMod","make"), "Production"], [a => has(a,"erpMod","hr"), "Payroll"], [a => has(a,"erpMod","einv"), "E-invoicing: check the current Fawtara requirement before promising anything"],
        [a => ["26-50","50+"].includes(a.erpUsers), "More than 25 users"], [a => ["2-3","4+"].includes(a.erpSites), "Several warehouses or branches"], [a => ["2-3","4+"].includes(a.erpCo), "More than one company in one system"],
        [a => ["1k-10k","10k+"].includes(a.erpSku), "Large stock list: needs cleaning before it moves"], [a => has(a,"erpData","hist"), "Moving old years"], [a => any(a,"erpConn",["web","wa","bank","pos","att","deliv"]), "Connections to other systems"],
        [a => a.erpPath === "build", "They want it built for them"], [a => a.erpPath === "swap", "Replacing a live system: plan the switch-over day"], [a => a.erpHost === "own", "Runs on their own server"], [a => ["paper","xls"].includes(a.erpNow), "First system they have used: training matters more than features"] ],
  dash:[ [a => (a.dashSrc || []).length > 2, "Numbers come from several places"], [a => any(a,"dashSrc",["paper","head"]), "Some numbers are on paper or in people's heads: they must be captured first"], [a => a.dashFresh === "live", "Live numbers"], [a => a.dashWho === "all", "A different view per team"] ],
  social:[ [a => (a.socPlat || []).length > 2, "Three or more platforms"], [a => ["20","30"].includes(a.socPosts), "20 or more posts a month"], [a => ["8","12"].includes(a.socReels), "8 or more reels a month"], [a => a.socFilm === "us", "We film on site: count the visits and the travel"],
        [a => has(a,"socScope","dm"), "Answering messages: agree the hours"], [a => has(a,"socScope","inf"), "Influencers: their fees are extra"], [a => (a.socLang || []).length > 1, "More than one language"], [a => a.socOk === "slow", "Slow approval: put a deadline for approvals in the proposal"] ],
  ads:[ [a => (a.adPlat || []).length > 2, "Three or more platforms"], [a => a.adLand === "new", "Needs a landing page"], [a => a.adMake === "us", "We make the ad images and videos"], [a => a.adNow === "ag", "Taking over from an agency: get access to the accounts and their history"] ],
  seo:[ [a => ["gcc","world"].includes(a.seoArea), "Beyond Oman"], [a => (a.seoLang || []).length > 1, "More than one language"], [a => a.seoGbp === "no", "No Google profile yet: verification first"] ],
  ai:[ [a => (a.aiWhere || []).length > 1, "More than one channel"], [a => has(a,"aiWhere","tel"), "Phone calls"], [a => any(a,"aiDo",["ord","book"]), "Takes orders or bookings, not only answers"], [a => any(a,"aiConn",["erp","shop","crm","cal"]), "Connects to another system"],
        [a => ["50-200","200+"].includes(a.aiVol), "High volume: running costs matter"], [a => a.aiNum === "norm" || a.aiNum === "biz", "Their WhatsApp number must move to the official platform: explain what changes for them"], [a => ["part","no"].includes(a.aiKnow), "Prices and answers are not written down: add a session to collect them"] ],
  auto:[ [a => (a.autoWhat || []).length > 2, "Several tasks: start with one"], [a => a.autoVol === "many", "Runs many times a day"], [a => has(a,"autoWhat","copy"), "Moving data between systems: check both allow it"] ],
  brand:[ [a => has(a,"brNeed","name"), "Naming: check the name is free to use"], [a => has(a,"brNeed","prof"), "Company profile"], [a => any(a,"brNeed",["sign","pack","unif"]), "Print-ready files for signs, packaging or uniforms"], [a => a.brPrint === "print", "Printing: get supplier prices"], [a => (a.brLang || []).length > 1, "Logo in more than one language"] ],
  media:[ [a => has(a,"medWhat","film"), "Company film"], [a => has(a,"medWhat","drone"), "Drone: check the permit"], [a => a.medOften === "month", "Every month"] ],
  app:[ [a => (a.appWho || []).length > 1, "More than one kind of user"], [a => a.appPlat === "both", "Both app stores"], [a => any(a,"appDo",["ord"]), "Payments in the app"], [a => has(a,"appDo","track"), "Live tracking"], [a => has(a,"appDo","off"), "Works without internet"], [a => a.appConn && !/nothing|لا شيء|هیچ/i.test(a.appConn), "Connects to their system"] ],
  other:[]
};

/* ---------------- what the proposal should say is, and is not, included ---------------- */
const INCLUDES = [
  ["web", a => a.webText === "us", "in", "Writing the website text"], ["web", a => a.webText === "them", "out", "Writing the website text (they supply it)"], ["web", a => a.webText === "both", "in", "Writing the website text from their notes"],
  ["web", a => a.webPhoto === "shoot", "out", "The photo shoot, unless added as its own line"], ["web", a => a.webDomain === "no", "ask", "Domain name: say who pays for it and in whose name it is"],
  ["shop", () => true, "out", "Card gateway fees"], ["shop", a => ["no","part"].includes(a.shopPhoto), "ask", "Product photos and descriptions: ours or theirs?"], ["shop", a => has(a,"shopDel","cour"), "out", "Courier fees"],
  ["erp", () => true, "ask", "Software licences and hosting: ours, theirs, or a separate line"], ["erp", a => any(a,"erpData",["cust","supp","prod","stock","open","hist"]), "ask", "Cleaning their data before it moves: say who does it"], ["erp", () => true, "ask", "Training: how many sessions, for how many people"],
  ["social", a => a.socFilm === "them", "out", "Filming (they film, we edit)"], ["social", a => a.socFilm === "us", "ask", "Filming: say how many visits a month"], ["social", a => has(a,"socScope","inf"), "out", "Influencer fees"], ["social", () => true, "out", "Money spent on boosting posts"],
  ["ads", () => true, "out", "The money paid to the ad platforms"],
  ["ai", a => has(a,"aiWhere","wa"), "out", "WhatsApp message fees charged by Meta"], ["ai", a => has(a,"aiWhere","tel"), "out", "Phone line and call minutes"],
  ["brand", a => a.brPrint === "des", "out", "Printing"], ["app", a => a.appPlat !== "web", "out", "Apple and Google developer accounts"], ["media", () => true, "out", "Models, props and location fees"]
];

const LEAD = {
  price:"Price each phase on its own, and offer a smaller first step.", speed:"Put the delivery dates on the first page.", quality:"Show a working demo (aiprofitlab.io/en/demos/) before the price.",
  support:"Spell out what happens after launch, month by month.", arabic:"Send it in Arabic too, and show an Arabic screen.", sector:"Open with how one order moves through their business, in their words.",
  own:"List what they own at the end: domain, accounts, files, data.", simple:"Show the one screen they'd use every day, and include training.", clear:"Write what is not included as clearly as what is."
};
const CAP1 = { u300:300, "300-700":700, "700-1500":1500, "1500-3000":3000, "3000-7000":7000 };
const omr = (n) => "OMR " + Number(n).toLocaleString("en-US");
const listEn = (arr) => arr.length < 2 ? arr.join("") : arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1];
const nm = (s) => svc(s).l[0];

/* ---------------- settle before quoting ---------------- */
function settle(a, G, prices){
  const out = [], add = (t) => out.push(t), P = picked(a), on = (s) => P.includes(s);
  const noOwner = isOpen(FIELDS.decider, a) ? "Find out who has to say yes." : !has(a,"decider","me") ? "The person who answered doesn't decide (they ticked: " + en("decider", a) + "). Get the decision-maker into the room or on the call before you send a price." :
    a.decider.length > 1 ? "More than one person decides (they ticked: " + en("decider", a) + "). Send something they can pass on, or present it to them together." : "";
  if (noOwner) add(noOwner);
  if (a.agSpoke === "no" || a.agSpoke === "part") add("The agent did not speak to every decision-maker.");
  if (a.agSaid && !/^\s*(nothing|no|none|لا شيء|لا|هیچ|هیچی|هیچ چیز|هیچ‌چیز|نه|خیر)\s*\.?$/i.test(a.agSaid)) add("Already promised by the agent, so the proposal must match it: “" + a.agSaid.trim() + "”");
  const pub = G.now.filter(s => prices[s] && prices[s].kind === "build");
  const sum = pub.reduce((n, s) => n + prices[s].omr, 0);
  const cap = CAP1[a.budget1];
  if (cap && sum > cap) {
    const lead = pub.includes(a.first) ? a.first : pub[0], one = prices[lead].omr;
    add("Their one-time range tops out at " + omr(cap) + ". The published price of what they want now is at least " + omr(sum) + " (" + listEn(pub.map(nm)) + "). " +
      (one <= cap ? "Offer " + nm(lead) + " (" + omr(one) + ") as the first phase instead of a discount." : "Even " + nm(lead) + " alone is " + omr(one) + ". Check whether a live launch price fits their range; if not, cut the scope rather than the price."));
  }
  const monthly = P.filter(s => ["social","seo","ads"].includes(s) || (s === "media" && a.medOften === "month"));
  if (a.budgetM === "0" && (monthly.length || a.after === "you")) add("They said no monthly cost, but " + listEn(monthly.map(nm).concat(a.after === "you" ? ["looking after it every month"] : [])) + " is monthly work. Explain that before the price.");
  if (a.deadline === "asap" && on("erp") && prioOf(a, "erp") === "now") add("They want it as soon as possible, and an ERP can't go live all at once. Propose its first part only" + (a.erpFirst ? " (they said “" + a.erpFirst.trim() + "” hurts most)." : "."));
  if (a.wait === "date" && !a.deadlineWhy) add("They said they'd miss a date. Ask which date.");
  if (G.now.length > 3) add(G.now.length + " things are marked “now”. Propose " + (a.first ? nm(a.first) : "one of them") + " first and put the rest in dated phases.");
  if (on("erp")) {
    add("ERP has no published price. Decide what we deliver ourselves and what a partner or ready-made system delivers, before any number.");
    if (a.erpPath === "build" && ["paper","xls"].includes(a.erpNow)) add("They want an ERP built, but today they use " + en("erpNow", a).toLowerCase() + ". Show a ready-made system first; building may not be needed.");
    if (a.erpPath === "ns") add("They don't know whether to replace, connect or build. That choice changes the price most, so settle it on a call.");
    if (on("dash")) add("Dashboard and ERP overlap: most systems bring reports. Price the dashboard after the ERP path is clear.");
    if (on("shop")) add("Store and ERP both hold stock. Decide which one is the master.");
  }
  if (on("web") && on("ai")) add("The published Smart Website already includes an AI buyer agent on the site. Don't charge for that part twice; price only the extra channels.");
  if (on("web") && on("shop")) add("Website and online store are usually one build. Price them together.");
  if (on("seo") && a.seoSite === "no" && !on("web")) add("They want to be found on Google but have no website. Add one, or start with the Google profile.");
  if (on("brand") && ["none","old"].includes(a.brNow) && (on("web") || on("social") || on("shop"))) add("The logo isn't ready, and the website or social pages depend on it. Put the brand first in the timeline.");
  if (on("media") && (a.webPhoto === "shoot" || a.socFilm === "us")) add("Photos and video come up in more than one service. Price the shoot once.");
  if (on("app") && (a.appPlat === "ns" || a.appPlat === "web")) add("A web app may be enough. Ask whether being in the app stores matters to them.");
  if (has(a,"trigger","supplier") || a.tried === "co") add("They've been let down before" + (a.triedHow ? ": “" + a.triedHow.trim() + "”." : ".") + " Say early how we work, who they speak to, and what they own.");
  if (a.access === "no" || a.access === "some") add("Logins are missing. List the ones we need as their first task in the proposal.");
  if (a.quotes === "have") add("They already hold a quote. Ask to see its scope so the comparison is like for like.");
  if (a.agMoney) add("On money they said: “" + a.agMoney.trim() + "”");
  if (a.agComp) add("They mentioned: " + a.agComp.trim());
  return out;
}

/* ---------------- how to propose ---------------- */
function route(a, G, cl){
  const P = picked(a), now = G.now.length ? G.now : asked(a), soft = G.next.filter(s => cl[s].st === "open"), firm = G.next.filter(s => cl[s].st !== "open");
  const thin = now.filter(s => cl[s].st === "open");
  const blind = [a.budget1, a.budgetM].every(v => !v || v === "opt");
  const mods = (a.erpMod || []).filter(x => x !== "ns").length;
  const bigErp = now.includes("erp") && (["build","swap","ns"].includes(a.erpPath) || mods >= 6 || ["26-50","50+"].includes(a.erpUsers));
  if (thin.length) return { id:"ask", t:"Ask first, then quote", why:"There isn't enough yet to price " + listEn(thin.map(nm)) + ". Any number now would be a guess.",
    steps:["Send the questions below, or go through them on a short call.", "Don't give a price, not even a range, for " + listEn(thin.map(nm)) + " until they're answered."].concat(thin.length < now.length ? ["The rest can be drafted meanwhile."] : []) };
  if (a.decideWhen === "explore" && blind) return { id:"options", t:"One page with three options", why:"They're only exploring and haven't set a budget, so a full proposal would be wasted work.",
    steps:["Small start: " + (a.first ? nm(a.first) : nm(now[0])) + " only.", "Recommended: everything marked “now” (" + listEn(now.map(nm)) + ").", "Everything they mentioned, in dated phases.", "Write the full proposal once they pick one."] };
  if (bigErp) return { id:"map", t:"Two steps: map first, then price the ERP", why:"The ERP is too big to price from a form, and a wrong price here costs the most.",
    steps:[P.length > 1 ? "Give a firm price now for the rest: " + listEn(P.filter(s => s !== "erp").map(nm)) + "." : "Start with the mapping step only.", "For the ERP, propose a small paid mapping step: sit with them, draw how one order moves, list the screens and the data.", "Price the ERP from that map, in stages they can stop after."] };
  if (P.length === 1) return { id:"short", t:"Short fixed-price proposal", why:"One service, and it's clear enough to price.", steps:["Two or three pages are enough.", "One price, what's included, what's not, and the date."] };
  return { id:"phase", t:"Phased proposal", why:P.length + " services, and what they want now is clear enough to price.",
    steps:[ "Phase 1, firm price: " + listEn(now.map(nm)) + "." ].concat(firm.length ? ["Phase 2, firm or estimated price: " + listEn(firm.map(nm)) + "."] : []).concat(soft.length ? ["Phase 2, no price yet: " + listEn(soft.map(nm)) + ". Say what's needed first (the questions below)."] : []).concat(G.later.length ? ["Later, no price yet: " + listEn(G.later.map(nm)) + "."] : []).concat(["Price each phase alone, so they can stop after any of them."]) };
}

/* ---------------- questions still to ask, ready for WhatsApp ---------------- */
function followUp(a, G, L){
  const order = asked(a);
  const rows = [];
  generalOpen(a).forEach(f => rows.push({ s:null, f }));
  order.forEach(s => clarity(a, s).open.forEach(f => rows.push({ s, f })));
  const i = LI(L), LIM = 8, use = rows.slice(0, LIM);
  const who = (a.name || "").trim();
  let msg = "";
  if (use.length) {
    const HI = [
      "Hello" + (who ? " " + who : "") + ", this is AI Profit Lab. Thank you for your time. Before we send your proposal, a few quick questions:",
      "مرحباً" + (who ? " " + who : "") + "، معك AI Profit Lab. شكراً لوقتك. قبل أن نرسل عرضكم، نحتاج إلى إجابات قصيرة:",
      "سلام" + (who ? " " + who : "") + "، از AI Profit Lab پیام می‌دهم. ممنون از وقتی که گذاشتید. قبل از فرستادن پروپوزال، چند سؤال کوتاه داریم:"];
    const BYE = ["A short reply or a voice note is fine.", "إجابة قصيرة أو رسالة صوتية تكفي.", "جواب کوتاه یا پیام صوتی کافی است."];
    msg = HI[i] + "\n\n" + use.map((r, n) => (n + 1) + ". " + (r.s ? svc(r.s).l[i] + (i === 1 ? "، " : ": ") : "") + r.f.q[i]).join("\n") + "\n\n" + BYE[i];
  }
  return { rows, shown:use.length, msg, lang:L };
}

/* ---------------- the guide ---------------- */
function buildGuide(a, meta){
  const prices = (meta && meta.prices) || {};
  const P = picked(a), G = groups(a), cl = {};
  const ask = asked(a);
  P.forEach(s => { cl[s] = clarity(a, s); if (!ask.includes(s)) cl[s].st = "later"; });
  /* They are written to in the language they asked for, else the one they filled it in. */
  const L = ["en","ar","fa"].includes(a.propLang) ? a.propLang : (meta && meta.lang) || "en";
  const fu = followUp(a, G, L);
  const order = G.now.concat(G.next, G.later);
  const services = order.map(s => ({
    s, name:nm(s), when:prioOf(a, s), cl:cl[s], price:prices[s] || null,
    scope: modFields(s).filter(f => isShown(f, a) && !isOpen(f, a)).map(f => [f.n, val(f, a, "en")]),
    bigger:(BIGGER[s] || []).filter(r => r[0](a)).map(r => r[1])
  }));
  const incl = { in:[], out:[], ask:[] };
  INCLUDES.forEach(r => { if (ask.includes(r[0]) && r[1](a)) incl[r[2]].push(nm(r[0]) + ": " + r[3]); });
  const lead = (a.matter || []).map(m => LEAD[m]).filter(Boolean);
  if (a.worry) lead.push("Answer their worry before the price page: “" + a.worry.trim() + "”");
  const ready = ask.filter(s => cl[s].st === "ready").length;
  const tot = ask.reduce((t, s) => ({ n:t.n + cl[s].n, of:t.of + cl[s].of }), { n:0, of:0 });
  const bundle = prices.bundle && ["web","dash","auto"].every(s => P.includes(s)) ? prices.bundle : null;
  return { services, G, incl, lead, bundle, route:P.length ? route(a, G, cl) : null, settle:P.length ? settle(a, G, prices) : [], follow:fu, ready, total:ask.length, pct:tot.of ? Math.round(tot.n / tot.of * 100) : 0 };
}

const ST_EN = { ready:"Ready to price", nearly:"Nearly: a few answers missing", open:"Not enough to price yet", later:"For later: details not asked" };
const WHEN_EN = { now:"Now", next:"Next", later:"Later" };
const priceText = (p) => p ? "Published: " + omr(p.omr) + (p.kind === "monthly" ? " a month" : " one-time") + " (" + p.name + ")" : "To price (no published figure)";

/* The guide as Markdown: emailed, kept in the sheet, and copied from the agent's screen. */
function guideText(a, g, meta){
  if (!g.route) return "No service picked yet.";
  const o = [], ln = (s) => o.push(s == null ? "" : s), q = (s) => s ? "> " + String(s).trim().replace(/\n+/g, "\n> ") : "> (not answered)";
  ln("# Proposal guide: " + (a.business || "Prospect")); ln();
  ln("**How to propose: " + g.route.t + ".** " + g.route.why); ln();
  g.route.steps.forEach(s => ln("- " + s)); ln();
  ln("| | |"); ln("|---|---|");
  [["Contact", [a.name, en("role", a)].filter(Boolean).join(", ")], ["WhatsApp", a.whatsapp], ["Email", a.email], ["Company", [en("sector", a), a.city, a.staff ? a.staff + " people" : "", a.branches && a.branches !== "none" ? en("branches", a) + " location(s)" : ""].filter(Boolean).join(", ")],
   ["First choice", en("first", a)], ["Deadline", [en("deadline", a), a.deadlineWhy].filter(Boolean).join(": ")], ["Budget, one-time (OMR)", en("budget1", a)], ["Budget, monthly (OMR)", en("budgetM", a)], ["Payment", en("pay", a)],
   ["Who decides", en("decider", a)], ["Decision by", en("decideWhen", a)], ["Other quotes", en("quotes", a)], ["Send it by", [en("propHow", a), en("propLang", a)].filter(Boolean).join(", ")], ["Best time", a.best], ["Agent", meta && meta.agent]]
    .filter(r => r[1]).forEach(r => ln("| " + r[0] + " | " + String(r[1]).replace(/\|/g, "/").replace(/\n+/g, " ") + " |"));
  ln(); ln("Ready to price: " + g.ready + " of " + g.total + " services. " + g.pct + "% of the pricing questions answered."); ln();
  if (g.settle.length) { ln("## Settle before you quote"); g.settle.forEach(s => ln("- " + s)); ln(); }
  if (g.follow.rows.length) {
    ln("## Still to ask (" + g.follow.rows.length + ")");
    g.follow.rows.forEach(r => ln("- " + (r.s ? nm(r.s) + ": " : "") + r.f.q[0])); ln();
    ln("Ready to paste into WhatsApp" + (g.follow.rows.length > g.follow.shown ? " (the first " + g.follow.shown + ")" : "") + ":"); ln(); ln("```"); ln(g.follow.msg); ln("```"); ln();
  }
  ln("## Scope, service by service");
  g.services.forEach(x => {
    ln(); ln("### " + WHEN_EN[x.when] + " · " + x.name); ln(ST_EN[x.cl.st] + (x.cl.st === "later" ? "" : " (" + x.cl.n + " of " + x.cl.of + ")") + ". " + priceText(x.price) + "."); ln();
    x.scope.forEach(r => ln("- " + r[0] + ": " + r[1].replace(/\n+/g, " ")));
    if (x.bigger.length) { ln(); ln("Makes it bigger: " + x.bigger.join("; ") + "." + (x.price ? " Check that the published price covers these." : "")); }
  });
  if (g.bundle) { ln(); ln("All three builds are also sold together: " + g.bundle.name + ", " + omr(g.bundle.omr) + "."); }
  ln(); ln("Check prices against the live price list before sending; a launch price may apply to the website."); ln();
  ln("## Proposal outline"); ln();
  ln("**1. Problem, in their words**"); ln(); ln(q(a.problem)); if (a.waitHow || a.wait) { ln(); ln("Cost of waiting: " + [en("wait", a), a.waitHow].filter(Boolean).join(": ")); } ln();
  ln("**2. Objective, in their words**"); ln(); ln(q(a.success)); ln();
  ln("**3. Solution and phases**"); ln();
  ["now","next","later"].forEach(w => { if (g.G[w].length) ln("- " + WHEN_EN[w] + ": " + listEn(g.G[w].map(nm))); }); ln();
  ln("**4. Pricing**"); ln(); ln("| Phase | Item | One-time OMR | Monthly OMR |"); ln("|---|---|---|---|");
  g.services.forEach(x => ln("| " + WHEN_EN[x.when] + " | " + x.name + " | " + (x.price && x.price.kind === "build" ? x.price.omr + " (published)" : "") + " | " + (x.price && x.price.kind === "monthly" ? x.price.omr + " (published)" : "") + " |")); ln();
  ln("**5. Delivery:** " + ([en("deadline", a), a.deadlineWhy].filter(Boolean).join(": ") || "ask") + ". Daily contact on their side: " + (a.contactDay || "ask") + "."); ln();
  ln("**6. Included**"); ln(); (g.incl.in.length ? g.incl.in : ["(from the scope above)"]).forEach(s => ln("- " + s)); ln();
  ln("**7. Not included**"); ln(); (g.incl.out.length ? g.incl.out : ["(nothing flagged)"]).forEach(s => ln("- " + s)); ln();
  if (g.incl.ask.length) { ln("**Decide and state either way**"); ln(); g.incl.ask.forEach(s => ln("- " + s)); ln(); }
  ln("**8. Next steps:** " + (a.agNext ? a.agNext.trim() : "agree the date of the first call or visit") + ". Valid for 14 days."); ln();
  if (g.lead.length) { ln("## What to lead with"); g.lead.forEach(s => ln("- " + s)); ln(); }
  return o.join("\n");
}

/* Every question as a spreadsheet column, answered or not, so the columns never move. Option
   answers in English whatever the form language; typed answers as typed. */
function answerRows(a){
  const out = [], add = (t, fs, on) => fs.forEach(f => { if (f.t !== "upload") out.push({ q:t + ": " + f.n, v:on && isShown(f, a) ? val(f, a, "en") : "" }); });
  ["business","why","needs"].forEach(k => add(CORE[k].t[0], CORE[k].screens.flatMap(s => s.f), true));
  SERVICES.forEach(s => add(s.l[0], modFields(s.v), inc(a, "services", s.v)));
  ["working","money"].forEach(k => add(CORE[k].t[0], CORE[k].screens.flatMap(s => s.f), true));
  add("Agent notes", AGENT.screens.flatMap(s => s.f), true);
  return out;
}

/* Every answer, part by part. mode "us" adds the agent's notes and English questions. */
function briefText(a, meta, mode){
  const L = mode === "us" ? "en" : (meta && meta.lang) || "en", i = LI(L), o = [];
  const part = (t, fs) => {
    const rows = fs.filter(f => isShown(f, a) && f.t !== "upload" && isFilled(f, a)).map(f => "- **" + (mode === "us" ? f.n + ":" : f.q[i] + (/[?؟]$/.test(f.q[i]) ? "" : ":")) + "** " + val(f, a, L).replace(/\n+/g, " / "));
    if (rows.length) o.push("## " + t, "", ...rows, "");
  };
  o.push("# " + ["Project brief: ", "ملخص المشروع: ", "خلاصه‌ی پروژه: "][i] + (a.business || ""), "");
  if (mode === "us") o.push("Sent " + ((meta && meta.at) || "") + (meta && meta.agent ? ", by agent " + meta.agent : "") + ". Form language: " + LANG_EN[(meta && meta.lang) || "en"] + ".", "");
  ["business","why","needs"].forEach(k => part(CORE[k].t[i], CORE[k].screens.flatMap(s => s.f)));
  picked(a).forEach(s => part(svc(s).l[i], modFields(s)));
  ["working","money"].forEach(k => part(CORE[k].t[i], CORE[k].screens.flatMap(s => s.f)));
  const links = String((a.files || {}).links || "").trim(); if (links) o.push("## " + ["Links", "روابط", "لینک‌ها"][i], "", links, "");
  if (mode === "us") part("Agent notes (not seen by the client)", AGENT.screens.flatMap(s => s.f));
  return o.join("\n");
}
