# AAPNA AI – TrainIQ (Sales Coach): what we agreed so far

Taken from the design canvas "Sales Coach design: existing vs proposed" on 15 Dec 2026. Images are in `images/`.

> **Note (15 Dec, copied into V2):** the `images/` folder was not copied into the repo, so the image links below do not open here. The boards themselves are on the design canvas "Sales Coach design: existing vs proposed" (claude.ai artifact; ask Harish for the link). The clickable prototype is at `/prototype` in development and staging builds (`frontend/src/prototype/`). Super Admin work is tracked in [super-admin/](./super-admin/README.md).

## 1. What the product is

- A training app: an AI builds a course from a product's website and documents. Learners study it, practise with AI buyers and earn a certificate.
- It works for any product and any company. MeraWork is the first live case.
- Roles in Phase 1: Super Admin, Company Admin, and User (learner). Sales Manager and Product Manager stay in Beta.
- Ground rule: nothing that works today breaks. The new screens use the same data. Another developer is working on the learn module, so the learner side is agreed with them before any of it is built.

## 2. Status: what is decided and what is still open

| Area | Status |
|---|---|
| Phase 1 screens (admin flow, learner screens) | Approved 11 Dec |
| Look: closer to mera.work (design v2) | Proposed 14 Dec, for approval |
| Three stages: Learning → Practise → Certification | Proposed 14 Dec, for approval |
| Learning tracks, pilot = Product knowledge × Sales | Proposed 14 Dec, for approval |
| Where tracks show for the learner | Decided 14 Dec: option A, groups inside Learn. Sachin confirmed it in the 15 Dec scrum (§11) |
| Role play page (Practise) | Sachin asked for changes in the 15 Dec scrum (§11.2). Not on the canvas yet |
| Prototype | Nothing built yet (Harish, 15 Dec). Some boards still say "In the prototype since 14 Dec". That label is wrong and needs correcting on the canvas. |

## 3. The look (design v2)

![The look](images/01-V2Look.png)

- Brand: MeraWork violet `#4F2FB8` to `#6B4DE6`, plum `#120E35` for titles, graphite `#5B5773` for second text, hairline `#E5E1F3`, mist `#F3F0FF`.
- Each stage has its own colour: Learning violet, Practise blue to cyan, Certification amber, Done/Certified green.
- Type: Poppins for titles, Inter for everything else, six sizes. One word per page title may use the blue-to-cyan highlight.
- Patterns:
  - Icon tiles and spaced uppercase labels.
  - One dark band per screen, for "do this next".
  - Standalone links end in an arrow ("See all →").
  - Pill buttons and status pills in plain words.
  - Calm motion: cards lift 2 px on hover, and nothing moves when the device asks for reduced motion.
- Name lockup: "AAPNA AI" over "TrainIQ", with an IQ monogram. Open: Harish asked for a better logo. Before the name is final it needs a trademark check, because a training company called Trainiq already exists.

## 4. Three stages and the rules

![Three stages](images/02-V2Stages.png)

| Stage | Finished when (defaults) | Then |
|---|---|---|
| 1. Learning | Every live module's quiz is passed at 80% | Practise opens |
| 2. Practise | Readiness from practice calls reaches 80%, plus an optional minimum number of calls (none by default) | Certification opens |
| 3. Certification | 1 certification call passed at 80% or more | Certificate issued straight away |

- The three stage boxes appear on Home only. Other pages show just the stage name above the title.
- A module's quiz appears only after its lessons are done (decided 11 Dec).
- Changing the rules never takes a finished stage away. A module that goes live later does not lock Practise or Certification again.
- "My progress" leaves the menu, which becomes Home, Learn, Practise, Certification. Its parts move to those pages.
- Real app: today the certification call opens straight after the course. Making it wait for 80% readiness is a small backend change, to agree with the learn-module developer first.

## 5. Learner screens

**Home, in Learning:** the next-step band, the three stage boxes, your course with quiz scores, this week, and the certificate to aim for.
![Home](images/03-V2Home.png)

**Learn:** the lesson with a course panel showing best quiz score and tries per module. Practise and Certification show as locked.
![Learn](images/04-V2Learn.png)

**Practise (stage 2):** a readiness ring with the 80% target, six scored skills (amber under target), a recommended buyer, other buyers, and your calls with the change from the call before.
![Practise](images/05-V2Practise.png)

**Certification (stage 3, new page):** what is done, the certification buyer, the rules, the certificate to earn, and the two lowest skills to work on before the call.
![Certification](images/06-V2Certification.png)

**Certified:** the certificate with Download PDF and a check link, plus the learner's record. Practise stays open.
![Certified](images/07-V2Certified.png)

