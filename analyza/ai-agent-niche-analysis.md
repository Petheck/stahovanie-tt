# AI Agents for SMEs — Niche Analysis for a Solo Operator

**Prepared:** 27 August 2026
**Operator profile:** solo builder/seller of AI agents that read inbound customer enquiries, answer from the company's own pricing rules and knowledge, handle follow-up, and escalate to a human.
**Constraint that drives everything below:** no sales team. The binding limit is not market size, it is cost-per-closed-deal.

---

## How to read the numbers

Every quantitative claim carries one of three labels:

| Label | Meaning |
|---|---|
| **[S] sourced** | Taken from a named public source, linked at the end of the section or in Sources. |
| **[B] benchmarked** | An industry-standard figure applied to this niche by analogy. |
| **[I] inference** | My own estimate. A range, and honestly a guess. Treat as a hypothesis to test on your first three sales calls, not as a fact. |

Where I could not verify something I have said so rather than filling the gap. There are several such gaps and they are marked.

---

## Decision 0: Geography

**Choice: (a) local/regional — Slovakia plus Czechia as one operating market — with a named two-niche export tier.**

As a solo operator your scarce resource is closing capacity, not addressable market, and in SK/CZ you can go from a cold call in Slovak to a site visit to a signature in two or three touches, which is a cost structure no amount of English-language SEO will match for you. The English-speaking market is not merely denser — it is populated by funded vendors whose paid-acquisition budgets set the price of a lead, and a solo operator entering it competes on exactly the axis where they are strongest and you are weakest. Decisively, the sharpest wedges available here are *legally local*: SIEA voucher paperwork, ISOH waste reporting, the vyúčtovanie obligations under zákon 182/1993, the JISCD driving-school system. That local regulatory nuance is the entire defensibility story (criterion 8) — it does not exist in the global market, where your product would be a thin wrapper anyone can clone.

The honest counterweight, which you should hold onto: **Slovak SMEs pay less.** 97.4% of Slovak business entities are microenterprises [S — SBA, 650,533 entities in 2023]. Your business only works if you pick niches with high transaction value and target 30–60 customers at €200–450/month, not 500 customers at €50. Every niche below is filtered on that.

**Bucket assignment.** All ten niches are primary-market SK, with Czechia as the natural first extension (same product, minor legal deltas, mutually intelligible language). Three of them carry an **export tier** where the domain logic is language-independent and the buyer abroad pays two to three times more:

- **Coach charter operators (N7)** — inbound tourism enquiries are already in English/German; the quoting engine is identical in AT/DE/UK.
- **Promotional merchandise decorators (N4)** — the quoting combinatorics are the same in every EU market; DE/AT buyers pay more.
- **Removals, international segment (N5)** — cross-border move enquiries are inherently multilingual.

Do not touch the export tier until you have five paying SK customers in the same niche. It is a year-two move.

**One product-wide legal note.** Under the EU AI Act's transparency rules, a system that interacts directly with a natural person must make clear that the person is dealing with an AI. Build the disclosure into every agent from day one — it is one sentence, and retrofitting it across a customer base is worse than shipping it.

---

## The ten niches

---

### N1 — Photovoltaic and heat-pump installers holding a SIEA voucher contract

**Definition.** Installation firms with a signed reimbursement contract with SIEA under *Zelená domácnostiam*, fitting residential PV up to 10.8 kWp [S] and heat pumps for households. 3–25 staff, own fitting crews. Explicitly **not** the national EPC contractors and not the panel wholesalers.

**Count in geography.** **400–700 firms in SK** with an active or recently active SIEA contract [I]. SIEA publishes the *zoznam zhotoviteľov* and updates it continuously [S] — I could not fetch the list itself (the site is unreachable from this environment), so the count is my inference. Sense-check: the azet.sk catalogue alone lists 52 solar firms in Trnava region and 133 heat-pump firms nationally [S — directory counts, which undercount].

**Revenue.** €0.8M–4M per firm per year [I]. Per job: turnkey 6–10 kWp PV €7,000–12,000; residential heat pump €9,000–16,000 [I].

**Top three pains, by annual cost**

1. **Voucher reimbursement paperwork that comes back for correction — €8,000–15,000/yr [I, built on a sourced error rate].**
   SIEA's director general has stated that **about 90% of checked reimbursement applications contain errors**, and SIEA is currently working through **more than 8,800 applications**, with most of them waiting on corrections and additional data *from the contractors* [S]. If the documentation is correct, money reaches the contractor's account **within three weeks** [S]. The arithmetic: a firm doing 60 subsidised installs a year at ~€3,000 of voucher each is running €180,000 of receivables through SIEA. Re-submitting 54 of those 60 at ~1.5 h each is 81 hours of admin (~€1,600 [I]); the working-capital drag of an extra 8 weeks on €180k is roughly €2,200/yr at an 8% cost of money [I]; and the tail risk — a voucher that never gets reimbursed because a condition went unmet — costs the installer the full €3,000 each time it happens.
2. **Enquiry triage during a voucher wave — ~€44,000/yr of gross margin [I].**
   Vouchers have been suspended since mid-2025; SIEA has confirmed a restart with a budget of **over €28M**, with activation expected in Q3 2026 [S]. That wave is arriving **now**. A six-person installer plausibly takes 80–150 enquiries in a wave month [I] and answers perhaps 60% inside a day [I]. Thirty cold enquiries a month × 15% close × €9,000 job × 22% gross margin = ~€8,900/month, over roughly five wave months.
3. **Answering the same eligibility questions — €10,000–15,000/yr [I].** "Am I eligible, how much, when do I get the money, what if I already have a boiler, does a co-owned house count." 8–12 h/week of the owner's or office manager's time.

**What the agent actually solves.** Pain 2 outright, pain 3 outright, pain 1 as a *completeness checker* in phase two.
*Workflow replaced:* web form / e-mail / Messenger enquiry → agent asks the nine qualifying questions (roof orientation and type, annual kWh consumption, distribution area, ownership status, existing heat source, ŤZP or low-income status, timeline, postcode, budget band) → applies the published SIEA eligibility rules → returns an indicative price band and an indicative subsidy figure → books the site survey into the owner's calendar → writes a structured record the owner reads as a daily digest.
*Where it fails and needs a human:* any binding price (roof structure, cable runs, switchboard condition need eyes on site); borderline eligibility (co-ownership, missing kolaudácia, an already-subsidised device); anything about **voucher timing** — SIEA's schedule has already slipped from Q1 to Q3 2026 [S], and the agent must say "SIEA has not confirmed a date" rather than guess; and the final reimbursement submission, which the agent flags but a human signs.

**Task complexity: low-medium.** **Consequence of a wrong answer:** a customer expects €3,500 of subsidy and gets nothing → an angry customer, a discount or refund, a bad review. Not litigation, not injury, nothing irreversible. Mitigated structurally: the agent quotes ranges, states "SIEA rozhoduje — toto je orientačný odhad," and a human confirms before any contract is signed. **In scope.**

**AI-readiness: 4/5.** Evidence: a visible Slovak-language chatbot vendor market already selling into SMEs (slovensko.ai, replai.sk, chatbotnamieru.sk, voxxbotics.com, artemina.sk) [S]; these installers already buy paid leads on 123dopyt.sk and daibau.sk, so they price a lead in euros and will follow the ROI argument without being taught it; and they already operate inside a state IT system (the SIEA contractor zone), so "software as a condition of doing business" is normal to them. Marked down one point because they are tradespeople and the buying moment is on a Tuesday evening.

