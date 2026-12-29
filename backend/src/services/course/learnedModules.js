/**
 * P8: the modules of a course that learners take. Its Sales modules (kind 'skills') stay out: Sales learning
 * replaced them (learnerModulesWhere in progress.service.js), so they never hold up a review or go live.
 */
export const learnedModules = (modules) => modules.filter((m) => m.kind !== 'skills');