Also decided:
- "Create your own buyer" is hidden for go-live (waiting for Sachin).
- On phones the screens stack and the menu moves to the top. Phone mock-ups come after approval.

## 6. Admin screens

**Admin home:** what needs your action, where each product stands, learners by stage, and AI cost (Super Admin only). A Company Admin sees the same page for their own company, without AI cost.
![Admin home](images/08-V2AdminHome.png)

**Certification rules (Super Admin):** grouped by stage, with the optional "Minimum practice calls". Company Admins see them read-only.
![Rules](images/09-V2Rules.png)

**The four-step product flow (approved 11 Dec), plus upkeep:**

1. **Add:** name, website and documents.
   ![Add](images/10-AdminAdd.png)
2. **Build:** the AI drafts the course plan. Once the plan is approved, the build carries on by itself, within the AI budget cap.
   ![Build](images/11-AdminBuild.png)
3. **Review:** one checklist, and a module is approved in one click. Questions the automatic check flags stay out of the quiz until fixed. A module goes live only with its quiz approved.
   ![Review](images/12-AdminReview.png)
4. **Go live:** set the rules, choose who learns it, and invite them. This replaces today's "Published".
   ![Go live](images/13-AdminGoLive.png)
5. **Keep it up to date:** your own edits and website or document changes come back as proposed updates. Learners keep the live text until you approve.
   ![Update](images/14-AdminUpdate.png)

## 7. Learning tracks: the pilot (31 Dec)

![Pilot scope](images/15-TStart.png)

- Every product has two tracks, Product knowledge and Sales. Today's modules move across and nothing is lost.
- Sales is required: Practise opens only when every quiz in both tracks is passed.
- The Super Admin edits, adds, reorders and approves Sales modules, using today's Review and Update screens.
- Learners see no change: Learn shows two groups (option A).
- Practise stays one role play for both tracks. Product knowledge is one of the six scored skills.

![Product page with two tracks](images/16-TProductTracks.png)
![Where tracks show for the learner](images/17-TLearner.png)

**Later (January and after), not in the pilot:**
- The track library and "New track"
- Templates
- Other track kinds: support, onboarding, partners, internal
- Tracks by team
- Customers and partners as learners

## 8. Prototype demo script (build list)

![Demo script](images/18-TDemoScript.png)

**Pilot, steps 1 to 7:**
1. Super Admin → Products → MeraWork: the product page shows the two tracks.
2. Open Sales.
3. Edit a module → Review → Approve.
4. Add a module. The AI draft is pre-made demo data.
5. Move a module up or down.
6. Learner → Learn: two groups.
7. Practise stays locked until every quiz in both tracks is passed.

**Beta, steps 8 to 10:** Add a track; From a template; Tracks list, Add product, track settings, tracks by team.

**Demo data:**
- The MeraWork product with both tracks
- 1 draft Sales module
- 1 learner part-way through
- 1 template

## 9. Open questions

1. The track name: Track, Course, Learning path or Program?
2. May a Company Admin give tracks to their own teams?
3. Does Product knowledge get its own certificate?
4. Where does general sales content come from: your playbook, a template or the AI? For MeraWork this is partly answered: the sales team's call transcripts (§11.3).
5. A better logo, and a trademark check on "TrainIQ".
6. Where the prototype code lives, and who builds steps 1 to 7. The build window on the canvas ends 17 Dec.

## 10. Risks

- The canvas labels say parts are "in the prototype" but nothing is built. Fix this before anyone demos from the canvas.
- Two days to 17 Dec is tight, and the learner side needs the learn-module developer's agreement first.
- The real app drafts from sources per product, not per module, so step 4 needs backend work later.

## 11. Daily scrum, 15 Dec 2026: what we understood

- **Source:** `Sales Coach Daily Scrum - 15-12-26.docx`, the Teams transcript (23 minutes).
- **On the call:** Sachin Tangoria, Harish Mopuri, Rohit Gupta and Pankaj Kumar Mondal. No update from Pankaj is in the transcript.
- **How to read this section:** much of the call was in Hindi, and the automatic transcript is rough. This is our reading of the call, not a word-for-word record. Points marked *(unclear)* need checking with the person who said them.

### 11.1 Learning tracks (Harish showed them, Sachin agreed)

- **Learner side: option A.** Learn groups Product knowledge, then Sales. Then come Practise and Certification. Sachin: "I think option A is good."
- **Practise:** one role play covers both tracks for now. It can be split later into a product role play and a sales role play if needed.
- **Buyers are set up by the admin,** for example a CHRO, the CEO of a 100-person company or the CEO of a 1,000-person company. Learners practise with the buyers the admin set up.
- **The direction:** tracks are set per company, and we configure all of it. For example:
  - Company A gets Product knowledge and Sales.
  - Company B gets Product knowledge and Customer support.
  - Company C gets only Customer onboarding.
