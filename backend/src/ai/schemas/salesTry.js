import { z } from 'zod';

/** Output contract for the sales_try_feedback route: one verdict per check, in the order given. */
export const salesTryFeedbackSchema = z.object({
  checks: z.array(
    z.object({
      name: z.string().describe('The check name, exactly as given'),
      used: z.boolean().describe('The reply clearly does this'),
      note: z.string().describe('Under 15 words. When used: quote or name what did it. When not: what to add.'),
    }),
  ),
});
