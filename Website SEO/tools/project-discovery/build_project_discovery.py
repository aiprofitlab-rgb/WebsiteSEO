#!/usr/bin/env python3
"""
Build the project discovery form in English, Arabic and Persian.

    python3 tools/project-discovery/build_project_discovery.py

Reads   questions.js  the question bank            guide.js  the proposal guide's rules
        ui.js         interface text               fa.js     all the Persian
        app.js        the form                     style.css, body.html
Writes  public_html/en/project-discovery.html          -> /en/project-discovery/
        public_html/ar/project-discovery/index.html    -> /ar/project-discovery/
        public_html/fa/project-discovery/index.html    -> /fa/project-discovery/

The build fails if a question or a button has no Persian, or if fa.js holds a string that
nothing uses any more. kit has no Persian chrome, so the Persian head and legal line are
the ones growth discovery already uses.

Never hand-edit the outputs. All three URLs are served without an .htaccess change, like
brand discovery. The page is noindex, in no sitemap, no nav and no llms.txt, and
build_aiden_index.py skips it on the noindex tag.

NO ANALYTICS ON THIS PAGE. A personal link carries a business name, a person and a phone
number in its query string, and GA4 records the full URL. So the gtag and apl-analytics
tags that kit.head_html() writes are removed, Clarity is never added, and the referrer is
withheld. The build fails if any of them survives.

Prices in the guide come from tools/v4/pay.py: only the figures that are already on the
public price list, because this page's source is public.
"""
import json
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUB = ROOT / "public_html"
sys.path.insert(0, str(ROOT / "tools" / "v4"))
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tools" / "growth-discovery"))
import kit  # noqa: E402
import pay  # noqa: E402
from build_growth_discovery import LEGAL_FA, head_for  # noqa: E402

PATHS = {"en": "/en/project-discovery/", "ar": "/ar/project-discovery/", "fa": "/fa/project-discovery/"}

# The in-page toggle turns any page into the others, so all three load both scripts' fonts.
FONTS_ALL = ("https://fonts.googleapis.com/css2?family=Marcellus&family=IBM+Plex+Sans:wght@400;500;600"
             "&family=IBM+Plex+Mono:wght@400;500&family=Markazi+Text:wght@400;500;600"
             "&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap")
HEADEXTRA = (f'<link rel="stylesheet" media="print" onload="this.media=\'all\'" href="{FONTS_ALL}">\n'
             f'<noscript><link rel="stylesheet" href="{FONTS_ALL}"></noscript>\n'
             '<meta name="referrer" content="no-referrer">\n'
             '<meta name="theme-color" content="#0A3D30">')

# kit.SKIP_CSS parks the skip link at left:-9999px, a 10,000px sideways scroll under rtl.
SKIP_RTL = """
[dir=rtl] .skip{left:auto;right:-9999px;border-radius:0 0 0 8px}
[dir=rtl] .skip:focus{left:auto;right:0}
"""

MAIL = '<a href="mailto:hello@aiprofitlab.io" dir="ltr">hello@aiprofitlab.io</a>'
WHATSAPP = '<a href="https://api.whatsapp.com/send?phone=96899245250" dir="ltr">+968 9924 5250</a>'

LANGS = {
    "en": {
        "out": PUB / "en" / "project-discovery.html", "home": "/", "home_aria": kit.CHROME["en"]["home_aria"],
        "title": "Project discovery — AI Profit Lab",
        "desc": ("Pick the services you want and answer the questions for those only. We use your answers "
                 "to prepare a proposal with clear steps and prices."),
        "noscript": (f"<b>This form needs JavaScript.</b> If you can't turn it on, email us at {MAIL} "
                     f"or send a WhatsApp to {WHATSAPP} and we'll go through the questions with you."),
    },
    "ar": {
        "out": PUB / "ar" / "project-discovery" / "index.html", "home": "/ar/", "home_aria": kit.CHROME["ar"]["home_aria"],
        "title": "اكتشاف المشروع — AI Profit Lab",
        "desc": "اختر الخدمات التي تريدها وأجب عن أسئلتها فقط. نستخدم إجاباتك لإعداد عرض بخطوات وأسعار واضحة.",
        "noscript": (f"<b>يحتاج هذا النموذج إلى JavaScript.</b> إذا تعذّر تفعيله، راسلنا على {MAIL} "
                     f"أو عبر واتساب على {WHATSAPP} وسنمرّ على الأسئلة معك.<br>"
                     "ملاحظة: النص العربي في هذه الصفحة لم تتم مراجعته بعد من قبل متحدث أصلي."),
    },
    "fa": {
        "out": PUB / "fa" / "project-discovery" / "index.html", "home": "/", "home_aria": "AI Profit Lab — صفحه‌ی اصلی",
        "title": "بررسی پروژه — AI Profit Lab",
        "desc": ("خدماتی را که می‌خواهید انتخاب کنید و فقط به سؤال‌های همان‌ها جواب بدهید. "
                 "از جواب‌هایتان یک پروپوزال با مرحله‌ها و قیمت‌های روشن آماده می‌کنیم."),
        "noscript": (f"<b>این فرم به JavaScript نیاز دارد.</b> اگر نمی‌توانید روشنش کنید، به {MAIL} ایمیل بزنید "
                     f"یا در واتساپ به {WHATSAPP} پیام بدهید تا سؤال‌ها را با هم مرور کنیم."),
    },
}

