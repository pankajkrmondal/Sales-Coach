import { z } from 'zod';

/** Output contract for the module_draft route: the outline and lesson plan of one new Sales module. */
export const moduleDraftSchema = z.object({
  summary: z.string().describe('Two sentences: what the learner will be able to do after this module'),
  objectives: z.array(z.string()).describe('Three to five, each starting with a verb'),
  concepts: z.array(z.object({ name: z.string(), description: z.string().describe('One sentence; quiz questions are written per concept') })),
  lessons: z
    .array(
      z.object({
        title: z.string(),
        focus: z.string().describe('What the lesson must cover, in one or two sentences'),
        source_urls: z.array(z.string()).describe('Pages from <available_pages> this lesson relies on; may be empty'),
      }),
    )
    .describe('Three to five lessons, in teaching order'),
});
