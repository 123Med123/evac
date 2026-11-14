# Friend C: Research and ideas pack (no paid tools needed)

You do not need any subscription for this. Use only free things: a web browser, Google, Google Scholar, Wikipedia, free ChatGPT or Gemini (for brainstorming and summaries only, always check the facts yourself), a phone camera, Google Docs/Sheets, and your own thinking. Your work will go straight into our judge pitch, the Devpost page and our roadmap, so **accuracy and sources matter more than volume**.

## About the project (read first, 10 minutes)
**Evac** is a 3D flood-evacuation game that builds the player's real neighbourhood from OpenStreetMap, floods it using real terrain, makes them pack a go-bag, drive out, rescue a neighbour, and gives them a printable evacuation plan. Live: https://evac-xi.vercel.app (open it, play Practice valley once in Easy mode and once in Standard mode before you start).
Judges asked for: (1) an accessibility twist so a 60-year-old can play (we built **Easy mode**), (2) it runs locally with no internet, (3) a high-score calculation with a database (**Supabase**), (4) logins that save progress, (5) a better-looking start page.
Your job: make the team **smarter and better prepared** by researching facts, people, competitors and ideas.

## How to deliver
- One Google Doc or Markdown file per task, named exactly like the task (`R1-competitors.md`, ...). Put all files in a folder called `FriendC-Research` and zip it, or share the folder link with Medhansh.
- Every fact needs a **source link** and the **date you read it**. If you are not sure, write "unverified". Never invent a statistic or a quote.
- Write in plain English, short sentences, no jargon. Tables are welcome.
- Send finished tasks one at a time (do not wait for the end). Tell Medhansh when you finish each one.
- Time budget: about 8 to 10 hours in total. Do them in order. If you run out of time, stop at the end of any task.

---------------------------------------------------------------------
## R1. Competitor and similar-project research (1.5 hours)  -> `R1-competitors.md`
Find **12 existing games, apps or tools** about disaster or flood preparedness, evacuation, or "serious games" (examples to start from: FEMA apps and games, Red Cross apps, "Stop Disasters!" by UN, "Floodplain" style games, NDMA India resources, any school or museum simulation, evacuation drills in VR). For each, fill this table row: name, who made it, link, target audience, what it teaches, platform (web/mobile/VR/print), free or paid, works offline?, accessibility features (large text? voice? simple controls?), best idea we could learn from, weakness we beat.
Finish with a one-paragraph answer: **"What does Evac do that none of them do?"** (be honest; if the answer is small, say so.)

## R2. Who are the users? Older adults and technology (1.5 hours)  -> `R2-older-adults.md`
Find **8 reliable sources** (Pew Research, AARP, WHO, NIA, university studies, Age UK, government pages) about: how older adults (60+) use computers and phones, what barriers they report (small text, speed, fear of breaking things, passwords, double-clicks, flashing screens), how they learn games, and how well they do in emergencies (evacuation difficulties, mobility, hearing, vision). Write for each source: link, date, 3 key findings (in your own words), and **one concrete design rule** it suggests for Evac. Then a final list: **"10 design rules for a senior-friendly game"**, each tied to its source.

## R3. Accessibility standards in plain English (1 hour)  -> `R3-standards.md`
Read the summary pages (not the full documents) for **WCAG 2.2 (level AA)**, the **Game Accessibility Guidelines** (gameaccessibilityguidelines.com), and **Microsoft's Xbox Accessibility Guidelines**. Pick the **20 requirements most relevant to a driving game for older adults** (text size, contrast, no timers, remappable or simple controls, captions for sounds, no flashing, keyboard only, focus visible, reading level...). For each: one-line plain explanation, the official number (like WCAG 1.4.3), how a judge could check it in 30 seconds, and a column "Does Evac do this today? (open the live game and check yourself: yes / partly / no)". Be honest in the last column, it is the most valuable part.

## R4. Flood safety facts, checked (1.5 hours)  -> `R4-flood-facts.md`
Collect **40 short facts** about flood safety and evacuation, each ONE sentence, each with an **official source** (NWS "Turn Around Don't Drown", FEMA, Ready.gov, Red Cross, NDMA India, WHO, UK Environment Agency). Cover: depth of water vs danger to cars and people, what to pack, when to leave, shelters, pets, medicines, power and electricity, what to do with children and elderly, after the flood. Mark each fact **global / US / India / UK**. Add a column "reading grade level (rough)". We will show these on the loading screen, so no scary or graphic wording. Also list **5 common myths** (e.g. "my car can drive through shallow water") with the correct fact and source.

## R5. Real flood events for our towns (1 hour)  -> `R5-real-events.md`
The game has 7 towns: Ellicott City (Maryland, 2016 and 2018 floods), Hoboken (New Jersey, Hurricane Sandy 2012), Johnstown (Pennsylvania, 1889 and 1977 floods), Hyderabad (Hussain Sagar and Musi river, 2020 floods), Chennai (Velachery, 2015 floods), Mumbai (Mithi river, 2005 floods). For each find: date of the real flood, how high the water rose, how many people were affected or died (official figure), what warned or failed to warn people, and **one human story or lesson** from a reputable news source or report. Keep it factual and respectful. Give 2 links per town. This goes on the town cards and in the Devpost story.

