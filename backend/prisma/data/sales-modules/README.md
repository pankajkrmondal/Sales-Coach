# Sales modules (hand-written)

Lessons and quiz questions for the Sales track of the MeraWork course (modules 16–20), written by hand
instead of by the AI course builder. Each file is one lesson. Edit them freely: run the loader again to
update the drafts in the course (only lessons that are not approved yet are overwritten).

## File format

File name: `<module>-<lesson>-<slug>.md`, for example `16-1-opening-the-call.md`.

```
---
module: 16
lesson: 1
title: Opening the call
---

The lesson text in Markdown (## headings, lists, > quoted talk tracks).

## Key points
- One short line per point (shown in the "Remember" box under the lesson)

## Quiz

### mcq · easy · M16-C1
The question.
- [ ] A wrong answer
- [x] The right answer
- [ ] Another wrong answer
> Why: one or two sentences shown after the learner answers.
```

- Question type: `mcq`, `scenario_mcq` or `true_false` (true/false questions use the options `True` and `False`).
- Difficulty: `easy`, `medium` or `hard`.
- The last part is the concept id from the module plan (`M16-C1` … `M16-C8`), which links the question to what it tests.
- Exactly one option is marked `[x]`.

## Loading into the course

From `backend/`:

```
node --env-file=.env.development scripts/load-sales-modules.mjs          # check only, writes nothing
node --env-file=.env.development scripts/load-sales-modules.mjs --write  # load as drafts
```

Lessons load as **draft** and questions as **checked**. A person still reviews them in the admin panel and
approves the module, which publishes it. Learners see nothing until then.

## Facts used

Only facts already taught in the approved MeraWork lessons (modules 1–13) are used, for example: the 14-day
free trial with all features and no card, the public price list, and First Fly Travel's reported 33% rise in
average daily active time (the only customer result with a number). No discounts are stated.
