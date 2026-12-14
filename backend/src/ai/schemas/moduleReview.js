import { z } from 'zod';

/** Output contract for the module_outline_review route: a proposed rewrite of one module's outline text. */
export const moduleReviewSchema = z.object({
  summary: z.string().describe('Two sentences: what the learner will be able to do after this module'),
  objectives: z.array(z.string()).describe('Three to five, each starting with a verb'),
  concepts: z.array(
    z.object({
      id: z.string().optional().describe('Copy the id of an existing concept you keep; leave out for a new concept'),
      name: z.string(),
      description: z.string().describe('One sentence; quiz questions are written per concept'),
    }),
  ),
  changes: z.array(z.string()).describe('Short plain notes on what you changed and why (empty if nothing needed changing)'),
});
