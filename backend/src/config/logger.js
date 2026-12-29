import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { maskPersonal } from '../utils/personal.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read env directly: this module can load before config/index.js
const NODE_ENV = process.env.NODE_ENV || 'development';
const LOG_LEVEL = process.env.LOG_LEVEL || (NODE_ENV === 'production' ? 'info' : 'debug');
const LOG_DIR = process.env.LOG_DIR || path.resolve(__dirname, '../../logs');

if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

// An email inside a web address: "%40" is the "@"
const ENCODED_EMAIL = /(?<![\w.+%-])(?:[\w.+-]|%[\da-f]{2})+%40[\w-]+\.[\w.-]+/gi;
// UUIDs and long hashes: their digits can look like a phone number
const IDS = /(?<![\da-f])[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?![\da-f])|\b[\da-f]{24,}\b/gi;
const maskText = (s) => maskPersonal(s.replace(ENCODED_EMAIL, '[email]'), { email: '[email]', phone: '[phone]', keep: IDS });

/** A masked copy of any value; the caller's own data does not change. `above` holds the objects around it. */
function masked(value, above = []) {
  if (typeof value === 'string') return maskText(value);
  if (value === null || typeof value !== 'object') return value;
  if (above.includes(value)) return '[circular]';
  const inside = [...above, value];
  if (Array.isArray(value)) return value.map((v) => masked(v, inside));
  if (typeof value.toJSON === 'function') return masked(value.toJSON(), inside); // dates, database decimals
  // The text and stack of an error are not in its entries
  const entries = Object.entries(value instanceof Error ? { message: value.message, stack: value.stack, ...value } : value);
  return Object.fromEntries(entries.map(([k, v]) => [maskText(k), masked(v, inside)]));
}

/** Masks emails and phone numbers in the message and in every field, so logs never hold personal data. */
const maskFormat = winston.format((info) => {
  const { level, ...rest } = info instanceof Error ? { message: info.message, stack: info.stack, ...info } : info;
  // `level` and winston's own symbols are what the next formats and the transports look for
  const symbols = Object.fromEntries(Object.getOwnPropertySymbols(info).map((s) => [s, info[s]]));
  return { ...masked(rest), ...symbols, level };
});

const devFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} ${level}: ${message}${metaStr}`;
  }),
);

const jsonFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const logger = winston.createLogger({
  level: LOG_LEVEL,
  levels: { error: 0, warn: 1, info: 2, http: 3, debug: 4 },
  format: maskFormat(),
  transports: [
    new winston.transports.Console({ format: NODE_ENV === 'production' ? jsonFormat : devFormat }),
    new winston.transports.File({
      filename: path.join(LOG_DIR, 'error.log'),
      level: 'error',
      format: jsonFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(LOG_DIR, 'combined.log'),
      format: jsonFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
  exitOnError: false,
});

winston.addColors({ error: 'red', warn: 'yellow', info: 'green', http: 'magenta', debug: 'cyan' });

/** Morgan's line for one request. The commas keep status, size and time from looking like one phone number. */
export const requestLine = (tokens, req, res) => `${tokens.method(req, res)} ${tokens.url(req, res)}, ${tokens.status(req, res) ?? '-'}, `
  + `${tokens.res(req, res, 'content-length') ?? '-'} bytes, ${tokens['response-time'](req, res) ?? '-'} ms`;

/** Morgan stream adapter: HTTP request lines go to the "http" level. */
export const morganStream = {
  write: (message) => logger.http(message.trim()),
};

export default logger;
