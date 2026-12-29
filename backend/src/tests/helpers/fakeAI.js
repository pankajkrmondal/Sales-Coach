/**
 * A fake AI provider for unit tests: no real key, no network, no cost.
 * Import it before anything else: the key is read once, when the configuration loads.
 *
 *   const ai = fakeAI(t, (request) => ({ verdicts: [] }));     // the model's answer: JSON, or a text
 *   fakeAI(t, () => new Response('no credit', { status: 402 }));  // the provider refuses
 *   ai.requests[0].body.messages                                // what was sent
 */
process.env.SC_OPENROUTER_API_KEY = 'test-key';
process.env.SC_GEMINI_API_KEY = 'test-key';

export function fakeAI(t, answer) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const request = { url: String(url), body: init.body ? JSON.parse(init.body) : null };
    requests.push(request);
    const out = await answer(request);
    if (out instanceof Response) return out;
    const content = typeof out === 'string' ? out : JSON.stringify(out);
    return Response.json({
      model: request.body?.model,
      choices: [{ finish_reason: 'stop', message: { content } }],
      usage: { prompt_tokens: 100, completion_tokens: 50, cost: 0.001 },
    });
  });
  return { requests };
}
