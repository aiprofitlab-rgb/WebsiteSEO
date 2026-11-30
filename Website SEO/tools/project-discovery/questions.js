/* Project discovery: the question bank. Edit questions HERE, then run
       python3 tools/project-discovery/build_project_discovery.py
   The builder inlines this file into the page, so nothing else names a question.

   A field:
     k     key, unique                t     text | email | tel | area | one | many | upload
     q     [English, Arabic], asked as a full question (it is also what goes into the
           follow-up message when the answer is missing)
     n     short English name, used in the brief and the proposal guide
     o     options [[value, English, Arabic], ...]. "ns" is always "Not sure yet" and,
           like an empty answer, counts as still open
     price 1 = we cannot price the service without it
     req   1 = the form will not move on without it
     h     hint          ph  placeholder
     show  (a) => boolean, the question appears only when it returns true
   A service module is asked only when its service is picked. */

const NS = ["ns", "Not sure yet", "لست متأكداً بعد"];
const YN = [["yes", "Yes", "نعم"], ["no", "No", "لا"], NS];
const LANGO = [["en", "English", "الإنجليزية"], ["ar", "Arabic", "العربية"], ["fa", "Persian", "الفارسية"], ["other", "Another language", "لغة أخرى"]];
const inc = (a, k, v) => Array.isArray(a[k]) && a[k].includes(v);
const any = (a, k, vs) => Array.isArray(a[k]) && vs.some(v => a[k].includes(v));
const MULTI = ["Choose all that apply.", "اختر كل ما ينطبق."];

/* ---------------- the services on offer ---------------- */
const SERVICES = [
  { v:"web",    l:["Website", "موقع إلكتروني"],                  d:["Show the business, bring enquiries", "يعرّف بعملك ويجلب الاستفسارات"] },
  { v:"shop",   l:["Online store", "متجر إلكتروني"],             d:["Sell and take payment online", "بيع ودفع عبر الإنترنت"] },
  { v:"erp",    l:["ERP / business system", "نظام إدارة الأعمال (ERP)"], d:["Accounts, stock, sales, staff", "الحسابات والمخزون والمبيعات والموظفون"] },
  { v:"dash",   l:["Owner dashboard", "لوحة متابعة للمالك"],     d:["Your numbers on one screen", "أرقامك على شاشة واحدة"] },
  { v:"social", l:["Social media", "إدارة التواصل الاجتماعي"],   d:["Content, reels, posting, replies", "محتوى وريلز ونشر وردود"] },
  { v:"ads",    l:["Paid ads", "إعلانات ممولة"],                 d:["Google, Instagram, TikTok, Snapchat", "جوجل وإنستغرام وتيك توك وسناب شات"] },
  { v:"seo",    l:["Google and AI search", "الظهور في جوجل والذكاء الاصطناعي"], d:["Be found, and be named by ChatGPT", "أن يجدك العملاء ويذكرك ChatGPT"] },
  { v:"ai",     l:["AI assistant", "مساعد ذكي"],                 d:["Answers on WhatsApp, website or phone", "يردّ عبر واتساب أو الموقع أو الهاتف"] },
  { v:"auto",   l:["Automatic follow-up", "متابعة تلقائية"],     d:["Quotes, invoices, reports, reminders", "عروض الأسعار والفواتير والتقارير والتذكيرات"] },
  { v:"brand",  l:["Logo and brand", "الشعار والهوية"],          d:["Logo, colours, company profile", "الشعار والألوان والملف التعريفي"] },
  { v:"media",  l:["Photos and video", "تصوير وفيديو"],          d:["Products, place, team, company film", "المنتجات والمكان والفريق وفيلم الشركة"] },
  { v:"app",    l:["Mobile app", "تطبيق جوال"],                  d:["For customers, staff or drivers", "للعملاء أو الموظفين أو السائقين"] },
  { v:"other",  l:["Something else", "شيء آخر"],                 d:["Tell us in your own words", "أخبرنا بكلماتك"] }
];

