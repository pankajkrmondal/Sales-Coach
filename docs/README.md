# Developer Notes

The project plan is outside the repository in `E:\MeraWork-Sales-Coach\Road-Map`:

| Doc | Use it for |
| :--- | :--- |
| 09 | Master build plan: stack, data design, AI tiers and prices, gateway rules, step-by-step phases |
| 11 | Dec 1 decisions: website as source, segmentation, daily sync, program types, 14-module curriculum |
| 10 | All answered decisions (pass mark, personas, sign-up, SuperAdmin reviewers) |
| 08 | API endpoints, AI output contracts, prompt outlines, eval plan, go-live checklist |
| 06 | Sprint dates and the cut order if time runs short |

Put technical decision records and how-to notes for developers in this folder.

## In this folder

| File | Use it for |
| :--- | :--- |
| [super-admin/README.md](./super-admin/README.md) | The Super Admin rebuild to the TrainIQ design: status, approach, one-feature-per-chat workflow, Heads-up log |
| [super-admin/FEATURES.md](./super-admin/FEATURES.md) | The Super Admin feature backlog and the status of each feature |
| [WORK_LOG.md](./WORK_LOG.md) | One entry per change, newest first: what, why, how it was tested, commit |
| [Sales-Coach-Design-Summary.md](./Sales-Coach-Design-Summary.md) | What was agreed on the design canvas (design v2, three stages, learning tracks) and the 15 Dec scrum |

End-to-end checks: `cd frontend; npm run test:e2e` (Playwright, specs in `frontend/e2e/`). The Phase 1 clickable prototype is at `/prototype` in development and staging builds.
