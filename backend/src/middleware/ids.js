import AppError from '../utils/AppError.js';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Route parameters that hold the id of a database row. Not here, because they are no such ids: code (certificate),
 * jobId (queue), step (setup step), topicId (a topic of the sales content).
 */
const ID_PARAMS = [
  'id', 'attemptId', 'certificateId', 'lessonId', 'moduleId', 'orgId', 'productId', 'programId', 'sessionId', 'sourceId', 'teamId', 'userId',
];

/** A malformed id in an address is 404 for every route of this router; the database would refuse it with an error (500). */
export function checkIds(router) {
  for (const name of ID_PARAMS) {
    router.param(name, (req, res, next, id) => next(UUID.test(id) ? undefined : new AppError('Not found.', 404)));
  }
}