/* ---------------- the parts everyone answers ---------------- */
const CORE = {
  business: { t:["Your business", "عملك"], screens:[
    { id:"who", h:["Who are we talking to?", "مع من نتحدث؟"],
      p:["We use your answers only to prepare your proposal.", "نستخدم إجاباتك فقط لإعداد عرضك."], f:[
      { k:"business", t:"text", req:1, n:"Business", q:["What is the business called?", "ما اسم الشركة؟"], ac:"organization" },
      { k:"name", t:"text", req:1, n:"Contact", q:["Your name", "اسمك"], ac:"name" },
      { k:"role", t:"one", n:"Role", q:["What do you do there?", "ما دورك في الشركة؟"], o:[
        ["owner","Owner or partner","مالك أو شريك"],["gm","General manager","مدير عام"],["manager","Department manager","مدير قسم"],["staff","Staff or assistant","موظف أو مساعد"],["other","Other","غير ذلك"]] },
      { k:"whatsapp", t:"tel", req:1, n:"WhatsApp", q:["WhatsApp number", "رقم واتساب"], ph:["+968 …", "+968 …"], ac:"tel" },
      { k:"email", t:"email", n:"Email", q:["Email", "البريد الإلكتروني"], ac:"email" } ] },
    { id:"company", h:["A little about the company", "نبذة عن الشركة"], f:[
      { k:"does", t:"area", short:1, req:1, n:"What they do", q:["What do you sell, and who buys it?", "ماذا تبيعون، ومن يشتري منكم؟"],
        ph:["e.g. Building materials, to contractors in Muscat and Sohar", "مثال: مواد بناء للمقاولين في مسقط وصحار"] },
      { k:"sector", t:"one", n:"Sector", q:["Which is closest to your business?", "ما الأقرب إلى نشاطكم؟"], o:[
        ["trade","Trading and distribution","تجارة وتوزيع"],["retail","Shop or retail","متجر أو تجزئة"],["food","Restaurant or café","مطعم أو مقهى"],["health","Clinic or medical","عيادة أو مجال طبي"],
        ["build","Construction or contracting","بناء ومقاولات"],["serv","Services","خدمات"],["make","Factory or workshop","مصنع أو ورشة"],["tour","Hotel, travel or car rental","فندق أو سفر أو تأجير سيارات"],
        ["edu","Education or training","تعليم أو تدريب"],["log","Transport or logistics","نقل أو لوجستيات"],["estate","Real estate","عقارات"],["other","Other","غير ذلك"]] },
      { k:"city", t:"text", n:"Location", q:["Where are you based?", "أين مقركم؟"], ph:["e.g. Al Khuwair, Muscat", "مثال: الخوير، مسقط"] },
      { k:"branches", t:"one", n:"Branches", q:["How many branches or locations?", "كم عدد الفروع أو المواقع؟"], o:[["1","One","واحد"],["2-3","2–3","٢–٣"],["4-10","4–10","٤–١٠"],["10+","More than 10","أكثر من ١٠"],["none","Online only","عبر الإنترنت فقط"]] },
      { k:"staff", t:"one", n:"Staff", q:["How many people work there?", "كم عدد العاملين؟"], o:[["1-5","1–5","١–٥"],["6-15","6–15","٦–١٥"],["16-50","16–50","١٦–٥٠"],["51-150","51–150","٥١–١٥٠"],["150+","More than 150","أكثر من ١٥٠"]] },
      { k:"links", t:"area", short:1, n:"Links", ltr:1, q:["Website, Instagram, Google Maps: paste whatever you have", "الموقع، إنستغرام، خرائط جوجل: ضع ما لديك"] } ] } ] },

  why: { t:["Why now", "لماذا الآن"], screens:[
    { id:"problem", h:["What made you start looking?", "ما الذي دفعكم إلى البحث؟"], f:[
      { k:"trigger", t:"many", n:"Why now", q:["What is behind it?", "ما السبب؟"], h:MULTI, o:[
        ["missed","Enquiries are missed or answered late","استفسارات تضيع أو يُردّ عليها متأخراً"],["sales","Sales are slow","المبيعات بطيئة"],["comp","Competitors look better than us","المنافسون يظهرون أفضل منا"],
        ["manual","Too much manual work","عمل يدوي كثير"],["blind","We can't see our numbers","لا نرى أرقامنا بوضوح"],["grow","We're growing or opening something","نتوسع أو نفتتح جديداً"],
        ["supplier","A previous supplier or system let us down","مورّد أو نظام سابق خذلنا"],["law","New rules (VAT, e-invoicing)","أنظمة جديدة (الضريبة، الفوترة الإلكترونية)"],["new","The business is new","العمل جديد"],["told","A partner or head office asked for it","طلبه شريك أو الإدارة الرئيسية"]] },
      { k:"problem", t:"area", req:1, n:"Problem, in their words", q:["In your own words, what problem do you want solved?", "بكلماتك، ما المشكلة التي تريد حلّها؟"],
        h:["Tell it the way you'd tell a friend. An example from last week is perfect.", "احكِها كما تحكيها لصديق. مثال من الأسبوع الماضي ممتاز."] } ] },
    { id:"success", h:["And if it works?", "وإذا نجح الأمر؟"], f:[
      { k:"success", t:"area", req:1, n:"Success, in their words", q:["Six months after it's done, what has changed that makes you say it was worth it?", "بعد ستة أشهر من الإنجاز، ما الذي تغيّر ويجعلك تقول إنه كان يستحق؟"],
        ph:["e.g. 20 quote requests a month from the website, and I see unpaid invoices every morning", "مثال: ٢٠ طلب عرض سعر شهرياً من الموقع، وأرى الفواتير غير المدفوعة كل صباح"] },
      { k:"wait", t:"one", n:"Cost of waiting", q:["What happens if you leave it as it is?", "ماذا يحدث إذا بقي الوضع كما هو؟"], o:[
        ["ok","Nothing much","لا شيء يُذكر"],["lose","We keep losing some sales","نستمر في خسارة بعض المبيعات"],["cost","It costs us money every month","يكلّفنا مالاً كل شهر"],["stuck","We can't grow","لا نستطيع التوسع"],["date","We miss a date we must meet","يفوتنا موعد ملزم"]] },
      { k:"waitHow", t:"text", n:"Cost, in numbers", q:["If you can put a number on it, what does it cost you?", "إن أمكن تقديرها بالأرقام، كم تكلّفكم؟"], ph:["e.g. about 5 lost orders a week", "مثال: نحو ٥ طلبات ضائعة في الأسبوع"], show:a => ["lose","cost","stuck"].includes(a.wait) },
      { k:"tried", t:"one", n:"Tried before", q:["Have you tried to solve this before?", "هل حاولتم حلّ هذا من قبل؟"], o:[["no","No, first time","لا، أول مرة"],["co","Yes, with a company","نعم، مع شركة"],["in","Yes, ourselves","نعم، بأنفسنا"]] },
      { k:"triedHow", t:"area", short:1, n:"What happened", q:["What went well, and what went wrong?", "ما الذي نجح، وما الذي لم ينجح؟"], show:a => a.tried === "co" || a.tried === "in" } ] } ] },

  needs: { t:["What you need", "ما تحتاجونه"], screens:[
    { id:"pick", h:["What would you like from us?", "ماذا تريدون منا؟"], p:["Pick everything you have in mind. We'll only ask about what you pick.", "اختر كل ما يخطر ببالك. لن نسألك إلا عمّا اخترته."], f:[
      { k:"services", t:"services", req:1, n:"Services", q:["Choose all that apply", "اختر كل ما ينطبق"] } ] },
    { id:"order", h:["What comes first?", "ما الذي يأتي أولاً؟"], p:["Nothing has to be done all at once. We'll ask for details on Now and Next only; Later can wait.", "لا يلزم إنجاز كل شيء دفعة واحدة. سنسأل عن تفاصيل «الآن» و«بعدها» فقط، أما «لاحقاً» فيمكن تأجيله."], f:[
      { k:"prio", t:"prio", n:"Order", q:["When do you want each one?", "متى تريدون كل واحد؟"] },
      { k:"first", t:"first", n:"First choice", q:["If only one could be ready first, which one?", "لو أمكن تجهيز واحد فقط أولاً، أيّها تختار؟"], show:a => (a.services || []).length > 1 } ] } ] },

  working: { t:["Working together", "العمل معاً"], screens:[
    { id:"people", h:["How would we work together?", "كيف سنعمل معاً؟"], f:[
      { k:"contactDay", t:"text", n:"Daily contact", q:["Who will answer our questions during the work?", "من سيجيب عن أسئلتنا أثناء العمل؟"], ph:["Name and role", "الاسم والدور"] },
      { k:"access", t:"one", n:"Logins", q:["Do you have the logins to what you use today (domain, Instagram, accounting…)?", "هل لديكم بيانات الدخول لما تستخدمونه اليوم (النطاق، إنستغرام، المحاسبة…)؟"], o:[["all","Yes, all of them","نعم، كلها"],["some","Some of them","بعضها"],["no","No, someone else has them","لا، هي لدى شخص آخر"],["none","Nothing exists yet","لا يوجد شيء بعد"]] },
      { k:"after", t:"one", n:"After launch", q:["After it's live, who looks after it?", "بعد التشغيل، من سيتولى المتابعة؟"], o:[["us","We will, with training","نحن، بعد التدريب"],["you","You, every month","أنتم، شهرياً"],["fix","You, only when something breaks","أنتم، عند حدوث عطل فقط"],NS] },
      { k:"files", t:"upload", n:"Files", q:["Anything that would help us price it?", "هل لديكم ما يساعدنا على التسعير؟"],
        h:["Company profile, price list, a sample invoice or report, another company's quote.", "ملف الشركة، قائمة الأسعار، نموذج فاتورة أو تقرير، عرض من شركة أخرى."] } ] } ] },

  money: { t:["Timing and decision", "التوقيت والقرار"], screens:[
    { id:"when", h:["Timing and budget", "التوقيت والميزانية"], p:["A range is enough. It lets us propose something that fits instead of guessing.", "يكفي نطاق تقريبي. يساعدنا على اقتراح ما يناسبكم بدل التخمين."], f:[
      { k:"deadline", t:"one", price:1, n:"Deadline", q:["When should the first part be ready?", "متى يجب أن يكون الجزء الأول جاهزاً؟"], o:[["asap","As soon as possible","في أقرب وقت"],["1m","Within a month","خلال شهر"],["3m","In 1–3 months","خلال ١–٣ أشهر"],["6m","In 3–6 months","خلال ٣–٦ أشهر"],["none","No fixed date","لا موعد محدد"]] },
      { k:"deadlineWhy", t:"text", n:"Reason for the date", q:["Is there a date behind it?", "هل هناك موعد وراء ذلك؟"], ph:["e.g. opening on 1 March, an exhibition, a season", "مثال: افتتاح في ١ مارس، معرض، موسم"], show:a => a.deadline && a.deadline !== "none" },
      { k:"budget1", t:"one", price:1, n:"Budget, one-time", q:["What range have you set aside for building it (one-time, OMR)?", "ما النطاق المخصص للتنفيذ (تكلفة لمرة واحدة، ر.ع)؟"], o:[["u300","Under 300","أقل من ٣٠٠"],["300-700","300–700","٣٠٠–٧٠٠"],["700-1500","700–1,500","٧٠٠–١٬٥٠٠"],["1500-3000","1,500–3,000","١٬٥٠٠–٣٬٠٠٠"],["3000-7000","3,000–7,000","٣٬٠٠٠–٧٬٠٠٠"],["7000+","Over 7,000","أكثر من ٧٬٠٠٠"],["opt","Show me options","أروني خيارات"]] },
      { k:"budgetM", t:"one", price:1, n:"Budget, monthly", q:["What range a month for ongoing work (OMR)?", "ما النطاق الشهري للعمل المستمر (ر.ع)؟"], o:[["0","Nothing monthly","لا شيء شهري"],["u50","Under 50","أقل من ٥٠"],["50-150","50–150","٥٠–١٥٠"],["150-300","150–300","١٥٠–٣٠٠"],["300-700","300–700","٣٠٠–٧٠٠"],["700+","Over 700","أكثر من ٧٠٠"],["opt","Show me options","أروني خيارات"]] },
      { k:"pay", t:"one", n:"Payment", q:["How would you rather pay?", "كيف تفضّلون الدفع؟"], o:[["one","One payment","دفعة واحدة"],["stage","In stages","على مراحل"],["month","Monthly","شهرياً"],NS] } ] },
    { id:"decide", h:["How will you decide?", "كيف ستتخذون القرار؟"], f:[
      { k:"decider", t:"many", price:1, n:"Who decides", q:["Who has to say yes?", "من يجب أن يوافق؟"], h:MULTI, o:[["me","Me","أنا"],["partner","A partner","شريك"],["family","Family","العائلة"],["board","Board or head office","مجلس الإدارة أو المقر الرئيسي"],["fin","Finance","المالية"],["it","IT","تقنية المعلومات"]] },
      { k:"decideWhen", t:"one", n:"Decision by", q:["When do you expect to choose?", "متى تتوقعون الاختيار؟"], o:[["week","This week","هذا الأسبوع"],["month","This month","هذا الشهر"],["quarter","In 1–3 months","خلال ١–٣ أشهر"],["explore","Just exploring","مجرد استطلاع"]] },
      { k:"quotes", t:"one", n:"Other quotes", q:["Are you talking to other companies?", "هل تتحدثون مع شركات أخرى؟"], o:[["no","No","لا"],["talk","Yes, talking","نعم، نتحدث"],["have","Yes, we have a quote","نعم، لدينا عرض"]] },
      { k:"matter", t:"many", max:3, n:"What matters most", q:["What matters most when you choose?", "ما الأهم عند الاختيار؟"], h:["Choose up to three.", "اختر حتى ثلاثة."], o:[["price","Price","السعر"],["speed","Speed","السرعة"],["quality","Quality of the work","جودة العمل"],["support","Support afterwards","الدعم بعد التنفيذ"],["arabic","Proper Arabic","عربية سليمة"],["sector","Knowing our sector","معرفة مجالنا"],["own","Owning everything ourselves","امتلاك كل شيء بأنفسنا"],["simple","Easy to use","سهولة الاستخدام"],["clear","A clear contract","عقد واضح"]] },
      { k:"worry", t:"area", short:1, n:"What could stop them", q:["What could stop you from going ahead?", "ما الذي قد يمنعكم من المضي قدماً؟"] } ] },
    { id:"proposal", h:["How should we send the proposal?", "كيف نرسل العرض؟"], f:[
      { k:"propHow", t:"one", n:"Proposal by", q:["How would you like to receive it?", "كيف تودّون استلامه؟"], o:[["wa","PDF on WhatsApp","PDF عبر واتساب"],["mail","PDF by email","PDF عبر البريد"],["meet","A meeting at our office","اجتماع في مكتبنا"],["call","A video call","مكالمة فيديو"]] },
      { k:"propLang", t:"one", n:"Proposal language", q:["In which language?", "بأي لغة؟"], o:[["en","English","الإنجليزية"],["ar","Arabic","العربية"],["fa","Persian","الفارسية"],["both","English and Arabic","الإنجليزية والعربية"]] },
      { k:"best", t:"text", n:"Best time", q:["What is the best day and time to reach you?", "ما أفضل يوم ووقت للتواصل معك؟"] },
      { k:"anything", t:"area", short:1, n:"Anything else", q:["Anything we haven't asked?", "هل هناك ما لم نسأل عنه؟"] } ] } ] }
};

