import { z } from 'zod';
import { OBJECTION_CATEGORIES } from './objectionLibrary.js';

/** Output contract for the sales_input_extract route: what a call or Q&A teaches the AI buyers. */
export const salesInputSchema = z.object({
  items: z.array(
    z.object({
      category: z.enum(OBJECTION_CATEGORIES),
      objection: z.string().describe("What the buyer said or asked, in a buyer's natural words, with personal details removed"),
      response: z.string().describe('A good answer: one to three sentences'),
      proof_point: z.string().describe('A supporting result or story from the material, or empty string'),
      competitor: z.string().describe('Competitor name for competitor objections, or empty string'),
      answer_from: z.enum(['material', 'improved']).describe('material: the answer given in the material was good; improved: it was weak or missing and you wrote a better one'),
    }),
  ),
});
