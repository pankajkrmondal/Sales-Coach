/**
 * A fake database for unit tests of services that use the shared Prisma client directly.
 * Nothing ever reaches a real database, and the real client comes back when the test ends.
 *
 *   const db = fakeDb(t, {
 *     questions: [{ id: 'q1', module_id: 'm1', status: 'checked' }],   // rows: a small table in memory
 *     'programs.findFirst': { id: 'p1' },                              // one call: a value, or a function of its arguments
 *   });
 *   db.rows.questions              // the rows as they are now
 *   db.calls                       // ['programs.findFirst', ...], in order
 *   db.args('users.findMany')[0]   // the arguments of the first call
 *
 * A table that the test did not prepare is empty. `select` and `include` are ignored: a row comes back whole,
 * with the relations that the test put in it.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import prisma from '../../config/database.js';

const TABLES = Prisma.dmmf.datamodel.models.map((m) => m.name);
const RAW = ['$queryRaw', '$queryRawUnsafe', '$executeRaw', '$executeRawUnsafe'];

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
const plain = (v) => (v instanceof Date ? v.getTime() : v ?? null);
const OPS = {
  equals: (v, x) => plain(v) === plain(x),
  not: (v, x) => (isPlain(x) ? !fits(v, x) : plain(v) !== plain(x)),
  in: (v, list) => list.includes(v),
  notIn: (v, list) => !list.includes(v),
  gte: (v, x) => v !== null && v !== undefined && plain(v) >= plain(x),
  gt: (v, x) => v !== null && v !== undefined && plain(v) > plain(x),
  lte: (v, x) => v !== null && v !== undefined && plain(v) <= plain(x),
  lt: (v, x) => v !== null && v !== undefined && plain(v) < plain(x),
  contains: (v, x) => String(v ?? '').toLowerCase().includes(String(x).toLowerCase()),
  has: (v, x) => (v || []).includes(x),
  some: (v, w) => (v || []).some((r) => matches(r, w)),
  none: (v, w) => !(v || []).some((r) => matches(r, w)),
  every: (v, w) => (v || []).every((r) => matches(r, w)),
};

/** One field against its condition: a value, operators, a JSON path, or a related row. */
function fits(value, cond) {
  if (!isPlain(cond)) return plain(value) === plain(cond);
  const { path, mode, ...ops } = cond;
  if (path) {
    const inner = path.reduce((v, k) => v?.[k], value);
    return inner !== undefined && fits(inner, ops); // as in PostgreSQL: a path that is not there never matches
  }
  const keys = Object.keys(ops).filter((k) => ops[k] !== undefined);
  if (keys.every((k) => k in OPS)) return keys.every((k) => OPS[k](value, ops[k]));
  return isPlain(value) && matches(value, cond);
}

/** A row against a Prisma `where`. */
export function matches(row, where = {}) {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return [cond].flat().every((w) => matches(row, w));
    if (key === 'OR') return cond.some((w) => matches(row, w));
    if (key === 'NOT') return ![cond].flat().some((w) => matches(row, w));
    // A compound key, e.g. user_id_lesson_id: { user_id, lesson_id }
    if (!(key in row) && isPlain(cond) && Object.keys(cond).join('_') === key) return matches(row, cond);
    return fits(row[key], cond);
  });
}

function applied(row, data) {
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    row[k] = isPlain(v) && 'increment' in v ? (row[k] || 0) + v.increment : v;
  }
  return row;
}

function sorted(rows, orderBy) {
  const keys = [orderBy || []].flat().flatMap((o) => Object.entries(o));
  return [...rows].sort((a, b) => {
    for (const [k, dir] of keys) {
      const [x, y] = [plain(a[k]), plain(b[k])];
      if (x !== y) return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    }
    return 0;
  });
}

const notFound = () => Object.assign(new Error('No record was found.'), { code: 'P2025' });

