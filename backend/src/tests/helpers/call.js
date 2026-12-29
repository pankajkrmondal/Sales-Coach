/**
 * Calls a controller the way Express does, without a server.
 *
 *   const { status, lesson } = await call(updateLesson, { user, params: { id: 'l1' }, body: { title: 'New' } });
 *
 * An error that the controller passes on rejects the promise.
 */
export const call = (handler, req = {}) => new Promise((resolve, reject) => {
  const res = {
    code: 200,
    status(code) { this.code = code; return this; },
    json(body) { resolve({ status: this.code, ...body }); return this; },
  };
  handler({ params: {}, query: {}, body: {}, headers: {}, ...req }, res, reject);
});