**Incumbents and the gap.** Design and yield tools (PVSol, PVGIS), wholesaler configurators, generic CRMs. None of them talks to an end customer, and none knows the SIEA rules. There is no vertical enquiry layer for this trade in SK.

**Lead sources.** The **SIEA / zelenadomacnostiam.sk zoznam zhotoviteľov** — the niche is literally a public register, which is as good as reachability gets; **SAPI** (Slovenská asociácia fotovoltického priemyslu) member list; azet.sk and zoznam.sk categories *Solárne systémy* and *Tepelné čerpadlá*; daibau.sk and 123dopyt.sk supplier catalogues; **FinStat Premium** export filtered on SK NACE 43.21/43.22 with a revenue floor [S — FinStat Premium exports to Excel with NACE, revenue, headcount and phone/e-mail columns]; Coneco and ProEnergy trade fairs.

**Strongest objection → counter.** *"We have someone in the office who answers this."* Do not argue. Ask for two weeks of read-only access to their inbox, then hand them a count of enquiries that received no reply within 24 hours, multiplied by their own close rate and their own margin. Then the second wedge: *"How many of your reimbursement applications came back for corrections last year?"* — the 90% figure is SIEA's own [S] and every one of them knows it is true of their own paperwork.

**Buying channel.** **Direct** — the owner decides, in one or two visits. Secondary path: SAPI, and the distributors who already sell them panels and run installer training days (they own the mailing list).

**Score: 9/10.** Highest ability to pay on this list, a public register of exactly the qualifying firms, one decision maker, a days-to-weeks cycle, genuine regulatory defensibility, and a timing window that is open right now.

---

### N2 — Residential block management companies (správcovia bytových domov)

**Definition.** Firms entered in the MDV SR *zoznam správcov bytových domov* under zákon 246/2015, managing roughly 500–5,000 flats. Excludes self-managing SVBs and the large municipally-owned managers.

**Count.** MDV SR had issued **596 registration certificates as of 30 June 2018** [S] — that is the most recent figure I could confirm, and it is eight years old. Today plausibly 600–750 registered entities [I], of which perhaps 350–450 are the right size to buy from you [I].

**Revenue.** A správcovský poplatok of roughly €8–12 per flat per month [I] puts a 2,000-flat manager at €200,000–290,000/yr. "Revenue per job" is not the right frame; revenue per unit per month is.

**Top three pains, by annual cost**

1. **Vyúčtovanie season — €10,000–14,000/yr, and it is really a churn risk [I on labour, S on the legal mechanism].**
   The annual billing statement must reach owners by 31 May under zákon 182/1993. Assume 2,000 flats and 8–15% of owners querying their statement [I]: 160–300 contacts compressed into six weeks, at ~12 minutes each, is 32–60 hours of staff time — landing precisely on the staff who are producing the statements. The direct labour is €1,500–3,000; the real cost is that a bad vyúčtovanie season is when a building votes to change správca, and losing one 100-flat building is €10,000–14,000/yr of recurring revenue gone permanently.
2. **Repetitive owner requests — €12,000–25,000/yr [I].** "Kedy prídu odpočty", "kto mi opraví stúpačku", "potrebujem potvrdenie pre banku", "chcem zmeniť zálohu". 12–25 h/week across the office for a 2,000-flat portfolio.
3. **Fault intake and routing — €5,000–10,000/yr [I].** Taking a fault report and deciding whether it is a common part (paid from the fond opráv) or the owner's own problem, then dispatching the right contractor. 5–10 h/week.

**What the agent actually solves.** Pain 2 in full and the first tier of pain 1.
*Workflow replaced:* owner writes or calls → agent authenticates by flat number and variabilný symbol → answers from *that building's* documents (zmluva o výkone správy, the vyúčtovanie PDF, uznesenia zo schôdze, current fond opráv balance) → explains the statement line by line in plain Slovak → issues standard confirmations → logs a fault with a photo and routes it.
*Where it fails and needs a human:* anything touching money owed — dlžníci, upomienky, exekúcie. Never let an agent make a statement about a person's debt. Also: interpreting a vote or an uznesenie, and emergencies (leak, gas), which must be a hard escalation to a phone number rather than a conversation.

**Task complexity: low-medium.** **Consequence of a wrong answer:** an owner receives an incorrect figure about their own money → a complaint to the výbor, possibly a formal sťažnosť. Recoverable, and not litigation *provided* the agent is strictly read-only over documents, never performs arithmetic of its own, and always cites the source document. **In scope, with that guardrail as a build requirement rather than a preference.**

**AI-readiness: 4/5.** Strong evidence: the category's dominant incumbent, ANASOFT's DOMUS — used by managers covering **over 1,150,000 units in SK and CZ** [S] — shipped **AI-based supplier-invoice extraction in DOMUS 12 for 2026** [S]. The incumbent has already normalised the word "AI" for these buyers, which is exactly the sales conversation you do not want to have to run. Owners also already use the poschodoch.sk owner portal [S], so "self-service for owners" is an accepted concept.

**Incumbents and the gap.** DOMUS/ANASOFT, poschodoch.sk, SOMI, iDES, plus CZ equivalents. These are **ledgers and portals**: they store the vyúčtovanie and display it. None answers an owner's question about it in natural language, and none does inbound triage. The portal is precisely the thing owners do not use — which is why they phone.

**Lead sources.** **MDV SR zoznam správcov bytových domov** (public register — again, the niche *is* a register); zoznamspravcov.sk; **ZLSBD** (Združenie pre lepšiu správu bytových domov) and **ZSaUN** member lists and their annual conferences, which are unusually high-density lead events for this trade; ASB.sk trade press.

**Strongest objection → counter.** *"Our owners are pensioners, they won't talk to a robot."* Partly true, and irrelevant: the agent's first job is the e-mail and the portal contact form at 21:00, and the výbor members — who are the most digital and the loudest. Then offer a **vyúčtovanie-season pilot**: one month, one building, measure call volume against the same building last year.

**Buying channel.** **Direct** to the owner of the správca s.r.o., but the highest-leverage entry is a **ZLSBD/ZSaUN conference slot**, or an add-on distributed by a DOMUS reseller. The reseller path is faster and carries a real strategic risk: ANASOFT can build this.

**Score: 8/10.** Reachability is outstanding and the pain is genuinely annual and predictable. Marked down for mid ability-to-pay and incumbent encroachment risk.

---

### N3 — Bookkeeping offices, scoped strictly to document intake and chasing

**Definition.** Independent účtovné kancelárie with 15–150 SME clients and 2–12 staff, doing jednoduché/podvojné účtovníctvo and payroll. **Explicitly not** audit firms and **not** daňoví poradcovia — those carry advisory liability and a chamber.

**Count.** azet.sk lists 3,324 entries under *účtovníctvo* [S — directory count, heavily inflated by one-person operations]. Offices with 2+ staff: **800–1,500** [I].

**Revenue.** €80,000–800,000/yr [I]. Per client: €80–400/month [I].

**Top three pains, by annual cost**

1. **Chasing clients for documents, every single month — €10,000–20,000/yr of billable capacity [I].** The 25th is a wall. 10–20 h/month per accountant of pure chasing by e-mail, SMS and phone; for a four-person office that is 40–80 h/month at a €25–30/h loaded cost. It is 100% repetitive and 0% judgment.
2. **"What do you need from me / what's my deadline / did you get my invoice" — €8,000–15,000/yr [I].** 6–12 h/week.
3. **Onboarding a new client — €3,000–6,000/yr [I].** Collecting IČO/DIČ, splnomocnenie, bank access, handover from the previous accountant. 3–5 h per client, identical checklist every time.

