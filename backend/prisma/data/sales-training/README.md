# Sales training content

> **Out of date since G-02 (note of 28 Dec 2026).** The app reads `merawork.js` and `default.js`, not the `.md`
> files described below, and `check-sales-training.mjs` is retired. The unit tests check the content.

The learner's **Sales training** stage (stage 2 of 4, between Learning and Practise) reads
its content from these files through the API `GET /learn/programs/:programId/sales`.
Later the same API can read from a database or another service; the pages do not change.

Each folder is one product. The folder is used for a course when `_track.md` names the
course's product (`product: MeraWork`; spaces and capitals are ignored). A course with no
folder has no Sales training stage, and its learners see three stages instead of four.

Check the files after an edit:

```
cd backend
node scripts/check-sales-training.mjs
```

The backend re-reads a file as soon as it changes; no restart is needed.

## Folder layout

```
sales-training/
  merawork/
    _track.md                         the track: title, pass mark, product
    basics/01-....md … 05-....md      Sales basics topics, in file-name order
    more/calling.md, more/emails.md   "More ways to sell" previews (Beta, optional)
```

## _track.md

```
---
product: MeraWork
title: Sales basics
pass_mark: 80
---
```

## A topic (basics/NN-name.md)

Every topic has four steps: **Learn it**, **See it**, **Try it** and **Quiz**.

```
---
key: answering-an-objection          unique, used in the address
title: Answering an objection
summary: Use the four steps out loud.   one line under the title in lists
learned: Answer an objection in four steps   shown under "What you learned"
learn_minutes: 4
see_minutes: 2
try_minutes: 3
---

# Learn it

Markdown text of the lesson.

## Key points
- One line each, three to five points.

# See it

title: the customer already has something      shown as "See it: …"
intro: Read what the customer says, then compare the two replies.
customer: Operations head
says: We already track time in spreadsheets.

## Good reply
The reply, as said out loud.
> Why: Why it works.

## Poor reply
The reply.
> Why: Why it does not work.

## Note
One line under the two replies (Markdown).

# Try it

title: the price is too high
intro: Pick the reply you would give, or write your own.
customer: Finance head
says: It is too expensive for us.

## Checks
- Listen | You showed you heard them. | Start by showing you heard them.
  (name | text when the reply does it | text when it should be added)

## Options
- I understand. What are you comparing the price with?
  > Uses: Listen, Ask
  > Why: optional line shown with the feedback
- I can give you a discount if you sign today.
  > Uses: none
  > Why: A discount nobody asked for lowers the value.

## Model reply
The reply shown after feedback.

# Quiz

### The question?
- [ ] a wrong option
- [x] the right option (exactly one)
- [ ] a wrong option
> Why: Why the right option is right.
```

A written reply ("Write my own") is checked by AI against the topic's **Checks**. The options
are checked from the `Uses` lines, with no AI.

## A "More ways to sell" preview (more/name.md)

```
---
key: calling
title: Calling
summary: What to say on a sales call, from hello to the next step.
format: call                  call (a conversation) or email
tags: Opening, Discovery, Objections, Closing
---

# Opening the call
summary: Say who you are and why you are calling.

## Example
Salesperson: Hello, this is Asha from MeraWork. …
Customer: Two minutes is fine. What is it about?

## Why it works
- Asks for time first | The customer agrees to talk.
```

For `format: email` the example starts with `To:` and `Subject:` lines, then a blank line and the body.

## Rules for the text

- Plain words, short sentences. Say "customer", not "prospect".
- Only true facts about the product: no discount amounts, no invented customer results.
- Use `Asha` as the salesperson's name in examples; customers are named by role.