## R6. Free data we could use next (1.5 hours)  -> `R6-data-sources.md`
List **15 free, legal data sources** that could improve Evac: live river gauges (USGS, India WRIS), rainfall (Open-Meteo, NASA GPM), flood maps (FEMA flood map service, Global Flood Database), elevation (Mapzen/AWS terrain, SRTM), buildings and roads (OpenStreetMap, Overture Maps), shelters and hospitals (OSM, government lists), alerts (NWS alerts API, India SACHET). For each: what it gives, the URL, an example URL that returns data, the licence, whether it needs a key, how often it updates, the limit per day, whether it works for India and the US, and your rating (1 to 5) of how useful and how easy. Finish with your **top 3 recommendations** and why.

## R7. Idea lab: 40 ideas to improve the game and project (1.5 hours)  -> `R7-ideas.md`
Brainstorm (alone, then with free ChatGPT for more, but keep only ideas YOU believe in) **40 ideas** in these groups, 5 each: (a) making Easy mode even better for seniors, (b) family play (grandchild plus grandparent), (c) schools and classrooms, (d) community and neighbourhood drills, (e) real-time alerts and weather link, (f) offline and low-end computers, (g) languages and local culture, (h) rewards and scores that are fair and not stressful. For each idea: one line what it is, who benefits, effort (S/M/L), risk, and a **1 to 5 score for "judges would love it"**. Then pick your **top 5** and write 5 sentences each on how it would work and what we would need.

## R8. Hackathon and prize research (1 hour)  -> `R8-hackathons.md`
Look at the OakHacks 2026 page and Devpost: find the **judging criteria**, the prize categories, the rules (team size, AI use, what must be original), deadlines and demo format. List every rule we must follow. Then look at **5 past winning projects** from Devpost in the same area (education, accessibility, disaster) and write: what they did, why they probably won, what we can copy in our presentation (not their idea). Output a **checklist of 15 things to have ready for submission** with who does each.

## R9. Questions the judges will ask, and honest answers (1 hour)  -> `R9-judge-questions.md`
Write **40 hard questions** a technical judge, an accessibility expert, a teacher, and a disaster-management official might ask (e.g. "How do you know the flood simulation is accurate?", "Why not use real flood maps?", "Is a game the right way to teach evacuation?", "What happens to my data?", "Who is this NOT for?", "How would you measure that it works?"). For each, write a **2 to 3 sentence honest draft answer** using facts you found in R1 to R6. Mark the ones where we do not have a good answer yet in **red** ("needs work") and suggest what to do.

## R10. How would we prove it works? A small evaluation plan (1 hour)  -> `R10-evaluation.md`
Design a simple study Evac could run after the hackathon: who to recruit, how many, what to measure (can they name an evacuation route before and after? time to pack the essentials? confidence 1 to 5?), a **10-question survey** (plain wording, includes a few questions on feeling safe to play), a consent paragraph, an observation sheet, and how to analyse (just averages and quotes are fine). Keep it ethical: no collecting names, ask permission, allow people to stop. Compare with two published examples of serious-game evaluations (link them).

## R11. Local partners and where this could go (45 minutes)  -> `R11-partners.md`
List **15 real organisations** that could use or support Evac: disaster agencies (NDMA India, FEMA, state disaster authorities), NGOs (Red Cross/Red Crescent, GOONJ, SEEDS India), senior organisations (AARP, HelpAge India, Age UK), schools programmes, city offices (Hyderabad, Chennai, Mumbai, Ellicott City, Hoboken), accessibility groups. For each: what they do, a public contact page link (not private emails), why they would care, what we would ask them for (feedback, testers, a quote). Mark the 5 most realistic.

## R12. Writing: tell the story (1.5 hours)  -> `R12-story.md`
Using what you learned, write three versions of our project story: (1) **30-second elevator pitch** (spoken, about 75 words), (2) **90-second demo narration**, (3) a **300-word "why we built it" paragraph** for Devpost starting from a real flood story from R5. Then write 5 possible **titles/taglines** and your favourite. Rules: honest, no hype words ("revolutionary", "game-changing"), no claims we cannot prove, mention that AI helped build it.

---------------------------------------------------------------------
## Stretch tasks (only if you finish everything)
- **S1 Glossary:** 30 words used in the game (shelter, go-bag, flood peak, evacuation order, floodplain...) with a one-sentence plain meaning and a picture idea.
- **S2 Print kit:** an outline for a one-page family emergency plan template (what to write: contacts, meeting place, medicines) based on Ready.gov, rewritten in simple words.
- **S3 Hindi/Telugu check:** if you speak either, read our translated screen text (Medhansh will send `hi.json` or `te.json`) and mark any sentence that sounds odd, wrong or unsafe. This is very valuable.
- **S4 Interview 3 older relatives (15 minutes each, with permission):** "What would you do if there was a flood warning tonight?" Write down what they say without correcting them. Anonymous notes only.
- **S5 Competitor teardown:** pick the best game from R1 and list 10 specific screens or interactions you would copy the feeling of.

## Rules
- Do not copy whole paragraphs from websites: summarise in your own words and link the source.
- Do not put private information (full names, phone numbers, emails of real people) in any file.
- Free ChatGPT or Gemini is allowed for brainstorming and rewriting, but every fact must be checked against the real source. If a link does not open, do not use it.
- If a task is unclear, make a sensible choice, write the choice at the top of your file, and keep going. Ask Medhansh only when you are blocked.
- Be honest about gaps. "We could not find a source" is a useful answer.