**What the agent actually solves.** Pains 1 and 3 outright; pain 2 only within a hard scope limit.
*Workflow replaced:* on a schedule, the agent messages each client a personalised, dated list of exactly what is still outstanding for their entity type; accepts documents by reply; ticks them off; escalates non-responders to the accountant on day 3 and day 6; onboards new clients through a fixed checklist.
*Where it fails and needs a human — and this is the hard boundary:* **the agent must never answer a tax question.** Not "is this deductible", not "should I register for VAT", not "what will I owe". Those are advisory acts with real liability. Scope the agent to *what is missing, by when, and where to send it*. If an incoming message contains a question about tax treatment, it routes to a human — always, without exception. With that boundary the niche is in; without it, it is out.

**Task complexity: low, as scoped.** **Consequence of a wrong answer:** a client sends the wrong document and the accountant asks again. Trivial and reversible. The catastrophic version — bad tax advice — is excluded by design rather than by hope, which is the only acceptable way to exclude it.

**AI-readiness: 4/5.** The entire SK/CZ accounting stack (Kros, Money S3, SuperFaktúra, iDoklad) has shipped OCR and AI document extraction for years; accountants have already accepted machine-read invoices as normal. ANASOFT shipping AI invoice ingest into DOMUS 12 [S] is the same signal from an adjacent category.

**Incumbents and the gap.** Kros, Money, SuperFaktúra, iDoklad, Caflou. Every one of them processes documents *you already have*. **None of them makes the client send them.** The human-chasing layer is unowned.

**Lead sources.** azet.sk and infoma.sk *účtovníctvo*; **SKCÚ** (Slovenská komora certifikovaných účtovníkov) and **CUS** (Centrum účtovníkov Slovenska) member lists; the **Kros and SuperFaktúra accountant-partner directories** — public, and pre-qualified for software adoption, which makes them the best list on this page; Podnikajte.sk and the účtovnícke conference circuit.

**Strongest objection → counter.** *"My clients would be offended by an automated reminder."* They are already annoyed by *your* reminder. The difference is that the agent's arrives on the 18th rather than the 27th and names precisely what is missing instead of saying "pošlite doklady". Proof point that costs nothing: split their client list, send a personalised checklist to one half and a generic reminder to the other, compare response rate over one month.

**Buying channel.** **Direct**, and unusually strongly **through the software vendors' accountant-partner programmes** (Kros, SuperFaktúra) — those directories are a warm list and the vendors have an incentive to see their partners retained.

**Score: 7.8/10.** Recurring, predictable, dead-simple pain and excellent reachability. Marked down because per-seat willingness to pay is modest and the liability boundary must be enforced in the product, not the pitch.

---

### N4 — B2B promotional merchandise and decoration firms

**Definition.** Firms selling branded merchandise and apparel to companies and decorating it themselves or through subcontractors (sieťotlač, výšivka, DTF, tampoprint, gravírovanie). 3–20 staff. Not book printers; not e-shops reselling undecorated stock.

**Count.** **250–500 in SK** [I], estimated from azet/infoma categories plus the dealer networks of the large EU catalogue wholesalers (Midocean, PF Concept, Stricker, SDX).

**Revenue.** €300,000–3M/yr [I]. Per job €400–6,000; a typical order is 100–500 pieces with two print positions [I].

**Top three pains, by annual cost**

1. **Combinatorial quoting — €15,000–35,000/yr of wasted sales-desk time [I].** Price = item cost at the quantity break × decoration method × number of positions × number of colours × setup fee per position × delivery-date surcharge, plus sample and carriage. Every enquiry is "koľko by stálo 250 hrnčekov s logom, potrebujeme to o dva týždne". 10–20 h/week across the sales desk, of which 60–75% is spent on quotes that never convert — call it 6–15 h/week of pure loss.
2. **Stock and lead-time checking across four to six wholesaler catalogues for every quote — 4–8 h/week [I].**
3. **Artwork chasing — 3–6 h/week [I].** The customer sends a 300px JPG; the firm needs vector; three e-mails and four days go by, and the deadline eats the margin.

**What the agent actually solves.** Pains 1 and 3 outright; pain 2 wherever the wholesaler exposes a feed.
*Workflow replaced:* enquiry → agent asks quantity, item category, decoration method, positions, colours, deadline, delivery address and budget-per-piece → prices from the firm's own markup rules over the wholesaler price list → returns three options at different price points → requests artwork with an explicit spec (vector, AI/EPS/PDF, minimum size, Pantone) and keeps re-asking until it gets it.
*Where it fails and needs a human:* colour matching and Pantone on unusual substrates; **anything with a trademark question** ("can you print this club's crest") — the one genuine liability edge here, and a hard escalation; rush jobs, where the answer depends on the decorator's actual production queue.

**Task complexity: low-medium.** **Consequence of a wrong answer:** an under-water quote the firm honours, costing €100–500 of margin on one order. Fully guardable with a floor-margin rule the agent cannot cross — below the floor it escalates instead of quoting.

**AI-readiness: 4/5.** This is the most digitally fluent trade on the list: they live inside B2B web catalogues, run PIM/feed integrations with EU wholesalers, and operate e-shops with live stock. *Gap I could not close:* I did not verify specific AI coverage in the promo trade press (PSI, Reklama-Polygraf). Check the PSI trade-fair programme before you pitch — if AI quoting is on the agenda, lead with it; if not, drop the AI framing and sell "quotes out in ten minutes."

**Incumbents and the gap.** Wholesaler portals (Midocean, PF Concept, Stricker) and generic e-shop platforms. **Nobody owns the quote-from-an-e-mail workflow**, which is exactly where the hours go.

**Lead sources.** **PSI** (Promotional Product Service Institute) member directory — the European trade association for precisely this niche, including SK/CZ members; wholesaler dealer lists; azet.sk and infoma.sk *reklamné predmety*; POPAI CE; the **Reklama-Polygraf** fair in Prague, exhibitor list.

**Strongest objection → counter.** *"Our prices are negotiated per customer — an agent will undercut us."* Give it per-customer price tiers from their own system plus a hard margin floor. Then de-risk it entirely: run it **read-only for a week** — the agent drafts the quote, a human presses send. Nobody refuses that.

**Buying channel.** **Direct**, with PSI membership and Reklama-Polygraf as the concentrated lead events. **Export tier** — the quoting logic is identical in DE/AT/PL and those buyers pay more.

**Score: 7.5/10.**

---

### N5 — Removals firms, office and international segment

**Definition.** Sťahovacie firmy with 4+ crew and 2+ vehicles doing office moves, archive moves and cross-border EU moves. **Not** the man-with-a-van doing €90 flat moves — that segment cannot pay you.

**Count.** azet.sk lists 289 *sťahovanie* entries [S — directory count]. Firms meeting the "4+ crew" bar: **120–200 in SK** [I]; Czechia roughly two to three times that [I].