function memoryTable(rows) {
  const list = ({ where, orderBy, distinct, skip = 0, take } = {}) => {
    let out = sorted(rows.filter((r) => matches(r, where)), orderBy);
    if (distinct) out = out.filter((r, i) => out.findIndex((o) => distinct.every((k) => plain(o[k]) === plain(r[k]))) === i);
    return out.slice(skip, take === undefined ? undefined : skip + take).map((r) => ({ ...r }));
  };
  const one = (args) => list(args)[0] ?? null;
  const must = (args) => {
    const row = one(args);
    if (!row) throw notFound();
    return row;
  };
  const create = ({ data }) => {
    const row = { id: randomUUID(), created_at: new Date(), ...data };
    rows.push(row);
    return { ...row };
  };
  const update = ({ where, data }) => {
    const row = rows.find((r) => matches(r, where));
    if (!row) throw notFound();
    return { ...applied(row, data) };
  };
  return {
    findMany: list,
    findFirst: one,
    findUnique: one,
    findFirstOrThrow: must,
    findUniqueOrThrow: must,
    count: ({ where } = {}) => rows.filter((r) => matches(r, where)).length,
    groupBy: ({ by, where, _count, _sum, _max, _min }) => {
      const groups = new Map();
      for (const r of rows.filter((x) => matches(x, where))) {
        const key = JSON.stringify(by.map((k) => r[k]));
        groups.set(key, [...(groups.get(key) || []), r]);
      }
      const edge = (members, pick, k) => members.map((m) => m[k]).filter((v) => v !== null && v !== undefined).reduce((a, b) => (a === null || pick(b, a) ? b : a), null);
      return [...groups.values()].map((members) => ({
        ...Object.fromEntries(by.map((k) => [k, members[0][k]])),
        ...(_count ? { _count: { _all: members.length } } : {}),
        ...(_sum ? { _sum: Object.fromEntries(Object.keys(_sum).map((k) => [k, members.reduce((n, m) => n + Number(m[k] || 0), 0)])) } : {}),
        ...(_max ? { _max: Object.fromEntries(Object.keys(_max).map((k) => [k, edge(members, (a, b) => a > b, k)])) } : {}),
        ...(_min ? { _min: Object.fromEntries(Object.keys(_min).map((k) => [k, edge(members, (a, b) => a < b, k)])) } : {}),
      }));
    },
    create,
    createMany: ({ data }) => ({ count: data.map((d) => create({ data: d })).length }),
    update,
    updateMany: ({ where, data }) => ({ count: rows.filter((r) => matches(r, where)).map((r) => applied(r, data)).length }),
    upsert: ({ where, create: data, update: change }) => (one({ where }) ? update({ where, data: change }) : create({ data })),
    delete: ({ where }) => {
      const row = must({ where });
      rows.splice(rows.findIndex((r) => r.id === row.id), 1);
      return row;
    },
    deleteMany: ({ where } = {}) => {
      const before = rows.length;
      const keep = rows.filter((r) => !matches(r, where));
      rows.splice(0, rows.length, ...keep);
      return { count: before - keep.length };
    },
  };
}

export function fakeDb(t, answers = {}) {
  const calls = [];
  const seen = {};
  const rows = {};
  const tables = {};
  for (const name of TABLES) {
    rows[name] = Array.isArray(answers[name]) ? answers[name] : [];
    tables[name] = memoryTable(rows[name]);
  }
  const answer = (key, args, otherwise) => {
    calls.push(key);
    (seen[key] ||= []).push(args.length > 1 ? args : args[0]);
    if (!(key in answers)) return otherwise(...args);
    return typeof answers[key] === 'function' ? answers[key](...args) : answers[key];
  };
  const real = {};
  for (const name of TABLES) {
    real[name] = prisma[name];
    prisma[name] = new Proxy({}, {
      get: (_, op) => async (...args) => answer(`${name}.${String(op)}`, args, tables[name][op] || (() => ({ _sum: {}, _count: {}, _min: {}, _max: {} }))),
    });
  }
  for (const name of RAW) {
    real[name] = prisma[name];
    prisma[name] = async (...args) => answer(name, args, () => (name.startsWith('$query') ? [] : 0));
  }
  real.$transaction = prisma.$transaction;
  prisma.$transaction = async (work) => (typeof work === 'function' ? work(prisma) : Promise.all(work));
  t.after(() => Object.assign(prisma, real));
  return { calls, rows, args: (key) => seen[key] || [] };
}