# Form service -> row of pay.CATALOG. A service that is not here has no published price.
PRICED = {"web": "website", "dash": "dashboard", "auto": "autopilot", "seo": "visibility"}


def prices():
    rows = {i["id"]: i for i in pay.CATALOG}
    out = {}
    for service, item in PRICED.items():
        shown = pay.list_price(rows[item])
        if shown is None:
            sys.exit(f"{item}: not on the public price list any more; remove it from PRICED")
        if shown % pay.OMR:
            sys.exit(f"{item}: {shown} baisa is not a whole rial; guide.js prints whole rials")
        out[service] = {"name": rows[item]["name"], "omr": shown // pay.OMR, "kind": rows[item]["kind"]}
    out["bundle"] = {"name": pay.BUNDLE["name"], "omr": pay.BUNDLE["price"] // pay.OMR}
    return out


def strip_analytics(head):
    for name, tag in (("gtag", kit.GTAG_SNIPPET), ("apl-analytics", kit.APL_ANALYTICS_TAG)):
        if tag not in head:
            sys.exit(f"kit.head_html no longer contains the {name} tag this build removes")
        head = head.replace(tag, "")
    return head


def alternates():
    out = [f'<link rel="alternate" hreflang="{l}" href="https://aiprofitlab.io{p}">' for l, p in PATHS.items()]
    out.append(f'<link rel="alternate" hreflang="x-default" href="https://aiprofitlab.io{PATHS["en"]}">')
    return "\n".join(out)


def check_persian():
    """Every English string has its Persian, and fa.js holds nothing unused."""
    js = "".join((HERE / n).read_text(encoding="utf-8") for n in ("questions.js", "ui.js", "fa.js"))
    js = re.sub(r"^const ", "var ", js, flags=re.M)
    js += '\nconsole.log(JSON.stringify({m: FA_MISSING, u: Object.keys(FA).filter(k => !FA_USED.has(k)), x: Object.keys(UI_FA).filter(k => !(k in UI))}));'
    try:
        r = subprocess.run(["node", "-"], input=js, capture_output=True, text=True)
    except FileNotFoundError:
        print("  node not found: Persian not checked (the page logs anything missing)")
        return
    if r.returncode:
        sys.exit("questions.js / ui.js / fa.js do not run:\n" + r.stderr[-800:])
    d = json.loads(r.stdout)
    if d["m"] or d["u"] or d["x"]:
        sys.exit(f"fa.js out of step.\n  no Persian for: {d['m']}\n  unused: {d['u'] + d['x']}")


def build(lang):
    c = LANGS[lang]
    read = lambda n: (HERE / n).read_text(encoding="utf-8")
    head = strip_analytics(head_for(lang))
    for k, v in {
        "ROBOTS": kit.ROBOTS_NONE, "ALTERNATES": alternates(), "TITLE": c["title"],
        "DESC": c["desc"], "PATH": PATHS[lang], "HEADEXTRA": HEADEXTRA, "CSS": read("style.css") + kit.SKIP_CSS + SKIP_RTL, "SCHEMA": "",
    }.items():
        head = head.replace("{{%s}}" % k, v)
    body = read("body.html")
    for k, v in {
        "HOME": c["home"], "HOME_ARIA_EN": kit.CHROME["en"]["home_aria"], "HOME_ARIA_AR": kit.CHROME["ar"]["home_aria"],
        "HOME_ARIA": c["home_aria"], "NOSCRIPT": c["noscript"], "LEGAL_EN": kit.CHROME["en"]["legal"],
        "LEGAL_AR": kit.CHROME["ar"]["legal"], "LEGAL_FA": LEGAL_FA, "HIDE_EN": "" if lang == "en" else " hidden",
        "HIDE_AR": "" if lang == "ar" else " hidden", "HIDE_FA": "" if lang == "fa" else " hidden",
        "PRICES": json.dumps(prices(), ensure_ascii=False), "QUESTIONS_JS": read("questions.js"), "UI_JS": read("ui.js"), "FA_JS": read("fa.js"), "GUIDE_JS": read("guide.js"), "APP_JS": read("app.js"),
    }.items():
        body = body.replace("{{%s}}" % k, v)
    html = head + body + "</body>\n</html>\n"
    left = sorted(set(re.findall(r"\{\{[A-Z_]+\}\}", html)))
    if left:
        sys.exit(f"{lang}: unfilled placeholders {left}")
    for banned in ("googletagmanager", "gtag(", "apl-analytics", "clarity.ms", "wa.me/"):
        if banned in html:
            sys.exit(f"{lang}: {banned!r} must not be on this page")
    c["out"].parent.mkdir(parents=True, exist_ok=True)
    c["out"].write_text(html, encoding="utf-8")
    print(f"  {c['out'].relative_to(ROOT)}  ({len(html.encode()) // 1024} KB)")


if __name__ == "__main__":
    check_persian()
    for lang in LANGS:
        build(lang)