**Revenue.** €150,000–1.5M/yr [I]. Per job: flat move €150–500; office move €1,500–8,000; international move €1,200–4,500 [I — consistent with the rate card in your own Trnava client's calculator: €39/55/69 per hour, €0.70/km, €8 per floor, €90 minimum].

**Top three pains, by annual cost**

1. **Quoting from an inventory description — ~€12,000/yr of gross margin, more in the office segment [I].** Every enquiry is "3-izbový byt, 3. poschodie bez výťahu, do Bratislavy, kedy môžete". Converting that to a price needs volume estimation, crew size, floors, distance and parking. 15 enquiries/day at ~6 minutes is ~9 h/week. Removals enquiries are price-shopped across four or five firms simultaneously, which makes this the niche where speed-to-lead bites hardest: Harvard Business Review's analysis of 2.24 million leads found firms contacting a prospect within an hour were roughly **seven times** more likely to qualify the lead [S], and Velocify measured a **391%** conversion lift for a call attempt inside one minute [S]. Applying that: 15 enquiries/day, 12% close, €280 average, 40% gross margin = €188/day of GM; a three-point close-rate lift is ~€47/day ≈ €12,000/yr [I].
2. **Seasonality collision — hard to price, structurally severe [I].** End of month, end of quarter, and the summer peak. Every enquiry arrives on exactly the days when the whole team, owner included, is carrying wardrobes.
3. **Site-survey churn — €6,000–10,000/yr [I].** The free obhliadka is the standard sales motion and roughly half are unqualified.

**What the agent actually solves.** Pains 1 and 3.
*Workflow replaced:* enquiry → agent walks the customer through a room-by-room inventory (this is the part that is hard to do *well* and easy to do badly — it is where your product quality lives) → computes volume → derives crew and hours → applies the firm's own rate card exactly as your Trnava calculator does → returns a **band, never a fixed price** → books either a firm slot (small moves) or a video survey (large ones).
*Where it fails and needs a human:* pianos, safes, laboratory and production equipment, anything needing a crane or a street permit; customers who under-describe their belongings, which is most of them — hence bands plus an automatic survey trigger above a volume threshold; international moves with customs or insurance questions.

**Task complexity: low-medium.** **Consequence of a wrong answer:** an under-quote the firm either honours or renegotiates on the doorstep — €50–200 and some goodwill. The guardrail is free here, because quoting a range subject to an obhliadka is already the industry norm.

**AI-readiness: 3/5.** The segment already runs online price calculators (you built one), buys leads on 123dopyt.sk, and includes franchise networks — EXTRA SŤAHOVANIE, founded 2006, operates dozens of franchised branches [S]. Standardisation across branches is the precondition for automation and it already exists. Marked down because individual owners are not software buyers.

**Incumbents and the gap.** **None vertical in SK/CZ.** A real vertical stack exists globally (MoveitPro, SmartMoving, Supermove) — none localised, none in Slovak. That absence is both the opportunity and the proof the category is real.

**Lead sources.** azet.sk and zoznam.sk *sťahovanie*; 123dopyt.sk supplier catalogue; Google Maps by okres; **ČESMAD Slovakia** member list; **FEDEMAC** national-association members for the international segment; the EXTRA SŤAHOVANIE franchise branch list.

**Strongest objection → counter.** *"I need to see the flat to price it — a bot can't."* Concede immediately, because it is true. The agent does not price it; it **qualifies and books** it, and handles the ~70% of enquiries that are standard one-to-three-room moves at a fixed band. Your proof point is unusually strong: **your existing Trnava client.** Show the calculator, then show the same logic answering an enquiry at 22:00 on a Sunday.

**Buying channel.** **Direct**; secondary through the franchise network — one conversation, dozens of branches. Worth attempting early because it is cheap to try.

**Score: 7.4/10.** You hold an unfair advantage here — a live reference, a working rules engine, and the language. Marked down purely on ability to pay.

---

### N6 — Shading, pergola and conservatory installers

**Definition.** Firms that measure, source or manufacture, and install exterior shading (screens, exterior blinds, awnings), bioclimatic pergolas and glazed conservatories, with their own fitting crews. The Profirol model is representative: 22 staff, 8 salespeople each with a trained fitting crew [S].

**Count.** **300–600 in SK** [I], from azet/zoznam/daibau categories plus the dealer networks of Climax, Isotra, Renson and Somfy.

**Revenue.** €400,000–4M/yr [I]. Per job: interior blinds for a flat €400–1,200; exterior screens for a house €3,000–8,000; aluminium bioclimatic pergola €6,000–18,000; conservatory €15,000–45,000 [I].

**Top three pains, by annual cost**

1. **"Zameranie zdarma" as the default sales motion — ~€12,000/yr of burned selling capacity [I].** Free measurement is advertised by almost every firm in this trade [S], so a salesman drives 40 km to measure a €600 job. Three wasted surveys a week at ~2.5 h plus 40 km ≈ 7.5 h and €30 of fuel — €250/week — before counting the surveys he did not do instead.
2. **Quote turnaround — €10,000–20,000/yr of lost orders [I].** Configuring a pergola quote (dimensions, colour, motorisation, LED, side screens, wind class, anchoring) takes 45–90 minutes and happens in the evening after a day of fitting. Quotes go out three to seven days late into a market where the customer asked three firms.
3. **Peak seasonality — structural [I].** March to June brings 60%+ of the year's enquiries and is also when the crews are fully booked and nobody answers the phone.

**What the agent actually solves.** Pains 1 and 2.
*Workflow replaced:* enquiry → agent qualifies (product type, opening dimensions, house or flat, new build or retrofit, orientation, motorised or manual, budget band, postcode) → filters out jobs below the firm's minimum value and outside its drive radius → returns an indicative €/m² band from the firm's own price list → books a survey **only** for qualified jobs, with photos already collected.
*Where it fails and needs a human:* structural anchoring and wind-load class; anything on a listed building or needing a stavebné povolenie or ohlásenie; colour and fabric selection, because people want to touch samples; and the final measurement, which is always human and always on site.

**Task complexity: low-medium.** **Consequence of a wrong answer:** an indicative band 30% under the real price → a lost sale and a wasted survey. Money, not liability. Guardrail: deliberately wide bands with a stated ±, never a fixed figure.

**AI-readiness: 3/5.** They already run manufacturer configurators on their own sites, buy on daibau.sk and 123dopyt.sk, and run paid search — they think in cost-per-lead. Marked at 3 rather than 4 because the configurators have taught them "product pricing tool", not "agent".

**Incumbents and the gap.** Manufacturer configurators (Climax, Isotra, Renson, Somfy). These price a *product* for a *dealer*. They do not talk to an end customer and they do not qualify a lead.

**Lead sources.** **Manufacturer dealer/partner lists** (Climax SK, Isotra, Renson, Somfy) — public, and precisely the qualifying-firm list; daibau.sk supplier catalogue (the portal claims contact on ~8,000 vetted tradespeople [S]); azet.sk; the Coneco and Nábytok a bývanie fairs.

**Strongest objection → counter.** *"We don't give a price without seeing it — customers anchor on it."* They are already giving one, on the phone, worse and inconsistently. Offer a band wide enough to be honest plus a survey booking. Proof point: ask them to compare their own quote-to-order rate on quotes sent within 24 hours versus quotes sent after four days. Most can pull that from their own records in ten minutes, and the result always argues for you.

**Buying channel.** **Direct**, but the highest-leverage entry is **through a manufacturer or importer** (Climax SK, Isotra SK) who wants their dealers converting better: one integration deal, fifty dealers. Slower cycle, real multiplier — start direct, open the manufacturer conversation once you have three dealer references.

**Score: 7.1/10.**

---

### N7 — Coach charter operators (zájazdová autobusová doprava)

**Definition.** Operators with 2–25 coaches doing charter and occasional transport: school trips, corporate shuttles, weddings, ski and inbound tourism. **Not** the subsidised regional line operators (SAD, Arriva).

**Count.** azet.sk lists 486–488 entries under *autobusová doprava* [S — directory count, includes line operators]. Genuine charter operators: **150–250 in SK** [I].

**Revenue.** €300,000–5M/yr [I]. Per job: a day trip €400–900; a five-day tour €3,500–8,000; an airport shuttle contract €2,000–6,000/month [I].

**Top three pains, by annual cost**

1. **Quoting a charter — €18,000–30,000/yr of owner time, 70% of it wasted [I].** The calculation is entirely rule-based and entirely manual: km × rate + driver hours + rest-period requirements + tolls + parking + driver accommodation + the VAT treatment for cross-border. 20–40 quote requests a week in season at 15–25 minutes each is 8–15 h/week, mostly the owner, mostly in the evening. Conversion runs 20–30%, so most of that time produces nothing.
2. **Fleet availability collisions and the re-quoting they cause — 3–6 h/week [I].**
3. **Unanswered inbound English- and German-language enquiries — €10,000–25,000/yr [I].** School groups from Austria and Germany, tour operators from the UK, arriving at 03:00 CET.

**What the agent actually solves.** Pains 1 and 3.
*Workflow replaced:* enquiry in SK/CZ/DE/EN → agent collects origin, destination, dates, passenger count, luggage, whether the driver stays overnight, wheelchair access → checks fleet availability → computes the quote from the operator's own rate structure, including a driver-hours sanity check → returns a formal quote and holds the vehicle for 48 hours.
*Where it fails and needs a human:* **AETR / Regulation 561 driver hours and rest.** The agent may apply the rule to *flag* "this itinerary needs a second driver", but a human must sign it off — getting this wrong means an illegal journey, a fine, and in the worst case a tired driver, which is a safety matter, not a customer-service one. Also: cabotage and permit questions, and special-needs transport.

**Task complexity: low-medium — and this niche sits right at your cut-off.** It is acceptable *only* because the driver-hours check is a flag rather than a decision, with a mandatory human gate before any quote goes out on a multi-day itinerary. If you are not willing to build that gate properly, drop this niche.
**Consequence of a wrong answer:** a mis-quote the operator honours (€200–800), or a second driver discovered too late. Money, plus a genuine compliance edge — which is exactly why the gate is non-negotiable.

**AI-readiness: 3/5.** They already list on European charter marketplaces and several run English-language booking sites (Blaguss SK, Slovakia Bus Travel) [S]; international aggregators have trained the segment to expect instant online quotes.

**Incumbents and the gap.** European charter marketplaces (which take a commission and own the customer) and a handful of dispatch systems. No SK/CZ vertical quoting agent that works on the operator's *own* enquiries.

**Lead sources.** **ČESMAD Slovakia** member list; Ministry of Transport / JISCD licence registers (dopravné licencie — public); azet.sk and zoznam.sk; school-trip and incentive agencies as referrers.

**Strongest objection → counter.** *"Every charter is different, you can't automate the price."* Ask them to pull last month's quote requests and count how many were a single day inside 300 km. It will be around 70%. Those you automate; the remaining 30% still route to them — faster, and with every question already answered.

**Buying channel.** **Direct**; secondary through ČESMAD. **Export tier** — same engine, swap the rate structure and the language, sell into AT/DE/UK.

**Score: 7.0/10.**

---

### N8 — Driving schools registered in JISCD

**Definition.** Registered autoškoly running B/C/D/T courses with 1–8 instructors, operating inside the mandatory JISCD *Digitálna autoškola* system.

**Count.** **527 registered driving schools plus 129 branches** [S — JISCD register]. SKVZA, the chamber, has 240+ member schools [S]. This is the cleanest count on the entire list.

**Revenue.** €80,000–500,000/yr [I]. Per job: a B licence course €800–1,300 in 2026 [I], plus kondičné jazdy at €25–35/h.

**Top three pains, by annual cost**

1. **Course enquiry and enrolment admin — €8,000–15,000/yr [I].** The same eight questions forever: cena, kedy začína ďalší kurz, ako dlho to trvá, čo potrebujem (doklady, lekárska prehliadka), splátky, L17/AM at 17, koľko jázd je v cene. 6–12 h/week for the owner or a part-timer, concentrated in September and June.
2. **Lesson scheduling and no-shows — ~€14,000/yr [I].** Rescheduling lessons by phone and SMS across three instructors and forty active students is a part-time job in itself. A no-show is a dead 90-minute slot: at €30/h that is €45 gone. Forty students × two lessons/week × an 8% no-show rate = 6.4 dead slots/week.
3. **Documentation into JISCD — 4–8 h/month [I].** Course registrations, attendance, exam applications, all in strict state formats.

**What the agent actually solves.** Pain 1 in full; pain 2 substantially, through a confirm-and-reschedule loop with a hard cutoff rule. **Pain 3 it does not touch — leave JISCD alone.**
*Workflow replaced:* enquiry on the web form or Messenger → agent answers from the school's own course calendar and price list → collects the student's details and required documents → enrols them in the next course → then runs the lesson-confirmation loop: reminder at T-24h, reschedule offer if declined, escalation to the instructor if no reply.
*Where it fails and needs a human:* exam eligibility and failed-exam retry rules (regulated, and a wrong answer costs the student money and weeks); medical-fitness questions; anything about exam dates, which are set by the okresný dopravný inšpektorát and not by the school.

**Task complexity: low.** **Consequence of a wrong answer:** a student arrives on the wrong day or with the wrong document. Annoyance and a rebooking. No liability, nothing irreversible. This is the safest niche on the list.

**AI-readiness: 3/5.** Evidence: the sector was force-digitalised by JISCD in 2023–2025, with mandatory e-learning and state-run training sessions for owners and instructors across the country [S], and eAUTOŠKOLA.sk sells e-learning into it commercially [S]. Every owner has already survived an unwilling software adoption, so they are not afraid of software — but they have not chosen to buy any, which is a different muscle.

**Incumbents and the gap.** JISCD (state, mandatory, not a CRM), eAUTOŠKOLA e-learning, generic booking tools. **Nobody does enquiry answering or lesson scheduling for this trade.**

**Lead sources.** **jiscd.sk/registre/register-autoskol** — the complete public register with addresses, which is the entire niche in one page; SKVZA member list; the testynavodicak.sk comparator; regional Facebook groups.

**Strongest objection → counter.** *"€200/month is a third of a student — I can't justify it."* It is 1.5 students a year, and the no-show recovery alone covers it in month one. Proof point: their own no-show log, which they keep because instructors are paid by the hour.

**Buying channel.** **Direct**, or **via SKVZA**. Association endorsement is unusually powerful in this sector because the chamber already runs their JISCD training — they are the trusted software voice already.

**Score: 6.8/10.** A perfect list and the simplest possible task, held back by the weakest ability to pay on the page.

---

### N9 — Skip-hire, clearance and waste haulage operators

**Definition.** Regional operators renting 3–30 m³ roll-off containers to households and builders and doing house clearances, holding a waste-handling authorisation and reporting into ISOH. 2–15 staff, 2–12 vehicles.

**Count.** **250–450 in SK** [I]. Directory categories list a few hundred across regions but many entries are single-truck operators.

**Revenue.** €300,000–2M/yr [I]. Per job: a 7 m³ container including delivery, collection and disposal €120–350 [I — consistent with published rental rates of €2–8/day plus haulage and tipping [S]]; a full flat clearance €400–1,200 [I].

**Top three pains, by annual cost**

1. **Phone-bound quoting — ~€30,000/yr of gross margin [I].** The price is a pure lookup: container size × waste type (stavebný / zmiešaný / objemný / bio) × distance × days of hire × tonnage over the limit. The owner performs this lookup 20–40 times a day from the cab of a hook-loader. 25 calls/day at 4 minutes is ~8 h/week of his time — and 15–30% of calls go unanswered because he is operating machinery [I]. Eight missed calls a day × 20% that would have converted × €180 × 45% gross margin = €130/day.
2. **ISOH reporting — 3–6 h/month plus penalty exposure [I on hours, S on the obligation].** Electronic waste reporting has been mandatory since 1 January 2025, eID-authenticated through slovensko.sk, and the evidenčná vyhláška 366/2015 is replaced by 89/2024 from 1 June 2026 [S]. Getting catalogue codes and quantities right per customer per movement is clerical and error-prone.
3. **Wasted runs — €4,000–8,000/yr [I].** Container delivered, nowhere to put it, or no permit for the pavement (zabratie verejného priestranstva). A wasted run costs €60–90 of direct cost.

**What the agent actually solves.** Pain 1 outright and pain 3 by asking the access questions up front. Pain 2 is a **phase-two module** and it is the defensible one.
*Workflow replaced:* call, WhatsApp or web form → agent asks size, waste type, address, dates and access (kerbside or courtyard? do you need a permit?) → quotes from the operator's own table → confirms the slot against the vehicle calendar → sends the confirmation with the "what you may not put in it" list.
*Where it fails and needs a human:* **any load with suspected hazardous waste** — azbest, oils, refrigerators. Misclassification is a regulatory offence, not a customer-service problem, and this must be a hard escalation. Also: municipality-specific permit questions, and any post-collection weight dispute.

**Task complexity: low** for the quoting workflow; **medium** for the ISOH module, which is why it ships second and only to customers you already have.
**Consequence of a wrong answer:** wrong container size or price → a re-quote and an annoyed customer, or the operator eats €50–100 on a run. Cheap and reversible. The one genuine hazard is waste classification, hence the hard escalation.

**AI-readiness: 2/5 — the weakest on this list, and I am downgrading the niche for it.** Most operate a phone number and a one-page website. Some publish structured price lists online (odvezieme-odpad.sk, ekosluzby.sk, p-k.sk) [S], which is the tell that they already think in rules. **This niche requires market education — budget one extra sales call per prospect, and expect a longer explanation of what the thing even is.**

**Incumbents and the gap.** Waste-compliance software (EnviSys and similar) covers ISOH reporting but nothing customer-facing. No quoting or booking layer exists.

**Lead sources.** ISOH register of waste-handling subjects; okresné úrady, odbor starostlivosti o životné prostredie — public súhlasy na nakladanie s odpadom; azet.sk and zoznam.sk; a Google Maps sweep by okres for *prenájom kontajnerov*; APOH (Asociácia podnikateľov v odpadovom hospodárstve).

**Strongest objection → counter.** *"I know my prices, I don't need a computer to tell me."* Agree — it is not for him, it is for the calls he does not pick up. Then the demo that needs no software at all: ask him to open the recent-calls list on his own phone and count the missed ones from this week. That is the entire pitch.

**Buying channel.** **Direct.** Cash-in-hand decision by the owner, closable in one or two visits.

**Score: 6.5/10.** Reachability, simplicity and speed of decision are superb; AI-readiness is poor and each deal is small.

---

### N10 — Construction plant, small-mechanisation and formwork rental yards

**Definition.** Independent rental yards — **not** OEM dealers — renting excavators, access platforms, compactors, breakers, scaffolding and ceiling formwork to contractors and DIY customers. 3–25 staff.

**Count.** azet.sk lists 692 entries under *stavebná technika – prenájom* [S — directory count]. Real rental yards: **200–350 in SK** [I].

**Revenue.** €400,000–4M/yr [I]. Per job: day rates €35–180 per machine; a formwork set for a slab €600–2,500 for three weeks [I].

**Top three pains, by annual cost**

1. **"Máte to voľné na piatok?" — €15,000–25,000/yr of dispatcher time plus lost bookings [I].** Availability lookups by phone, all day, each requiring a check against a whiteboard or a spreadsheet. 20–40 calls/day at 3 minutes is 6–10 h/week. Missed calls go straight to the next yard — this trade has close to zero customer loyalty on availability.
2. **Utilisation — ~€44,000/yr for a five-point gain [I].** On a 40-machine fleet at 55% utilisation, five points is 40 × 365 × 0.05 × €60 = €43,800. This number matters because **utilisation is a metric every rental owner already tracks**, so it is a conversation they will have with you rather than one you have to start.
3. **Explaining the same six terms to every new customer — 3–5 h/week [I].** Zábezpeka, insurance, who pays for fuel, what happens if it breaks, operator-licence requirements, late-return charges.

**What the agent actually solves.** Pains 1 and 3, and it contributes to 2 through an overdue-return chasing loop.
*Workflow replaced:* enquiry → agent checks the live availability calendar → offers alternatives ("bager je obsadený, máme minibager alebo štvrtok") → quotes from the rate card → takes the reservation with deposit terms and the operator-licence requirement stated explicitly → runs escalating overdue reminders.
*Where it fails and needs a human:* **operator-licence verification** for platforms and telehandlers. A wrong answer here puts an unlicensed operator on a machine, which is a genuine safety and liability matter — so it must be a stated requirement and a human check, never an agent judgement. Also: damage assessment, and oversize-load transport.

**Task complexity: low** for availability and quoting.
**Consequence of a wrong answer:** a double-booked machine → an angry contractor and a scramble. Expensive in goodwill, cheap in money, fully reversible — **but only if the agent reads a real calendar rather than guessing.** See the blocker below.

**AI-readiness: 2.5/5.** Many now publish full rate cards online and a few take online bookings, but this remains a phone-and-diary culture. Needs education; downgraded accordingly.

**Incumbents and the gap.** Generic rental ERPs and a great deal of Excel. No SK/CZ vertical with an enquiry layer.

**Lead sources.** azet.sk, zoznam.sk and infoma.sk *Stavebné stroje a zariadenia*; 123dopyt.sk supplier catalogue; **ZSPS** (Zväz stavebných podnikateľov Slovenska); the Coneco exhibitor list; Google Maps by okres.

**Strongest objection → counter.** *"The calendar isn't in a system — it's on the wall."* **This is not an objection, it is a disqualifier.** With no machine-readable availability there is nothing for the agent to read. Either sell a two-week calendar-onboarding as part of the setup fee, or disqualify. **Screen for this on the first call** — it is the single question that decides whether the deal exists.

**Buying channel.** **Direct.**

**Score: 6.3/10.** Marked down for the calendar prerequisite and low AI-readiness, both of which are real and neither of which is cheap to fix.

---

## Ranked comparison

| # | Niche | Firms (SK) | Complexity | Wrong-answer cost | AI-ready | Annual bleed/firm | Rev/firm | Lead list quality | Channel | Score |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **PV / heat-pump installers (SIEA)** | 400–700 [I] | Low-med | Angry customer, refund | **4/5** | €60–70k [I] | €0.8–4M [I] | Public register | Direct | **9.0** |
| 2 | **Block managers (správcovia)** | 600–750 [I] | Low-med | Complaint to výbor | **4/5** | €27–49k [I] | €200–290k [I] | Public register + assoc. | Direct / assoc. | **8.0** |
| 3 | **Bookkeeping offices (chasing only)** | 800–1,500 [I] | **Low** | Re-send a document | **4/5** | €21–41k [I] | €80–800k [I] | Vendor partner lists | Direct / vendor | **7.8** |
| 4 | **Promo merchandise decorators** | 250–500 [I] | Low-med | €100–500 margin | **4/5** | €25–50k [I] | €0.3–3M [I] | PSI directory | Direct | **7.5** |
| 5 | **Removals (office/international)** | 120–200 [I] | Low-med | €50–200 re-quote | 3/5 | €18–22k [I] | €150k–1.5M [I] | Directories + ČESMAD | Direct / franchise | **7.4** |
| 6 | **Shading & pergola installers** | 300–600 [I] | Low-med | Lost sale + survey | 3/5 | €22–32k [I] | €0.4–4M [I] | Manufacturer dealer lists | Direct / manufacturer | **7.1** |
| 7 | **Coach charter operators** | 150–250 [I] | Low-med* | €200–800 + compliance edge | 3/5 | €31–61k [I] | €0.3–5M [I] | ČESMAD + licence register | Direct / assoc. | **7.0** |
| 8 | **Driving schools (JISCD)** | **527 + 129** [S] | **Low** | Wrong day, rebook | 3/5 | €22–29k [I] | €80–500k [I] | **Complete public register** | Direct / SKVZA | **6.8** |
| 9 | **Skip hire / waste haulage** | 250–450 [I] | Low | €50–100 wasted run | **2/5** | €34–38k [I] | €0.3–2M [I] | ISOH + okresné úrady | Direct | **6.5** |
| 10 | **Plant & formwork rental** | 200–350 [I] | Low | Double booking | **2.5/5** | €18–25k [I] | €0.4–4M [I] | Directories + ZSPS | Direct | **6.3** |

\* N7 sits at the complexity cut-off and is only acceptable with a mandatory human sign-off gate on driver-hours.

---

## Two niches I rejected despite them looking attractive

### Rejected: dental and aesthetic clinics

On paper this is the best niche on the page. Transaction values are high — implants €900–2,500, aligners €2,500–5,000 [I] — clinics are drowning in inbound enquiries, and **the AI conversation is already won**: DentMax, one of the main Slovak dental practice systems, markets "AI podpora" as a headline feature [S], alongside DenPro, MedLoq and Softmedic [S]. Criteria 3, 4 and 7 are all satisfied comfortably.

It fails on **criterion 2 and criterion 6, simultaneously**:

- **Wrong answers hurt patients.** Any triage response — "that can wait until Monday", "that's normal after an extraction" — is a clinical judgement. A delayed emergency is patient harm and a ÚDZS complaint, and no amount of disclaimer text moves that risk off you. You set the rule yourself: if the answer to "what happens when it gets it wrong" is *a patient is harmed*, the niche is out. It is out.
- **Health data is special-category data** under GDPR Article 9. That materially raises your build cost, your DPA obligations and your liability, for a product you are shipping solo.
- **The incumbents are already in the seat.** DentMax, DenPro and MedLoq ship booking today and are bolting AI onto it. You would be attacking a well-defended position with less data and no clinical credibility.

The honest counterfactual: a *strictly non-clinical* scope — appointment logistics, price lists, opening hours, insurance paperwork, and nothing else — is defensible. But policing that boundary is harder than in the accounting case, because patients ask clinical questions *inside* logistical ones, and one leak is a very bad day. Not worth it as a first niche for a solo operator.

### Rejected: estate agencies and mortgage brokers

Also superficially ideal: enormous transaction values, commission-based income, an obsessive existing focus on lead response time, and CRM adoption already universal.

Rejected on three grounds:

- **It is a generic category** of exactly the kind you excluded — "real estate" is not a niche, it is a sector, and every sub-slice of it has the same problems below.
- **Mortgage intermediation is regulated by NBS.** An incorrect statement about a rate, an affordability calculation or a product feature is a compliance event, not a service failure. That is a licensed-expertise boundary and it fails criterion 2.
- **The incumbent layer is dense and funded.** Every Slovak real-estate CRM already ships auto-response, and the English-language market has a dozen well-capitalised "AI SDR for real estate" products that will arrive here. There is no defensible domain nuance for you to own (criterion 8).

**A third, briefly:** recruitment agencies look perfect — huge repetitive CV-screening labour, fee-per-placement economics, high AI awareness. Skip them. Automated candidate screening sits squarely in the EU AI Act's high-risk category for employment and worker management, which brings conformity-assessment obligations no solo operator should take on, on top of ordinary discrimination liability.

---

## Recommendation: start with N1 — PV and heat-pump installers on SIEA contracts

Four reasons, in order of weight:

1. **The window is open right now.** Voucher issuance has been suspended since mid-2025; SIEA has confirmed a restart with a budget of **over €28M** and activation expected in **Q3 2026** [S] — this quarter. Installers are about to be buried in enquiries and they know it. You will never have a better cold-call opener than "the vouchers restart this quarter; how are you going to answer the phone?"
2. **There is a second, sharper wedge behind the first.** SIEA's own director general put the error rate on reimbursement applications at **~90%**, with 8,800+ applications backed up waiting for contractor corrections, against a **three-week** payout when the paperwork is right [S]. That is the most quantifiable bleed on this entire page, and it is sourced rather than inferred.
3. **The lead list is a public register.** The qualifying condition — a signed SIEA contract — is the *definition* of the niche and it is published.
4. **They can afford you.** €7,000–16,000 per job with an owner who signs.

### What v1 must do

1. Answer inbound enquiries **in Slovak**, 24/7, on the web form, e-mail and Messenger/WhatsApp, from the installer's own price list plus the published SIEA conditions.
2. Run the nine-question qualification and output a **structured record**: roof orientation and type, annual consumption, distribution area, ownership, existing heat source, ŤZP/low-income status, timeline, postcode, budget band.
3. Return an **indicative price band and an indicative subsidy figure** — always a range, always with "SIEA rozhoduje, toto je orientačný odhad", always with a named human to confirm.
4. **Book the site survey** into the owner's existing Google or Outlook calendar.
5. **Escalate hard** on: borderline eligibility, commercial *Zelená podnikom* enquiries, anything about voucher timing, anything angry.
6. Send the owner **one daily digest**: enquiries received, qualified, booked, escalated.
7. Disclose that it is an AI, in the first message, per the EU AI Act transparency requirement.

### What v1 can safely omit

- **The reimbursement document checker.** This is your moat and it is *not* your v1. Build it once five paying customers will hand you their rejected submissions as raw material — that is a corpus nobody else can assemble, and it is what makes the product hard to copy.
- **Voice and phone.** Text only. Voice triples the build and multiplies the failure modes.
- **CRM integration.** A daily e-mail digest and a Google Sheet is genuinely enough for a six-person installer. Do not build connectors nobody asked for.
- ERP, stock, project management, invoicing, post-install service scheduling. All out.
- **Multi-language.** Slovak only.
- **Any autonomous binding quote.** Ever, in v1.

### First ten companies to contact

**Read this caveat before you use the list.** These are real firms that surfaced in current search results as active PV/heat-pump installers, weighted toward western Slovakia so you can drive to them. I could **not** verify their SIEA contractor status or their headcount — the SIEA contractor list was unreachable from this environment. **Cross-check every name against the *zoznam zhotoviteľov* on zelenadomacnostiam.sk before calling**, and drop anyone under three staff or over thirty. Treat this as a starting list, not a vetted one.

| # | Firm | Region | Why |
|---|---|---|---|
| 1 | Obnova-domu.sk | Trnava | Local to you; PV + heat pumps + *Zelená podnikom* — already sells on subsidies |
| 2 | Vesystem s.r.o. | Dunajská Streda / Galanta / BA / TT | Multi-district turnkey PV — enquiry volume across four districts |
| 3 | Melmar | Západné Slovensko | PV + air-conditioning installer, drivable |
| 4 | EnergySolar.sk | SK-wide | Explicitly PV + heat pumps + RES, the exact profile |
| 5 | Smartsun s.r.o. | Bratislava | Publishes *Zelená domácnostiam* content — subsidy-led sales motion |
| 6 | TCH Space s.r.o. (teplochladno.sk) | SK-wide | Heat-pump specialist, actively publishing 2026 subsidy guidance |
| 7 | Solterm.sk | SK-wide | Turnkey solar design + install + service |
| 8 | Solartec.eu | SK-wide | Design, install, service and monitoring |
| 9 | EU-Power.sk | SK-wide | Subsidy-focused PV marketing — already competing on the voucher story |
| 10 | Vainex s.r.o. | SK-wide | Publishing current *Zelená domácnostiam / Zelená solidarita* status — unusually informed buyer |

Reserves if any of the above disqualify: SolarVision.sk, Majstri fotovoltaiky, KúrimLacno.sk, Solárne Slovensko, DomSnov.sk.

### The 30-day kill signals

Any **two** of these firing means the niche thesis is wrong and you should move to N2 rather than push harder:

1. **Fewer than 3 of the first 30 firms contacted agree to a 20-minute call.** The channel or the message is wrong — try the other one before concluding the niche is wrong.
2. **Fewer than half of those who do take the call can tell you their monthly enquiry count off the top of their head.** If they do not measure it, they will not buy on ROI, and you would be selling on feeling to people who buy on price.
3. **Nobody will give you two weeks of read-only inbox access for the shadow test.** Either the trust barrier is too high for a solo operator here, or the pain is not real enough to justify the discomfort. Both are fatal.
4. **The shadow test shows fewer than 15 unanswered enquiries per firm per month.** My €44,000 enquiry-triage estimate was inference, and this is the measurement that tests it. If the bleed is not there, walk away — do not talk yourself into it.
5. **None of the first ten mentions the SIEA paperwork unprompted** when you ask "čo vás na tom najviac žerie?" Your second wedge is imaginary and the niche loses most of its defensibility.

And the **signal you are looking for**, which is worth more than any of the above: somebody asks, unprompted, *"vie to skontrolovať aj žiadosti o preplatenie predtým, než ich pošlem?"* That is the v2 product pulling itself out of the market, and the moment you hear it twice, build it.

---

## Sources

- Eurostat — [20% of EU enterprises use AI technologies (2025)](https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20251211-2); [Digitalisation in Europe, 2025 edition](https://ec.europa.eu/eurostat/web/interactive-publications/digitalisation-2025)
- Slovak Business Agency — [Správa o stave malého a stredného podnikania 2024](https://www.sbagency.sk/wp-content/uploads/2026/02/Sprava-o-MSP-2024-na-web.pdf); [Stav malého a stredného podnikania](https://www.sbagency.sk/stav-maleho-a-stredneho-podnikania)
- SIEA / Zelená domácnostiam — [Nové poukážky budú vydané v roku 2026](https://www.siea.sk/nove-poukazky-v-projekte-zelena-domacnostiam-budu-vydane-v-roku-2026/); [Vyhnite sa najčastejším chybám v žiadostiach o preplatenie](https://zelenadomacnostiam.sk/vyhnite-sa-najcastejsim-chybam-v-ziadostiach-o-preplatenie-poukazok-v-zelenej-domacnostiam/); [Zoznam zhotoviteľov](https://zelenadomacnostiam.sk/zoznam-zhotovitelov/); [ASB.sk — vydávanie poukážok pozastavené](https://www.asb.sk/zelena-obnova/zelena-domacnostiam-pokracuje-na-jar-2026-vydavanim-poukazok); [SITA — preplácanie spomaľujú chyby v žiadostiach](https://sita.sk/venergetike/o-dotacie-na-zelene-zariadenia-je-stale-enormny-zaujem-preplacanie-poukazok-vsak-spomaluju-chyby-v-ziadostiach/)
- JISCD — [Register autoškôl](https://www.jiscd.sk/registre/register-autoskol/); [SKVZA](https://www.skvza.sk/); [eAUTOŠKOLA.sk — JISCD školenia](https://eautoskola.sk/aktualne-skolenie-k-pouzivaniu-jiscd-bude-6-6-v-banskej-bystrici/)
- MDV SR — [Správcovia bytových domov](https://www.mindop.sk/ministerstvo/bytova-politika-stavebnictvo-a-mestsky-rozvoj/bytova-politika/spravcovia-bytovych-domov); [Informácia o plnení úloh podľa zákona 246/2015 (PDF)](https://www.mindop.sk/fileadmin/documents/vystavba/bytovapolitika/sprava/info_246_2015.pdf); [Zákon 246/2015 Z. z.](https://www.slov-lex.sk/pravne-predpisy/SK/ZZ/2015/246/)
- ANASOFT — [DOMUS 12](https://www.anasoft.com/domus/sk/domus-12); [DOMUS X](https://www.anasoft.com/domus/sk/home/DOMUSX)
- ISOH — [isoh.gov.sk](https://www.isoh.gov.sk/uvod.html); [EnviSys — ISOH mení pravidlá od roku 2025](https://envisys.sk/odborne-clanky-odpady/ako-zvladnut-revoluciu-v-ohlasovani-odpadov-isoh-meni-pravidla-od-roku-2025/)
- Lead lists — [FinStat Premium](https://finstat.sk/premium); [123dopyt.sk — najväčší dopytový portál](https://www.123dopyt.sk/clanok/sme-najvaecsi-dopytovy-portal); [Daibau.sk — 8000 majstrov (ASB.sk)](https://www.asb.sk/stavebnictvo/daibau-sk-kontakt-na-8000-spolahlivych-majstrov); [azet.sk katalóg](https://www.azet.sk/katalog/stahovanie_1/); [zoznam.sk katalóg](https://www.zoznam.sk/)
- Speed-to-lead — [Harvard Business Review 2.24M-lead analysis, via Amplemarket](https://www.amplemarket.com/blog/how-to-win-deals-faster-speed-to-lead-statistics-you-need-to-know); [Velocify 391% figure, via Verse.ai](https://verse.ai/blog/speed-to-lead-statistics)
- SK AI vendor market — [slovensko.ai pre firmy](https://firmy.slovensko.ai/23405-2/); [Replai.sk](https://replai.sk/blog/slovensky-chatbot-pre-firmy.html); [chatbotnamieru.sk](https://www.chatbotnamieru.sk/); [VoxxBotics](https://www.voxxbotics.com/); [Artemina](https://www.artemina.sk/blog)
- Dental software (rejected niche) — [DentMax](https://www.dentmax.sk/); [DenPro](https://www.denpro.online/); [MedLoq](https://medloq.app/)
- Removals & trades — [EXTRA SŤAHOVANIE franchise](https://extra-stahovanie.sk/stahovacie-sluzby.html); [Profirol s.r.o.](https://www.profirol.sk/o-nas); [Trialexa — 200+ autoservisov](https://trialexa.com/)