- **The pilot this month:** only Product knowledge and Sales, for MeraWork. Sachin agreed.

### 11.2 Role play: Rohit's demo and Sachin's changes

**What Rohit showed** (the improved role play):
- The learner picks a level: easy, realistic or tough.
- The buyer's concerns and questions show automatically, including the ones the learner missed.
- An "Interest" indicator (neutral, hard bargainer and so on) changes as the chat goes on.
- A call stops after 16 questions for now.

**Changes Sachin asked for.**

*Before the chat: a full-screen intro*
1. Clicking a buyer first opens a full-screen pop-up, not the chat.
2. The pop-up shows:
   - a picture of the buyer (to be generated);
   - their name and role, for example "Anjali Roy, CEO and co-founder";
   - a short "about them";
   - the existing "You are meeting…" text.
3. It also gives the learner the objective and the goal: keep the buyer's mood up, or turn the mood meter green. A picture of the meter in green could show the target.
4. The button says "Start conversation with *name*", not "chat".

*The chat page*

5. The chat takes the full width. The side box with the buyer's details goes.
6. Above the chat, one line shows the buyer's photo, name and title, with a "More" link for the details.
7. The call stage (Discovery → Pitch → Objection → Close) moves out of the chat. It sits on one horizontal bar under the breadcrumb (Dashboard / Role play / *name*).
8. "Interest" becomes a **mood meter**. The exact word is still open.
   - It is bigger and full scale. It is what the salesperson is trying to turn green.
   - It changes live as the talk goes on, so the buyer feels human.
9. **Concerns:**
   - A concern pops up near the top, by End chat, as soon as the buyer raises it in reply to the learner's message.
   - The pop-up only shows the buyer's mood and concern. It does not tell the learner what to say.
   - All concerns are also listed at the bottom (1, 2, 3…). A concern drops off the list once the learner has answered it.
10. **No typing in real use,** because a typed answer can be copied and pasted. Rohit keeps typing for testing for now. Voice comes next.
11. **Call length:** today it is 16 questions. A time limit such as 5 minutes is the other option. This is to be decided later, possibly with both offered as a setting.

*The role play landing page (Practice by role)*

12. Each buyer card shows a picture, so the learner sees at a glance who they will talk to (what the CEO looks like, what the CFO looks like).
13. "Practice by role" goes to the top, and readiness and everything else go below. Readiness is the score of the last session, so it starts at 0.
14. "Other buyers" is removed, because it confuses.
15. "Build a more specific buyer" is not for learners and comes off the learner page.
16. Certification: Sachin first said it makes no sense on this page, then agreed it can stay. *(unclear: where exactly it stays.)* A certificate is made only after the conversation is complete.
17. After a call, the summary and score show as they do today.

### 11.3 Where the sales content comes from

- **The source:** MeraWork's sales team keeps call recordings, chats and transcripts in a third-party tool. Rohit heard this from Ravi earlier. We can pull the data through the tool's API.
- **Transcripts, not recordings:** a recording would need an AI to transcribe it first, which costs more.
- **How it is used:** the transcripts and the buyers' questions feed the AI buyer. Chat comes first; audio and video calls come later.
- **Follow-up:** Harish asks the MeraWork sales team where this data is and how to get access, so it can go into the pipeline. Sachin also asked Rohit to follow up by email, and Rohit said his talk with them was long ago. *(unclear: who owns the follow-up.)*

### 11.4 What this changes in this document

- **§2 and §7:** option A is now confirmed by Sachin as well.
- **§5 Practise:**
  - The board shows "other buyers", and Sachin wants that removed.
  - He also wants buyer photos on the cards, and the intro and chat changes in §11.2.
  - None of this is on the canvas or in the prototype yet.
- **§5, "Create your own buyer" hidden for go-live:** this matches Sachin's point that "Build a more specific buyer" is not for learners.
- **§9, question 4:** answered for MeraWork (the sales team's call transcripts). Still open for other companies.
- **New open questions:**
  - the word for the mood meter;
  - a question limit or a time limit for each call;
  - how and where buyer pictures are made;
  - who designs and builds the role play changes (Rohit demoed them);
  - whether the 21 Dec demo needs voice, or chat is enough.

### 11.5 Actions from the scrum

| Who | What |
|---|---|
| Rohit | Role play changes 1–16 in §11.2 |
| Harish | Ask the MeraWork sales team about the call-transcript tool and API access |
| Sachin and the team | Choose the mood meter word, and a question limit or a time limit |
