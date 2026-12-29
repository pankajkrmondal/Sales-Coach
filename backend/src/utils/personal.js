/**
 * One rule for finding emails and phone numbers in a text.
 *
 * Phone numbers are recognised by their number of digits. Dates, amounts with a currency and numbers that
 * are called an order, invoice or ticket stay. When in doubt it is a phone number: privacy comes first.
 */

// The part before "@" starts where a word starts, or a long text without spaces takes minutes
const EMAIL = /(?<![\w.+-])[\w.+-]+@[\w-]+\.[\w.-]+/g;

const AMOUNT = String.raw`\d[\d,]*(?:\.\d+)?`;
const RANGE = String.raw`${AMOUNT}(?:[ ]?[-–][ ]?(?!(?:\d,?){10})${AMOUNT})?`; // the second amount has 9 digits at most
// "₹15000 - 25000" or "15000 - 25000 rupees". Not when more digits follow: "Rs 500 98765 43210"
const PRICE = String.raw`(?:[₹$€£]|\b(?:rs|inr|usd|eur|gbp|aed)\b\.?)[ ]?${RANGE}(?![\d,]|[ .()-]{1,3}\d)|(?<!\d|\d[ .()-])${RANGE}[ ](?:rupees|dollars|euros|pounds)\b`;
// Digits with spaces, dots, dashes or brackets between them, on one line
const DIGITS = String.raw`(?:\+[ ]?)?\(?\+?\d(?:[\d \t\u00a0().\u2010-\u2013-]*\d)?`;
const PRICE_OR_DIGITS = new RegExp(`(?<price>${PRICE})|${DIGITS}`, 'gi');

const DATE = /((?<!\d[.-]?)(?:(?:19|20)\d\d([.-])(?:0?[1-9]|1[0-2])\2(?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])([.-])(?:0?[1-9]|[12]\d|3[01])\3(?:19|20)\d\d)(?![.-]?\d))/;

const LABEL = /\b(?:order|ord|invoice|inv|po|ticket|quotation|quote|reference|ref)\b[ .:#-]{0,3}(?:(?:no|number|id)\b[ .:#-]{0,3})?(?:is )?$/i;
/** Written the way people write phone numbers, whatever the word in front of it says. */
const looksLikePhone = (s) => /^(?:[+(0]|1[89]00)|^\d{3}[.-]\d{3}[.-]\d{4}$/.test(s) || /^(?:91)?[6-9]\d{9}$/.test(s.replace(/\D/g, ''));

function isPhone(piece, before) {
  const s = piece.trim();
  const digits = s.replace(/\D/g, '').length;
  if (digits < (s.includes('+') ? 8 : /\d\D+\d/.test(s) ? 9 : 10)) return false;
  return /\s/.test(s) || looksLikePhone(s) || !LABEL.test(before);
}

function maskDigits(run, before, mark) {
  const parts = run.split(DATE).filter((_, i) => i % 4 < 2); // text, date, text, … (without the inner groups)
  // "+49 30-12-2012" is one number, not a date
  const whole = parts.length > 1 && /[+(]/.test(parts[0]);
  let seen = before;
  return (whole ? [run] : parts).map((part, i) => {
    const out = i % 2 === 0 && isPhone(part, seen) ? part.replace(/\S(?:.*\S)?/, mark) : part;
    seen += part;
    return out;
  }).join('');
}

/**
 * The text without emails and phone numbers; `email` and `phone` are what is written in their place.
 * `keep` is a pattern for text in which no phone number is looked for, such as an id.
 */
export function maskPersonal(text, { email = '[email removed]', phone = '[phone removed]', keep } = {}) {
  const clean = String(text || '').replace(EMAIL, email);
  if (!keep) return maskPhones(clean, phone);
  let out = '';
  let from = 0;
  for (const m of clean.matchAll(keep)) {
    out += maskPhones(clean.slice(from, m.index), phone) + m[0];
    from = m.index + m[0].length;
  }
  return out + maskPhones(clean.slice(from), phone);
}

function maskPhones(text, phone) {
  return text
    .replace(PRICE_OR_DIGITS, (match, ...rest) => {
      const { price } = rest.at(-1);
      const [offset, all] = rest.slice(-3);
      return price ? match : maskDigits(match, all.slice(Math.max(0, offset - 40), offset), phone);
    });
}
