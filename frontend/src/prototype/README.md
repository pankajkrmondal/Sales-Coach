# Phase 1 prototype: AAPNA AI TrainIQ

A clickable prototype of the Phase 1 screens for the Super Admin, the Company Admin and the User. Open `/prototype` on the dev server (`npm run dev`, then http://localhost:5174/prototype) or on a staging build. It is not part of production builds.

- **Example data only.** It never calls the API. The data is kept in this browser (localStorage). Use "Start over" in the Prototype chip (bottom right) to reset it.
- **Shared data, a role per tab.** Open two tabs, sign in as the Super Admin in one and the User in the other, and watch an approval reach the learner. The chip switches the role of the current tab.
- **Four stages (Design v2, 14 Dec 2026; Sales training added 17 Dec).** Product learning (called Learning before), Sales training, Practise, Certification; each opens only when the one before it is finished. Asha starts in Product learning. "Asha's stage" in the chip sets her example progress to any stage (or Certified), so each stage can be shown without working through the course. "Product learning" in the chip can be unticked to show a learner who already knows the product: they have three stages and start with Sales training. Both are logged.
- **Sales training (learner side, 17 Dec 2026).** Sales basics has five topics, each with four steps: Learn it, See it, Try it and a quiz (80% to pass). Topics and steps open in order. Calling and Emails are read-only Beta pages that never block Practise. All text is example text in `salesData.js`, shaped as tracks with topics, because admins will add and set up Sales training through Tracks later. Feedback on a reply looks for a few words; no AI is called. The approved images are in `docs/sales-training-design/` (they still say "Learn").
- **Learning tracks (agreed 14 Dec 2026).** Every product, not only MeraWork, has two tracks: Product knowledge (Learning only) and Sales (Learning, Practise, Certification; opens after Product knowledge). Each module has a `track`. On a product's page the Super Admin opens a track from the strip under the step tracker. In the Sales track they can add a module (drafted by the AI, or written by hand with AI help) and move modules up or down; a new module goes to Review first. Since 17 Dec, Product learning shows learners the Product knowledge track only; the Sales track's modules are not shown to learners until the Tracks discussion decides where they go. Modules keep one number across the product, and moving one keeps each learner's progress with it (`renumber` in `store.jsx`). The track library, templates and assignment by team come in January.
- **Everything is logged.** Every action goes to the Activity log (Super Admin, left menu), and every AI step to its AI calls tab.
- **The look comes from the approved design boards** ("Sales Coach design: existing vs proposed"), screen by screen. The one deliberate difference is the name: AAPNA AI TrainIQ here, "Sales Coach" on the boards.

## Files

| File | What it holds |
|---|---|
| `PrototypeApp.jsx` | Fonts, routes and the role guard for each page |
| `ProtoShell.jsx` | Side menu for each role, the learner-preview band, refusal page |
| `ProtoChip.jsx` | The floating Prototype chip: role switch, Asha's stage, the Product learning switch and Start over. Not part of the app's design |
| `store.jsx` | The shared state: every action, what it changes and what it logs |
| `selectors.js` | Course progress, the stages (`stagesFor`, `stageOf`), Sales training (`salesView`), learning tracks (`productTracks`, `trackOf`, `trackLook`), the learner's next step, product status, "Needs your action" |
| `data.js` | Example companies, people, products, lessons, quizzes and AI buyers; `PRODUCT_NAME`; the pilot tracks (`pilotTracks`, `TRACK_PURPOSES`) |
| `salesData.js` | Sales training: categories, the five example topics with their quizzes, the Beta pages, and the word check behind the feedback (`checkReply`) |
| `tq.css` | The boards' look as building blocks (`tq-` classes), scoped to `.tq` on `<body>` |
| `theme.js` | Ant Design tokens, used only for pop-ups (Modal, confirm, message) |
| `ui.jsx`, `icons.jsx` | Shared pieces (pill, card, tile, bar, step tracker, field) and the boards' icons |
| `pages/` | One file per screen; `pages/product/` holds the product page views (and the rules form's preview, `RulesPreview.jsx`, and the learning tracks view and strip, `TracksView.jsx`), `pages/learner/` the learner screens: Home, Lesson, Quiz, Sales training (`SalesTraining`, `SalesTopic`, `SalesSteps`, `SalesBeta`, `SalesParts`), Practise, Certification, plus `QuizParts.jsx` (screens both quizzes share), `StageBoxes.jsx` (the stage boxes on Home), `LockedStage.jsx` (what a locked stage shows) and `CallRoom.jsx` (practice and certification calls). "My progress" was removed in Design v2; its old link opens Home |

Screens use native controls (`select`, `input`, `table`, `details`) so the markup matches the boards. Poppins and Inter ship with the prototype through `@fontsource`; Google Fonts is not used.

Nothing outside this folder depends on it except one route in `App.jsx` (and one condition in `services/api.js` that keeps `/prototype` from redirecting to `/login`). Delete the folder, that route and that condition to remove it.