/* ---------------- one module per service ---------------- */
const MODULES = {
  web: [
    { id:"web1", h:["The website", "الموقع الإلكتروني"], f:[
      { k:"webNow", t:"one", price:1, n:"Starting point", q:["What do you have now?", "ماذا لديكم الآن؟"], o:[["none","No website","لا موقع"],["new","A website we want replaced","موقع نريد استبداله"],["fix","A website we want improved","موقع نريد تحسينه"]] },
      { k:"webJob", t:"many", price:1, n:"Its job", q:["What must the website do for you?", "ما المطلوب من الموقع؟"], h:MULTI, o:[["show","Show who we are","التعريف بنا"],["lead","Bring enquiries","جلب الاستفسارات"],["quote","Take quote requests","استقبال طلبات عروض الأسعار"],["cat","Show a catalogue","عرض كتالوج"],["book","Take bookings","استقبال الحجوزات"],["pay","Take payments","استقبال المدفوعات"],["login","Give customers a login","دخول خاص للعملاء"],["hire","Find staff","استقطاب موظفين"]] },
      { k:"webPages", t:"one", price:1, n:"Pages", q:["Roughly how many pages?", "كم صفحة تقريباً؟"], h:["Home, About, Contact and each main service count as one each.", "الرئيسية ومن نحن واتصل بنا وكل خدمة رئيسية تُحسب صفحة."], o:[["1","One page","صفحة واحدة"],["2-5","2–5","٢–٥"],["6-15","6–15","٦–١٥"],["16+","16 or more","١٦ أو أكثر"],NS] },
      { k:"webLang", t:"many", price:1, n:"Languages", q:["In which languages should the website be?", "بأي لغات يكون الموقع؟"], h:MULTI, o:LANGO },
      { k:"webCat", t:"one", price:1, n:"Products to show", q:["How many products or services should the website show?", "كم عدد المنتجات أو الخدمات المعروضة في الموقع؟"], o:[["u30","Under 30","أقل من ٣٠"],["30-200","30–200","٣٠–٢٠٠"],["200-1k","200–1,000","٢٠٠–١٬٠٠٠"],["1k+","Over 1,000","أكثر من ١٬٠٠٠"],NS], show:a => any(a, "webJob", ["cat","quote","pay"]) } ] },
    { id:"web2", h:["What goes on it", "محتوى الموقع"], f:[
      { k:"webText", t:"one", price:1, n:"Text", q:["Who writes the text for the website?", "من يكتب نصوص الموقع؟"], o:[["them","We have it ready","النصوص جاهزة لدينا"],["us","You write it","أنتم تكتبونها"],["both","We send notes, you write","نرسل ملاحظات وأنتم تكتبون"],NS] },
      { k:"webPhoto", t:"one", price:1, n:"Photos", q:["Do you have photos for the website?", "هل لديكم صور للموقع؟"], o:[["good","Yes, good ones","نعم، جيدة"],["old","Some, but weak","بعضها، لكنها ضعيفة"],["shoot","No, we need a shoot","لا، نحتاج تصويراً"],NS] },
      { k:"webFeat", t:"many", price:1, n:"Extras", q:["Which extras do you need on the website?", "ما الإضافات المطلوبة في الموقع؟"], h:MULTI, o:[["chat","AI assistant that answers visitors","مساعد ذكي يردّ على الزوار"],["wa","WhatsApp button","زر واتساب"],["blog","News or articles","أخبار أو مقالات"],["map","Branches on a map","الفروع على الخريطة"],["form","Forms that reach your system","نماذج تصل إلى نظامكم"],["down","Files to download","ملفات للتحميل"],["none","None of these","لا شيء منها"]] },
      { k:"webDomain", t:"one", price:1, n:"Domain", q:["Do you own a domain (web address)?", "هل تملكون نطاقاً (عنوان ويب)؟"], o:YN },
      { k:"webLike", t:"area", short:1, n:"Sites they like", q:["Websites you like, and what you like about them", "مواقع تعجبكم، وما الذي يعجبكم فيها"] } ] } ],

  shop: [
    { id:"shop1", h:["The online store", "المتجر الإلكتروني"], f:[
      { k:"shopN", t:"one", price:1, n:"Products", q:["How many products will the store sell?", "كم منتجاً سيبيع المتجر؟"], o:[["u30","Under 30","أقل من ٣٠"],["30-200","30–200","٣٠–٢٠٠"],["200-1k","200–1,000","٢٠٠–١٬٠٠٠"],["1k+","Over 1,000","أكثر من ١٬٠٠٠"],NS] },
      { k:"shopVar", t:"one", price:1, n:"Sizes, colours", q:["Do products come in sizes, colours or other choices?", "هل للمنتجات مقاسات أو ألوان أو خيارات أخرى؟"], o:YN },
      { k:"shopWho", t:"one", price:1, n:"Buyers", q:["Who buys from it?", "من يشتري منه؟"], o:[["b2c","The public","الأفراد"],["b2b","Businesses, at their own prices","شركات بأسعار خاصة"],["both","Both","كلاهما"]] },
      { k:"shopPay", t:"many", price:1, n:"Payments", q:["How will customers pay in the store?", "كيف سيدفع العملاء في المتجر؟"], h:MULTI, o:[["card","Card online","بطاقة عبر الإنترنت"],["apple","Apple Pay","Apple Pay"],["cod","Cash on delivery","الدفع عند الاستلام"],["bank","Bank transfer","تحويل بنكي"],NS] },
      { k:"shopGate", t:"one", n:"Card gateway", q:["Do you already have an online card gateway?", "هل لديكم بوابة دفع إلكتروني؟"], o:YN, show:a => any(a, "shopPay", ["card","apple"]) } ] },
    { id:"shop2", h:["Stock and delivery", "المخزون والتوصيل"], f:[
      { k:"shopDel", t:"many", price:1, n:"Delivery", q:["How do orders reach the customer?", "كيف تصل الطلبات إلى العميل؟"], h:MULTI, o:[["own","Our own drivers","سائقونا"],["cour","A courier company","شركة توصيل"],["pick","Pick-up","استلام من الموقع"],["gcc","Shipping to the GCC","شحن إلى الخليج"],["world","Shipping worldwide","شحن عالمي"]] },
      { k:"shopStock", t:"one", price:1, n:"Stock source", q:["Where is your stock list today?", "أين قائمة مخزونكم اليوم؟"], o:[["none","Nowhere yet","لا توجد"],["xls","Excel","إكسل"],["pos","A till / POS","نقطة بيع"],["erp","An accounting system or ERP","نظام محاسبة أو ERP"]] },
      { k:"shopLang", t:"many", price:1, n:"Languages", q:["In which languages should the store be?", "بأي لغات يكون المتجر؟"], h:MULTI, o:LANGO },
      { k:"shopPhoto", t:"one", price:1, n:"Product photos", q:["Are product photos and descriptions ready?", "هل صور المنتجات وأوصافها جاهزة؟"], o:[["yes","Yes","نعم"],["part","Partly","جزئياً"],["no","No","لا"]] } ] } ],

  erp: [
    { id:"erp1", h:["What should the system run?", "ما الذي يديره النظام؟"], p:["“ERP” means something different in every company. Pick only what you'd really use.", "كلمة ERP تعني شيئاً مختلفاً في كل شركة. اختر ما ستستخدمونه فعلاً."], f:[
      { k:"erpMod", t:"many", price:1, n:"Parts of the business", q:["Which parts of the business should the system run?", "أي أجزاء العمل يديرها النظام؟"], h:MULTI, o:[["acc","Accounting and VAT","المحاسبة والضريبة"],["inv","Quotes and invoices","عروض الأسعار والفواتير"],["einv","E-invoicing (Fawtara)","الفوترة الإلكترونية (فوترة)"],["crm","Sales and customers","المبيعات والعملاء"],["buy","Purchasing and suppliers","المشتريات والموردون"],["stock","Stock and warehouses","المخزون والمستودعات"],["pos","Till / point of sale","نقطة البيع"],["make","Production","الإنتاج"],["job","Projects and jobs","المشاريع والأعمال"],["hr","Staff and payroll","الموظفون والرواتب"],["fleet","Vehicles and delivery","المركبات والتوصيل"],["maint","Assets and maintenance","الأصول والصيانة"],["appr","Approvals and documents","الموافقات والمستندات"],["rep","Reports","التقارير"],NS] },
      { k:"erpFirst", t:"text", n:"First module", q:["Which of these hurts the most today?", "أيّها يسبب أكبر مشكلة اليوم؟"] },
      { k:"erpFlow", t:"area", n:"One order, start to end", q:["Walk us through one real order, from the customer asking to the money in the bank. Where does it get stuck?", "صف لنا طلباً حقيقياً من سؤال العميل حتى وصول المال إلى البنك. أين يتعطّل؟"] } ] },
    { id:"erp2", h:["What you use today", "ما تستخدمونه اليوم"], f:[
      { k:"erpNow", t:"one", price:1, n:"Today", q:["What runs these parts today?", "بماذا تديرون هذه الأجزاء اليوم؟"], o:[["paper","Paper and WhatsApp","ورق وواتساب"],["xls","Excel","إكسل"],["acc","Accounting software","برنامج محاسبة"],["erp","An ERP already","نظام ERP قائم"],["own","A system built for us","نظام صُمّم لنا"]] },
      { k:"erpName", t:"text", n:"Current software", q:["Which software is it?", "ما اسم البرنامج؟"], ph:["e.g. Tally, Zoho, QuickBooks, Odoo", "مثال: Tally أو Zoho أو QuickBooks أو Odoo"], show:a => ["acc","erp","own"].includes(a.erpNow) },
      { k:"erpPath", t:"one", price:1, n:"What they want", q:["What would you like to do?", "ماذا تودّون أن تفعلوا؟"], o:[["ready","Use a ready-made system, set up for us","نظام جاهز يُهيّأ لنا"],["keep","Keep ours and connect things to it","إبقاء نظامنا وربط أشياء به"],["swap","Replace ours","استبدال نظامنا"],["build","Have one built for us","بناء نظام خاص بنا"],NS] },
      { k:"erpData", t:"many", price:1, n:"Data to move", q:["What must be moved into the new system?", "ما البيانات التي يجب نقلها؟"], h:MULTI, o:[["cust","Customers","العملاء"],["supp","Suppliers","الموردون"],["prod","Products","المنتجات"],["stock","Stock counts","أرصدة المخزون"],["open","Unpaid invoices","الفواتير غير المدفوعة"],["hist","Old years","السنوات السابقة"],["none","Nothing, start clean","لا شيء، نبدأ من جديد"],NS] },
      { k:"erpConn", t:"many", price:1, n:"Connections", q:["What must it connect to?", "بماذا يجب أن يرتبط؟"], h:MULTI, o:[["web","Website or store","الموقع أو المتجر"],["wa","WhatsApp","واتساب"],["bank","Bank","البنك"],["pos","POS / card machine","نقطة البيع / جهاز البطاقات"],["att","Attendance machine","جهاز الحضور"],["deliv","Delivery apps","تطبيقات التوصيل"],["none","Nothing","لا شيء"],NS] } ] },
    { id:"erp3", h:["How big is it?", "ما حجمه؟"], f:[
      { k:"erpUsers", t:"one", price:1, n:"Users", q:["How many people will log in?", "كم شخصاً سيستخدم النظام؟"], o:[["1-3","1–3","١–٣"],["4-10","4–10","٤–١٠"],["11-25","11–25","١١–٢٥"],["26-50","26–50","٢٦–٥٠"],["50+","More than 50","أكثر من ٥٠"],NS] },
      { k:"erpSites", t:"one", price:1, n:"Warehouses and branches", q:["How many warehouses or branches will use it?", "كم مستودعاً أو فرعاً سيستخدمه؟"], o:[["1","One","واحد"],["2-3","2–3","٢–٣"],["4+","4 or more","٤ أو أكثر"],NS] },
      { k:"erpCo", t:"one", price:1, n:"Companies", q:["How many companies (commercial registrations) in it?", "كم شركة (سجلاً تجارياً) فيه؟"], o:[["1","One","واحدة"],["2-3","2–3","٢–٣"],["4+","4 or more","٤ أو أكثر"]] },
      { k:"erpInv", t:"one", price:1, n:"Invoices a month", q:["How many invoices a month?", "كم فاتورة في الشهر؟"], o:[["u50","Under 50","أقل من ٥٠"],["50-300","50–300","٥٠–٣٠٠"],["300-1k","300–1,000","٣٠٠–١٬٠٠٠"],["1k+","Over 1,000","أكثر من ١٬٠٠٠"],NS] },
      { k:"erpSku", t:"one", price:1, n:"Stock items", q:["How many different items do you stock?", "كم صنفاً في مخزونكم؟"], o:[["u100","Under 100","أقل من ١٠٠"],["100-1k","100–1,000","١٠٠–١٬٠٠٠"],["1k-10k","1,000–10,000","١٬٠٠٠–١٠٬٠٠٠"],["10k+","Over 10,000","أكثر من ١٠٬٠٠٠"],NS], show:a => any(a, "erpMod", ["stock","pos","make","buy"]) },
      { k:"erpVat", t:"one", n:"VAT registered", q:["Is the company VAT-registered?", "هل الشركة مسجلة في ضريبة القيمة المضافة؟"], o:YN, show:a => any(a, "erpMod", ["acc","inv","einv","pos"]) },
      { k:"erpHost", t:"one", n:"Where it runs", q:["Where should it run?", "أين يعمل النظام؟"], o:[["cloud","Online, from anywhere","عبر الإنترنت من أي مكان"],["own","On our own server","على خادمنا"],NS] },
      { k:"erpLang", t:"many", price:1, n:"Languages", q:["In which languages should the system be?", "بأي لغات يكون النظام؟"], h:MULTI, o:LANGO },
      { k:"erpLead", t:"text", n:"Person in charge", q:["Who in your company will be in charge of it?", "من المسؤول عنه داخل شركتكم؟"] } ] } ],

  dash: [
    { id:"dash1", h:["The owner dashboard", "لوحة متابعة المالك"], f:[
      { k:"dashSee", t:"many", price:1, n:"What to see", q:["What do you want to see on the dashboard every morning?", "ماذا تريد أن ترى في اللوحة كل صباح؟"], h:MULTI, o:[["sales","Sales","المبيعات"],["cash","Cash position","السيولة"],["margin","Profit margin","هامش الربح"],["unpaid","Unpaid invoices","الفواتير غير المدفوعة"],["stock","Stock","المخزون"],["leads","Enquiries and quotes","الاستفسارات والعروض"],["team","Team performance","أداء الفريق"],["branch","Branches compared","مقارنة الفروع"],["mkt","Ads and social","الإعلانات والتواصل"]] },
      { k:"dashSrc", t:"many", price:1, n:"Where the numbers are", q:["Where are these numbers today?", "أين هذه الأرقام اليوم؟"], h:MULTI, o:[["xls","Excel / Google Sheets","إكسل / جوجل شيتس"],["acc","Accounting software","برنامج محاسبة"],["erp","ERP","نظام ERP"],["pos","Till / POS","نقطة البيع"],["bank","Bank statements","كشوف البنك"],["paper","Paper","ورق"],["head","In people's heads","في أذهان الناس"]] },
      { k:"dashSoft", t:"text", n:"Software names", q:["Names of the software, if any", "أسماء البرامج إن وُجدت"] },
      { k:"dashFresh", t:"one", price:1, n:"How fresh", q:["How up to date must the numbers be?", "ما مدى حداثة الأرقام المطلوبة؟"], o:[["live","Live","لحظية"],["day","Every day","يومياً"],["week","Every week","أسبوعياً"],["month","Every month","شهرياً"]] },
      { k:"dashWho", t:"one", price:1, n:"Who sees it", q:["Who will see the dashboard?", "من سيرى اللوحة؟"], o:[["me","Only me","أنا فقط"],["mgr","Me and managers","أنا والمدراء"],["all","Teams, each with its own view","الفرق، لكل فريق عرضه"]] } ] } ],

  social: [
    { id:"soc1", h:["Social media", "التواصل الاجتماعي"], f:[
      { k:"socPlat", t:"many", price:1, n:"Platforms", q:["Which social platforms?", "أي منصات؟"], h:MULTI, o:[["ig","Instagram","إنستغرام"],["tt","TikTok","تيك توك"],["sc","Snapchat","سناب شات"],["fb","Facebook","فيسبوك"],["li","LinkedIn","لينكد إن"],["yt","YouTube","يوتيوب"],["x","X","إكس"],NS] },
      { k:"socAcc", t:"text", n:"Accounts", ltr:1, q:["Your account names today", "أسماء حساباتكم الحالية"] },
      { k:"socScope", t:"many", price:1, n:"Our part", q:["What should we do for your social media?", "ما الذي نقوم به لحساباتكم؟"], h:MULTI, o:[["plan","Monthly plan","خطة شهرية"],["post","Design posts","تصميم المنشورات"],["reel","Make reels","إنتاج الريلز"],["cap","Write captions","كتابة النصوص"],["pub","Publish for you","النشر نيابة عنكم"],["dm","Answer comments and messages","الرد على التعليقات والرسائل"],["rep","Monthly report","تقرير شهري"],["inf","Work with influencers","التعاون مع المؤثرين"]] },
      { k:"socPosts", t:"one", price:1, n:"Posts a month", q:["How many posts a month?", "كم منشوراً في الشهر؟"], o:[["8","About 8","نحو ٨"],["12","About 12","نحو ١٢"],["20","About 20","نحو ٢٠"],["30","Daily","يومياً"],NS] },
      { k:"socReels", t:"one", price:1, n:"Reels a month", q:["How many reels a month?", "كم ريلز في الشهر؟"], o:[["0","None","لا شيء"],["4","Up to 4","حتى ٤"],["8","About 8","نحو ٨"],["12","12 or more","١٢ أو أكثر"],NS] } ] },
    { id:"soc2", h:["Making the content", "إنتاج المحتوى"], f:[
      { k:"socFilm", t:"one", price:1, n:"Filming", q:["Who films for social media?", "من يصوّر للتواصل الاجتماعي؟"], o:[["us","You come and film","أنتم تأتون للتصوير"],["them","We film, you edit","نحن نصوّر وأنتم تحرّرون"],["none","No filming: design and AI","بلا تصوير: تصميم وذكاء اصطناعي"],NS] },
      { k:"socFace", t:"one", n:"On camera", q:["Will someone from your side appear on camera?", "هل سيظهر أحد منكم أمام الكاميرا؟"], o:[["yes","Yes","نعم"],["maybe","Maybe","ربما"],["no","No","لا"]], show:a => a.socReels !== "0" },
      { k:"socLang", t:"many", price:1, n:"Languages", q:["In which languages should the posts be?", "بأي لغات تكون المنشورات؟"], h:MULTI, o:LANGO },
      { k:"socGoal", t:"one", n:"Goal", q:["What should social media bring you?", "ماذا تريدون من التواصل الاجتماعي؟"], o:[["lead","Enquiries","استفسارات"],["sale","Sales","مبيعات"],["know","To be known","الشهرة"],["trust","Trust before they call","الثقة قبل الاتصال"],["hire","Staff","موظفين"]] },
      { k:"socOk", t:"one", n:"Approval", q:["Who approves posts, and how fast?", "من يعتمد المنشورات، وبأي سرعة؟"], o:[["no","No approval needed","لا حاجة لاعتماد"],["day","One person, within a day","شخص واحد خلال يوم"],["slow","Several people, takes days","عدة أشخاص، يستغرق أياماً"]] },
      { k:"socLike", t:"area", short:1, n:"Accounts they like", q:["Accounts you like, and why", "حسابات تعجبكم ولماذا"] } ] } ],

  ads: [
    { id:"ads1", h:["Paid ads", "الإعلانات الممولة"], f:[
      { k:"adPlat", t:"many", price:1, n:"Where", q:["Where should the ads run?", "أين تُعرض الإعلانات؟"], h:MULTI, o:[["goo","Google","جوجل"],["meta","Instagram and Facebook","إنستغرام وفيسبوك"],["tt","TikTok","تيك توك"],["sc","Snapchat","سناب شات"],["li","LinkedIn","لينكد إن"],NS] },
      { k:"adGoal", t:"one", price:1, n:"Goal", q:["What should one ad click turn into?", "إلى ماذا يتحول كل نقر؟"], o:[["wa","A WhatsApp message","رسالة واتساب"],["call","A phone call","مكالمة"],["form","A filled-in form","نموذج معبّأ"],["buy","An online sale","عملية شراء"],["visit","A visit to us","زيارة لنا"]] },
      { k:"adSpend", t:"one", price:1, n:"Ad spend a month", q:["How much a month for the platforms themselves (OMR)?", "كم المبلغ الشهري للمنصات نفسها (ر.ع)؟"], h:["This goes to Google or Instagram, not to us.", "هذا المبلغ يُدفع لجوجل أو إنستغرام، وليس لنا."], o:[["u100","Under 100","أقل من ١٠٠"],["100-300","100–300","١٠٠–٣٠٠"],["300-1k","300–1,000","٣٠٠–١٬٠٠٠"],["1k+","Over 1,000","أكثر من ١٬٠٠٠"],NS] },
      { k:"adArea", t:"text", price:1, n:"Area", q:["Which cities or countries should see the ads?", "أي مدن أو دول تشاهد الإعلانات؟"] },
      { k:"adNow", t:"one", n:"Today", q:["Are you running ads now?", "هل لديكم إعلانات حالياً؟"], o:[["no","No","لا"],["self","Yes, ourselves","نعم، بأنفسنا"],["ag","Yes, through an agency","نعم، عبر وكالة"]] },
      { k:"adLand", t:"one", price:1, n:"Where clicks land", q:["Where will people land when they click?", "إلى أين يصل من ينقر؟"], o:[["web","Our website","موقعنا"],["new","A new page you build","صفحة جديدة تبنونها"],["wa","Straight to WhatsApp","واتساب مباشرة"],["ig","Our Instagram","حساب إنستغرام"],NS] },
      { k:"adMake", t:"one", price:1, n:"Ad material", q:["Who makes the ad images and videos?", "من ينتج صور وفيديوهات الإعلانات؟"], o:[["them","We have them","لدينا"],["us","You make them","أنتم تنتجونها"],NS] } ] } ],

  seo: [
    { id:"seo1", h:["Google and AI search", "الظهور في جوجل والذكاء الاصطناعي"], f:[
      { k:"seoWords", t:"area", short:1, price:1, n:"Searches to win", q:["What would a customer type into Google or ask ChatGPT to find a company like yours?", "ماذا يكتب العميل في جوجل أو يسأل ChatGPT ليجد شركة مثلكم؟"], h:["Three or four examples.", "ثلاثة أو أربعة أمثلة."] },
      { k:"seoArea", t:"one", price:1, n:"Area", q:["Where should you be found?", "أين يجب أن تظهروا؟"], o:[["city","Our city","مدينتنا"],["om","All of Oman","كل عُمان"],["gcc","The GCC","الخليج"],["world","Wider","أوسع"]] },
      { k:"seoLang", t:"many", price:1, n:"Languages", q:["In which languages do your customers search?", "بأي لغات يبحث عملاؤكم؟"], h:MULTI, o:LANGO },
      { k:"seoSite", t:"one", price:1, n:"Website", q:["Do you have a website we can work on?", "هل لديكم موقع يمكننا العمل عليه؟"], o:[["yes","Yes, live","نعم، يعمل"],["new","It's part of this project","جزء من هذا المشروع"],["no","No","لا"]] },
      { k:"seoGbp", t:"one", price:1, n:"Google profile", q:["Do you have a Google Business profile (Google Maps)?", "هل لديكم ملف تجاري على جوجل (خرائط جوجل)؟"], o:YN } ] } ],

  ai: [
    { id:"ai1", h:["The AI assistant", "المساعد الذكي"], f:[
      { k:"aiWhere", t:"many", price:1, n:"Channels", q:["Where should the assistant answer?", "أين يردّ المساعد؟"], h:MULTI, o:[["wa","WhatsApp","واتساب"],["web","Website chat","دردشة الموقع"],["ig","Instagram messages","رسائل إنستغرام"],["tel","Phone calls","المكالمات الهاتفية"],NS] },
      { k:"aiDo", t:"many", price:1, n:"Tasks", q:["What should the assistant do?", "ماذا يفعل المساعد؟"], h:MULTI, o:[["faq","Answer questions","الإجابة عن الأسئلة"],["cat","Send prices or a catalogue","إرسال الأسعار أو الكتالوج"],["ord","Take orders","استقبال الطلبات"],["book","Book appointments","حجز المواعيد"],["lead","Collect details, pass to sales","جمع البيانات وتحويلها للمبيعات"],["pay","Remind about payments","التذكير بالمدفوعات"],["rev","Ask for reviews","طلب التقييمات"],["in","Help our own staff","مساعدة موظفينا"]] },
      { k:"aiVol", t:"one", price:1, n:"Messages a day", q:["How many messages or calls a day?", "كم رسالة أو مكالمة في اليوم؟"], o:[["u20","Under 20","أقل من ٢٠"],["20-50","20–50","٢٠–٥٠"],["50-200","50–200","٥٠–٢٠٠"],["200+","Over 200","أكثر من ٢٠٠"],NS] },
      { k:"aiLang", t:"many", price:1, n:"Languages", q:["Which languages must the assistant speak?", "بأي لغات يتحدث المساعد؟"], h:MULTI, o:LANGO } ] },
    { id:"ai2", h:["Connecting it", "ربط المساعد"], f:[
      { k:"aiNum", t:"one", price:1, n:"WhatsApp type", q:["Which WhatsApp do you use for customers?", "أي واتساب تستخدمونه مع العملاء؟"], o:[["norm","Normal WhatsApp","واتساب العادي"],["biz","WhatsApp Business app","تطبيق واتساب للأعمال"],["api","WhatsApp API (official platform)","واتساب API (المنصة الرسمية)"],NS], show:a => inc(a, "aiWhere", "wa") },
      { k:"aiConn", t:"many", price:1, n:"Connections", q:["What should the assistant be connected to?", "بماذا يرتبط المساعد؟"], h:MULTI, o:[["none","Nothing","لا شيء"],["sheet","Excel / Google Sheets","إكسل / جوجل شيتس"],["cal","A calendar","تقويم"],["erp","Our accounting or ERP","نظامنا المحاسبي أو ERP"],["shop","Our store","متجرنا"],["crm","A CRM","نظام إدارة عملاء"],NS] },
      { k:"aiKnow", t:"one", price:1, n:"Knowledge ready", q:["Are your prices and answers written down?", "هل أسعاركم وإجاباتكم مكتوبة؟"], o:[["yes","Yes","نعم"],["part","Partly","جزئياً"],["no","No, they're in our heads","لا، هي في أذهاننا"]] },
      { k:"aiHand", t:"text", n:"Hand-over", q:["Who takes over when a person is needed, and during which hours?", "من يتولى عند الحاجة إلى شخص، وفي أي ساعات؟"] } ] } ],

  auto: [
    { id:"auto1", h:["Automatic follow-up", "المتابعة التلقائية"], f:[
      { k:"autoWhat", t:"many", price:1, n:"What to automate", q:["What should happen by itself?", "ما الذي يجب أن يحدث تلقائياً؟"], h:MULTI, o:[["quote","Follow up on quotes","متابعة عروض الأسعار"],["inv","Remind about invoices","التذكير بالفواتير"],["rep","Send reports","إرسال التقارير"],["copy","Copy data between systems","نقل البيانات بين الأنظمة"],["appr","Approvals","الموافقات"],["buy","Supplier orders","طلبات الموردين"],["hr","Staff documents and expiry dates","مستندات الموظفين وتواريخ الانتهاء"],["other","Something else","شيء آخر"]] },
      { k:"autoStep", t:"area", price:1, n:"One task, step by step", q:["Describe one of these tasks step by step, as it's done today", "صف إحدى هذه المهام خطوة بخطوة كما تُنجز اليوم"] },
      { k:"autoTool", t:"text", price:1, n:"Apps involved", q:["Which apps or software are involved?", "ما التطبيقات أو البرامج المستخدمة؟"], ph:["e.g. Outlook, Excel, Tally, WhatsApp", "مثال: Outlook وExcel وTally وواتساب"] },
      { k:"autoVol", t:"one", price:1, n:"How often", q:["How often does it happen?", "كم مرة يتكرر؟"], o:[["u5","A few times a week","بضع مرات أسبوعياً"],["day","Every day","يومياً"],["many","Many times a day","مرات كثيرة يومياً"],NS] },
      { k:"autoTime", t:"text", n:"Time it takes", q:["How many hours a week does it take now?", "كم ساعة في الأسبوع يستغرق الآن؟"] } ] } ],

  brand: [
    { id:"brand1", h:["Logo and brand", "الشعار والهوية"], f:[
      { k:"brNow", t:"one", price:1, n:"Starting point", q:["What do you have today?", "ماذا لديكم اليوم؟"], o:[["none","Nothing yet","لا شيء بعد"],["logo","A logo only","شعار فقط"],["old","A logo we want refreshed","شعار نريد تجديده"],["full","A full brand, it needs new pieces","هوية كاملة تحتاج مواد جديدة"]] },
      { k:"brNeed", t:"many", price:1, n:"Pieces", q:["Which brand pieces do you need?", "ما المواد التي تحتاجونها؟"], h:MULTI, o:[["name","A name","اسم"],["logo","Logo","شعار"],["guide","Colours, fonts and a guide","ألوان وخطوط ودليل"],["prof","Company profile","ملف تعريفي"],["card","Business cards","بطاقات عمل"],["stat","Letterhead and invoices","أوراق رسمية وفواتير"],["sign","Signs or vehicles","لوحات أو مركبات"],["unif","Uniforms","زي موظفين"],["pack","Packaging","تغليف"],["soc","Social media templates","قوالب تواصل اجتماعي"]] },
      { k:"brProf", t:"one", price:1, n:"Profile length", q:["How long is the company profile?", "كم صفحة الملف التعريفي؟"], o:[["8","Up to 8 pages","حتى ٨ صفحات"],["16","9–16 pages","٩–١٦ صفحة"],["17","More","أكثر"],NS], show:a => inc(a, "brNeed", "prof") },
      { k:"brLang", t:"many", price:1, n:"Languages", q:["In which languages is the name written?", "بأي لغات يُكتب الاسم؟"], h:MULTI, o:LANGO },
      { k:"brPrint", t:"one", price:1, n:"Printing", q:["Design only, or printing too?", "تصميم فقط أم طباعة أيضاً؟"], o:[["des","Design only","تصميم فقط"],["print","Printing too","طباعة أيضاً"],NS] } ] } ],

  media: [
    { id:"med1", h:["Photos and video", "التصوير والفيديو"], f:[
      { k:"medWhat", t:"many", price:1, n:"What to make", q:["What photos or videos do you need?", "ما الصور أو الفيديوهات المطلوبة؟"], h:MULTI, o:[["prod","Product photos","صور منتجات"],["place","Place and team photos","صور المكان والفريق"],["film","Company video","فيديو تعريفي"],["reel","Reels","ريلز"],["drone","Drone","تصوير جوي"],["ai","AI-made images or video","صور أو فيديو بالذكاء الاصطناعي"],["cat","Catalogue or menu design","تصميم كتالوج أو قائمة"]] },
      { k:"medN", t:"text", price:1, n:"How many", q:["How many of each, roughly?", "كم العدد من كل نوع تقريباً؟"], ph:["e.g. 60 products, 1 video of a minute", "مثال: ٦٠ منتجاً، فيديو واحد مدته دقيقة"] },
      { k:"medWhere", t:"text", price:1, n:"Where", q:["Where would the shoot be, and in how many places?", "أين يكون التصوير، وفي كم مكان؟"] },
      { k:"medOften", t:"one", price:1, n:"How often", q:["Once, or every month?", "مرة واحدة أم شهرياً؟"], o:[["once","Once","مرة واحدة"],["month","Every month","شهرياً"],NS] },
      { k:"medUse", t:"many", n:"Used for", q:["Where will you use them?", "أين ستستخدمونها؟"], h:MULTI, o:[["web","Website","الموقع"],["soc","Social media","التواصل الاجتماعي"],["ads","Ads","الإعلانات"],["print","Print","مطبوعات"],["screen","Screens or exhibitions","شاشات أو معارض"]] } ] } ],

  app: [
    { id:"app1", h:["The mobile app", "تطبيق الجوال"], f:[
      { k:"appWho", t:"many", price:1, n:"Users", q:["Who will use the app?", "من سيستخدم التطبيق؟"], h:MULTI, o:[["cust","Customers","العملاء"],["staff","Staff","الموظفون"],["driver","Drivers","السائقون"],["partner","Partners or agents","الشركاء أو الوكلاء"]] },
      { k:"appPlat", t:"one", price:1, n:"Platform", q:["Where must the app work?", "أين يعمل التطبيق؟"], o:[["both","iPhone and Android stores","متجرا آيفون وأندرويد"],["ios","iPhone only","آيفون فقط"],["and","Android only","أندرويد فقط"],["web","A web app is fine","يكفي تطبيق ويب"],NS] },
      { k:"appDo", t:"many", price:1, n:"What it does", q:["What can people do in the app?", "ماذا يفعل الناس في التطبيق؟"], h:MULTI, o:[["login","Log in","تسجيل الدخول"],["cat","See products or services","مشاهدة المنتجات أو الخدمات"],["ord","Order and pay","الطلب والدفع"],["book","Book","الحجز"],["track","Track on a map","التتبع على الخريطة"],["notif","Get notifications","استقبال الإشعارات"],["loy","Collect points","جمع النقاط"],["chat","Chat","الدردشة"],["photo","Upload photos or documents","رفع صور أو مستندات"],["off","Work without internet","العمل بلا إنترنت"]] },
      { k:"appConn", t:"text", price:1, n:"Connections", q:["Which system must the app connect to?", "بأي نظام يرتبط التطبيق؟"], ph:["e.g. our ERP, our store, nothing yet", "مثال: نظام ERP، متجرنا، لا شيء بعد"] },
      { k:"appLang", t:"many", price:1, n:"Languages", q:["In which languages should the app be?", "بأي لغات يكون التطبيق؟"], h:MULTI, o:LANGO },
      { k:"appLike", t:"text", n:"Apps like it", q:["Is there an app that does something similar?", "هل يوجد تطبيق مشابه؟"] } ] } ],

  other: [
    { id:"oth1", h:["Something else", "شيء آخر"], f:[
      { k:"othWhat", t:"area", price:1, n:"What they need", q:["What do you need, and who would use it?", "ما الذي تحتاجونه، ومن سيستخدمه؟"] },
      { k:"othLike", t:"text", n:"Example", q:["Have you seen an example of it?", "هل رأيتم مثالاً عليه؟"] } ] } ]
};

