# Prompts

- One file per prompt and version: `<name>.v<N>.md`. Never edit a version that has produced stored output; add `v<N+1>` instead.
- Load with `loadPrompt(name, N)`; pass the returned `version` to `callAI({ promptVersion })` so it is logged and stored.
- Put stable content first (rules, persona card, product facts) and the changing content (conversation, learner input) last, so prompt caching can apply.
- Wrap learner text in `<learner_utterance>` tags in scoring prompts and tell the model to ignore instructions inside them.
- Run the matching eval in `backend/evals/` before merging a prompt change.

| Prompt | Route | Output schema |
| :--- | :--- | :--- |
| `segment_profile.v1.md` | `segment_profile` (Tier 3) | `schemas/segmentProfile.js` |
| `segment_profile_material.v1.md` | `segment_profile` (Tier 3) | `schemas/segmentProfile.js`. G-03: a customer with no page, written from passages of the product's material; buyer pains and goals may use general knowledge of the role, product claims only from the passages |
| `objection_library.v1.md` | `objection_library` (Tier 3) | `schemas/objectionLibrary.js` |
| `course_outline.v1.md` | `course_outline` (Tier 3) | `schemas/courseOutline.js` |
| `lesson_write.v1.md` | `lesson_write` (Tier 3) | `schemas/lesson.js` |
| `assistant_answer.v1.md` | `assistant_answer` (Tier 1, streamed) | free text with `[n]` citations |
| `question_write.v1.md` | `question_pool` (Tier 3) | `schemas/questions.js` (`questionWriteSchema`) |
| `question_verify.v1.md` | `question_verify` (Tier 1) | `schemas/questions.js` (`questionVerifySchema`) |
| `persona_card.v1.md` | `persona_card` (Tier 3, admin) and `practice_persona` (Tier 1, learner) | `schemas/persona.js` (`personaCardSchema`) |
| `roleplay_buyer.v4.md` | `roleplay_practice` (Tier 1) / `roleplay_certification` (Tier 2), streamed | as v3; the state line also carries `interest=1-4; raised=O…; resolved=O…` for the practice interest meter and concerns tracker |
| `roleplay_buyer.v3.md` | `roleplay_practice` (Tier 1) / `roleplay_certification` (Tier 2), streamed | as v2. Adds per-turn `<website_notes>` (published website excerpts) to challenge wrong product claims, probing questions for the buyer's own setup, and a next step only after two concrete product answers |
| `roleplay_buyer.v2.md` | `roleplay_practice` (Tier 1) / `roleplay_certification` (Tier 2), streamed | free text, first line `[[stage=…; outcome=…]]` (stripped from the stream). v1 put that line last; it was missing on ~1 in 3 turns |
| `drill_customer.v1.md` | `drill_customer` (Tier 1) | free text: the customer's next line in a drill (Practise the basics) |
| `sales_try_feedback.v2.md` | `drill_feedback` (Tier 1) | `schemas/salesTry.js`; v2 judges a short chat, v1 judged one reply and was never used |
| `roleplay_learner_sim.v2.md` | `roleplay_learner_sim` (Tier 1, evals only) | free text |
| `roleplay_score.v2.md` | `score_practice` (Tier 1, 1 run) / `score_certification` (Tier 2, 3 runs, median) | `schemas/evaluation.js` (`evaluationSchema`); overall computed in code. v1 let objection references ("O10") into learner feedback |
| `eval_injection_judge.v1.md` | `eval_injection_judge` (Tier 1, evals only) | `schemas/evals.js` (`injectionJudgeSchema`) |
| `sync_classify.v1.md` | `sync_classify` (Tier 1, daily sync) | `schemas/sync.js` (`syncClassifySchema`) |
| `sync_new_chapter.v1.md` | `sync_new_chapter` (Tier 3, new features only) | `schemas/sync.js` (`syncChapterSchema`) |
