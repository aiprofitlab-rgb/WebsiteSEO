# Project discovery form

For a prospect who says "we want a website and an ERP and social media". It finds out exactly
what they want, in English, Arabic or Persian, and writes a **proposal guide** that says how to quote it.
10–20 minutes, depending on what they pick.

It is for new prospects. Brand discovery is for logos and brand books, growth discovery is for
a client's bookings and social, and `/en/onboarding/` is for a Smart Storefront buyer after paying.

## Links

| Who fills it in | Link |
|---|---|
| The agent, with the prospect | `https://aiprofitlab.io/en/project-discovery/?by=Ahmed` |
| The prospect alone | `https://aiprofitlab.io/en/project-discovery/?ref=Ahmed` |

Use `/ar/project-discovery/` or `/fa/project-discovery/` to start in Arabic or Persian. The page
also has a language switch. The proposal guide is always in English, with the follow-up message
in the language they asked the proposal in, or else the one they filled the form in.

With `?by=`, the welcome screen has a button that sends the prospect's link on WhatsApp, the
form ends with a private "Your notes" part, and the last screen shows the proposal guide. The
client's copy and PDF never include the notes or the guide.

| Parameter | Does | Example |
|---|---|---|
| `by` | Agent mode, with the agent's name | `by=Ahmed` |
| `ref` | Client mode, credited to the agent | `ref=Ahmed` |
| `b`, `n`, `w` | Fills in business, contact name, WhatsApp (empty answers only) | `b=Al%20Noor%20Trading` |
| `s` | Services already ticked | `s=web,erp,social` |

Service codes: `web` `shop` `erp` `dash` `social` `ads` `seo` `ai` `auto` `brand` `media` `app` `other`.

## What it asks

1. Their business, why now, the problem and what success looks like, in their own words.
2. What they need (13 services), sorted into Now, Next and Later, and which one comes first.
3. Details for the Now and Next services only. "Not sure yet" is always allowed and becomes a
   question to ask later. Later services are listed but not asked about.
4. Who does what, logins, files.
5. Deadline, budget range, who decides, other quotes, and how to send the proposal.
6. Agent mode: what was promised, what they said about price, what you saw, the next step.

Seven answers are required: business, name, WhatsApp, what they sell, the problem, success,
and at least one service.

## What you get

The scope sheet beside the questions shows, per service, how many of the answers needed to
price it are in. Pressing Send gives you:

- an email whose subject says how to propose, with the guide and the full brief attached, and
  a WhatsApp link with the missing questions already typed (first eight);
- a row in the "Prospects" sheet, with a Status column to run as a pipeline;
- the same prospect in the "All answers" tab, one column per question;
- uploaded files in a Drive folder.

The email also has an Excel link that always downloads the current sheet as `.xlsx`.

The guide contains: **how to propose** (below), what to **settle before you quote**, what is
**still to ask**, the **scope** per service with what makes it bigger, and a **proposal outline**
in our structure with Included, Not included and what to lead with.

| How to propose | When |
|---|---|
| Ask first, then quote | A Now service has under half its pricing answers |
| One page with three options | Just exploring, and no budget given |
| Two steps: map first, then price the ERP | ERP is Now and it is big, being replaced, built, or undecided |
| Short fixed-price proposal | One service, clear enough |
| Phased proposal | Several services, clear enough |

The rules are fixed (`tools/project-discovery/guide.js`), so nothing goes to an AI and no
credits are spent. It never invents a price: it shows the published ones from
`tools/v4/pay.py` (website, dashboard, autopilot, Visibility Desk) and marks the rest "to
price". ERP, social media, ads, apps, media and brand have no published price.

## Writing the proposal from it

Give Claude the two attachments with this prompt:

> Write a proposal for <business> from this proposal guide and project brief, using the
> aiprofitlab-brand skill and its proposal structure. Follow the "How to propose" route and
> phases. Open with their own words. Use only the prices I give you: <prices per line>. Don't
> invent scope, clients, numbers or dates. Put anything still open under "To be confirmed".
> Include the not-included list. <English / Arabic / both>.

## Editing

| File in `tools/project-discovery/` | Holds |
|---|---|
| `questions.js` | Every question and service, in English and Arabic. Add or reword here |
| `fa.js` | All the Persian, keyed by the English. Correct a translation here |
| `ui.js` | Buttons and messages, in English and Arabic |
| `guide.js` | The proposal guide's rules |
| `app.js` | The form, saving and sending, `BRIEF_ENDPOINT` |
| `style.css`, `body.html` | Look and markup |

Then run `python3 tools/project-discovery/build_project_discovery.py`. Never edit the outputs
(`public_html/en/project-discovery.html`, and `index.html` in `public_html/ar/project-discovery/`
and `public_html/fa/project-discovery/`). The build stops if a question has no Persian.

A question with `price:1` counts towards the scope sheet and becomes a follow-up question when
it's empty, so word it to make sense on its own in a WhatsApp message.

## Turning on delivery (once)

Until this is done, Send shows share / copy / WhatsApp / email instead, and never claims it
sent. An agent still sees the guide.

1. Create a Google Sheet called "Project discovery" in ai.profit.lab2026@gmail.com's Drive.
2. Extensions > Apps Script. Delete the sample and paste the whole of
   `tools/project-discovery/project-discovery-apps-script.gs`. Save.
3. Choose `setup` in the function list, Run, and allow the permissions.
4. Deploy > New deployment > Web app. Execute as: Me. Who has access: **Anyone**.
5. Put the `/exec` URL into `BRIEF_ENDPOINT` in `app.js`, rebuild, deploy the site.
6. Optional: run `selfTest`, then delete the "TEST - delete me" row.

Sending again from the same form updates its own row and keeps your Status and Notes. A "Not
sent yet" tab and email cover anyone who reaches the last screen and doesn't press Send.

## Privacy

`noindex`, in no sitemap, no nav. No analytics of any kind on this page: personal links carry a
name and a phone number, and GA4 records full URLs. The build fails if a tag comes back. This
repo is public, so briefs and guides must never be committed.

The Arabic is new and not yet native-reviewed; the page says so. The Persian is new too and
carries no note, so read it before sending.
