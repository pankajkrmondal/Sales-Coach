/**
 * Errors of the AI layer. `message` is what a person may read, wherever it ends up: an API answer, a stream, the
 * status of a build, a scorecard. What really happened is in `detail`, for the log only.
 */

/** Shown for every failure of a provider: a refused key, used-up credit, too many calls, down. */
export const AI_UNAVAILABLE = 'The AI is not available right now. Please try again in a few minutes.';

/** Shown when the AI answered, but not in a form the app can use. */
export const AI_BAD_ANSWER = 'The AI gave an answer that could not be used. Please try again.';

/** The technical text of an error, for logs and command-line scripts. */
export const errorDetail = (err) => err?.detail || err?.message || String(err);

/** Provider (HTTP) failure. retryable = 408, 429 or 5xx, or a network/timeout error. */
export class ProviderError extends Error {
  constructor(detail, { status = 0, body = '' } = {}) {
    super(AI_UNAVAILABLE);
    this.name = 'ProviderError';
    this.detail = detail;
    this.status = status; // the provider's answer; ours is statusCode (a provider's 401 must not sign people out)
    this.body = body;
    this.retryable = status === 0 || status === 408 || status === 429 || status >= 500;
    this.statusCode = 503;
    this.isOperational = true;
  }
}

/** The model output failed JSON parsing or schema validation, or was cut off. */
export class InvalidOutputError extends Error {
  constructor(detail) {
    super(AI_BAD_ANSWER);
    this.name = 'InvalidOutputError';
    this.detail = detail;
    this.statusCode = 503;
    this.isOperational = true;
  }
}

/** The model declined to answer. Never retried on another model. */
export class RefusedError extends Error {
  constructor(message = 'The AI declined this request.') {
    super(message);
    this.name = 'RefusedError';
    this.statusCode = 422;
    this.isOperational = true;
  }
}

const LIMIT_REACHED = {
  day: 'AI features are paused for today because the spending limit was reached. Please try again tomorrow.',
  month: 'AI features are paused until the 1st of next month, because this month\'s spending limit was reached.',
};

/** A spending cap was reached. Shown to users as a friendly message. */
export class BudgetExceededError extends Error {
  /** The daily or the monthly limit. */
  static reached(period) {
    return new BudgetExceededError(LIMIT_REACHED[period]);
  }

  constructor(message = LIMIT_REACHED.day) {
    super(message);
    this.name = 'BudgetExceededError';
    this.statusCode = 503;
    this.isOperational = true;
  }
}
