/** Access control error (403 Forbidden). */
export class AccessDenied extends Error {
  constructor(message = 'Access denied') {
    super(message);
    this.name = 'AccessDenied';
    this.statusCode = 403;
    this.isOperational = true;
  }
}