/* ---------------- the sales agent's own notes (only with ?by=) ---------------- */
const AGENT = { t:["Your notes", "ملاحظاتك"], screens:[
  { id:"agent1", h:["For AI Profit Lab only", "لفريق AI Profit Lab فقط"], p:["The client's copy doesn't include this page. Fill it in after you leave.", "لا تظهر هذه الصفحة في نسخة العميل. املأها بعد مغادرتك."], f:[
    { k:"agMet", t:"one", n:"How you met", q:["How did you meet them?", "كيف التقيت بهم؟"], o:[["visit","Visited them","زيارة"],["call","Phone call","مكالمة"],["ref","Referral","توصية"],["expo","Exhibition","معرض"],["wa","WhatsApp / Instagram","واتساب / إنستغرام"],["came","They contacted us","تواصلوا معنا"]] },
    { k:"agSpoke", t:"one", n:"Spoke to the decision-maker", q:["Did you speak to the person who decides?", "هل تحدثت مع صاحب القرار؟"], o:[["yes","Yes","نعم"],["part","One of them","أحدهم"],["no","No","لا"]] },
    { k:"agHeat", t:"one", n:"How interested", q:["How interested are they?", "ما مدى اهتمامهم؟"], o:[["hot","Wants to start","يريد البدء"],["warm","Interested","مهتم"],["cold","Only asking","يسأل فقط"]] },
    { k:"agSaid", t:"area", short:1, n:"Already promised", q:["What have you already said or promised (price, date, feature)?", "ماذا قلت أو وعدت به (سعر، موعد، ميزة)؟"], h:["Write “nothing” if nothing. The proposal must not contradict you.", "اكتب «لا شيء» إن لم تعد بشيء. يجب ألا يناقض العرض كلامك."] },
    { k:"agMoney", t:"text", n:"Their words on price", q:["What did they say about money, in their words?", "ماذا قالوا عن المال، بكلماتهم؟"] },
    { k:"agComp", t:"text", n:"Competitors named", q:["Did they mention another company or price?", "هل ذكروا شركة أو سعراً آخر؟"] },
    { k:"agSaw", t:"area", short:1, n:"What the agent saw", q:["What did you see there (how busy, how they take orders, what they use)?", "ماذا رأيت هناك (الازدحام، طريقة استقبال الطلبات، ما يستخدمونه)؟"] },
    { k:"agNext", t:"text", n:"Next step agreed", q:["What next step did you agree, and for when?", "ما الخطوة التالية المتفق عليها، ومتى؟"] } ] } ] };
