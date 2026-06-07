import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data.json');

const TABLES = {
  resources: [],
  members: [],
  point_packages: [],
  bookings: [],
  bills: [],
  bill_items: [],
  announcements: [],
  events: [],
  event_registrations: [],
  visitors: []
};

let store = loadStore();
let autoInc = {};

function loadStore() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8');
      const parsed = JSON.parse(raw);
      return { ...TABLES, ...parsed };
    }
  } catch (e) { console.warn('Load db failed:', e.message); }
  return JSON.parse(JSON.stringify(TABLES));
}

function saveStore() {
  try { fs.writeFileSync(dbPath, JSON.stringify(store, null, 2)); } catch (e) { console.warn('Save db failed:', e.message); }
}

function nextId(table) {
  if (!autoInc[table]) {
    const max = store[table].reduce((m, r) => Math.max(m, r.id || 0), 0);
    autoInc[table] = max + 1;
  }
  return autoInc[table]++;
}

class Statement {
  constructor(sql) { this.sql = sql.trim(); }
  all(...args) { return this.run(args).rows || []; }
  get(...args) { return this.all(...args)[0]; }
  run(...args) {
    const flat = args.flat();
    const parts = this.sql.split('?');
    let built = '';
    for (let i = 0; i < parts.length - 1; i++) {
      const v = flat[i];
      built += parts[i] + (typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : (v === null || v === undefined ? 'NULL' : String(v)));
    }
    built += parts[parts.length - 1];
    return execute(built);
  }
}

function execute(sql) {
  const upper = sql.toUpperCase().trim();
  if (upper.startsWith('SELECT')) return { rows: runSelect(sql), changes: 0 };
  if (upper.startsWith('INSERT')) {
    const m = sql.match(/INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
    if (!m) return { changes: 0 };
    const table = m[1];
    const cols = m[2].split(',').map(s => s.trim());
    const vals = splitValues(m[3]);
    const row = { id: nextId(table) };
    cols.forEach((c, i) => { row[c] = parseVal(vals[i]); });
    if (!store[table]) store[table] = [];
    store[table].push(row);
    saveStore();
    return { lastInsertRowid: row.id, changes: 1 };
  }
  if (upper.startsWith('UPDATE')) {
    const m = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
    if (!m) return { changes: 0 };
    const table = m[1];
    const setStr = m[2];
    const whereStr = m[3];
    const pairs = splitPairs(setStr);
    let changes = 0;
    (store[table] || []).forEach(r => {
      if (!whereStr || evalWhere(r, whereStr)) {
        pairs.forEach(([k, v]) => {
          if (v === 'NULL' || v === null) r[k] = null;
          else if (v.startsWith('COALESCE')) {
            const parts = parseCoalesce(v);
            r[k] = parts.reduce((acc, p) => acc !== null && acc !== undefined ? acc : (r[p] ?? parseVal(p)), null);
          } else if (typeof v === 'string' && v.endsWith(' + ?')) {
            r[k] = (r[k] || 0) + parseVal(v.slice(0, -3).trim());
          } else if (typeof v === 'string' && v.endsWith(' + 1')) {
            r[k] = (r[k] || 0) + 1;
          } else if (typeof v === 'string' && v.match(/^'.*'$/)) {
            r[k] = v.slice(1, -1);
          } else {
            r[k] = parseVal(v);
          }
        });
        changes++;
      }
    });
    saveStore();
    return { changes };
  }
  if (upper.startsWith('DELETE')) {
    const m = sql.match(/DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
    if (!m) return { changes: 0 };
    const table = m[1];
    const whereStr = m[2];
    const before = store[table].length;
    store[table] = (store[table] || []).filter(r => !(whereStr && evalWhere(r, whereStr)));
    saveStore();
    return { changes: before - store[table].length };
  }
  if (upper.startsWith('PRAGMA')) return { rows: [], changes: 0 };
  return { rows: [], changes: 0 };
}

function splitValues(s) {
  const out = []; let cur = ''; let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'" && s[i-1] !== '\\') inStr = !inStr;
    if (ch === ',' && !inStr) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function splitPairs(s) {
  const out = []; let cur = ''; let depth = 0; let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'" && s[i-1] !== '\\') inStr = !inStr;
    if (!inStr) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map(p => {
    const idx = p.indexOf('=');
    return [p.slice(0, idx).trim(), p.slice(idx + 1).trim()];
  });
}

function parseVal(v) {
  if (v === undefined || v === null || v === 'NULL') return null;
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return v;
  v = v.trim();
  if (v === 'NULL') return null;
  if (v.match(/^'.*'$/)) return v.slice(1, -1).replace(/''/g, "'");
  if (v.match(/^-?\d+$/)) return parseInt(v, 10);
  if (v.match(/^-?\d+\.\d+$/)) return parseFloat(v);
  if (v.startsWith("datetime('now'")) return new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '');
  if (v.startsWith("date('now'")) {
    const d = new Date();
    const m = v.match(/'(-\d+\s+days?)'/);
    if (m) d.setDate(d.getDate() - parseInt(m[1], 10));
    const m2 = v.match(/'start of month'/);
    if (m2) d.setDate(1);
    return d.toISOString().slice(0, 10);
  }
  if (v.startsWith("strftime('%H', start_time)")) return null;
  if (v.startsWith("strftime('%Y-%m', start_time)")) return null;
  if (v === "date('now', '-30 days')") {
    const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10);
  }
  return v;
}

function parseCoalesce(v) {
  const inner = v.match(/COALESCE\((.+)\)/i)[1];
  return splitValues(inner);
}

function evalWhere(row, whereStr) {
  try {
    const tokens = tokenizeWhere(whereStr);
    return evalTokens(row, tokens);
  } catch (e) { return true; }
}

function tokenizeWhere(s) {
  const tokens = []; let cur = ''; let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'" && s[i-1] !== '\\') { inStr = !inStr; cur += ch; continue; }
    if (!inStr && /[()\s]/.test(ch)) {
      if (cur.trim()) tokens.push(cur.trim());
      if (ch.trim()) tokens.push(ch);
      cur = '';
    } else if (!inStr && ['!=', '<=', '>=', '= ', '< ', '> '].some(op => s.startsWith(op.replace(' ', ''), i))) {
      if (cur.trim()) tokens.push(cur.trim());
      const len = op.replace(' ', '').length;
      tokens.push(s.substr(i, len).trim());
      i += len - 1; cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) tokens.push(cur.trim());
  return tokens;
}

function evalTokens(row, tokens) {
  let i = 0;
  function parseExpr() {
    const left = parseComp();
    while (i < tokens.length && /^(AND|OR)$/i.test(tokens[i])) {
      const op = tokens[i++].toUpperCase();
      const right = parseComp();
      return op === 'AND' ? left && right : left || right;
    }
    return left;
  }
  function parseComp() {
    if (tokens[i] === '(') { i++; const v = parseExpr(); i++; return v; }
    const l = getVal(tokens[i++]);
    const op = tokens[i++];
    const r = getVal(tokens[i++]);
    const lv = typeof l === 'string' && row.hasOwnProperty(l) ? row[l] : (typeof l === 'string' && l.match(/^'.*'$/) ? l.slice(1, -1) : l);
    const rv = typeof r === 'string' && row.hasOwnProperty(r) ? row[r] : (typeof r === 'string' && r.match(/^'.*'$/) ? r.slice(1, -1) : r);
    const a = lv, b = rv;
    switch (op) {
      case '=': return a == b;
      case '!=': case '<>': return a != b;
      case '>': return a > b;
      case '<': return a < b;
      case '>=': return a >= b;
      case '<=': return a <= b;
      case 'LIKE': {
        const pat = String(b).replace(/%/g, '.*').replace(/_/g, '.');
        return new RegExp('^' + pat + '$', 'i').test(String(a || ''));
      }
      case 'IN': {
        if (tokens[i] === '(') { i++; const vals = []; while (tokens[i] !== ')') { if (tokens[i] !== ',') vals.push(getVal(tokens[i])); i++; } i++; return vals.includes(String(a) || a); }
        return false;
      }
    }
    return true;
  }
  function getVal(t) {
    if (t === undefined) return null;
    if (t === 'NULL') return null;
    if (/^'.*'$/.test(t)) return t.slice(1, -1);
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    return t;
  }
  return parseExpr();
}

function runSelect(sql) {
  const aggMatch = sql.match(/SELECT\s+(?:DISTINCT\s+)?(.+?)\s+FROM\s+(\w+)(?:\s+(LEFT\s+JOIN|JOIN)\s+(\w+)\s+ON\s+(.+?))?(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+(.+?))?(?:\s+ORDER\s+BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i);
  if (!aggMatch) return [];
  let [, cols, mainTable, joinType, joinTable, joinCond, whereStr, groupBy, orderBy, limit] = aggMatch;
  const rows = store[mainTable] || [];
  let joined = rows.map(r => ({ ...r }));
  if (joinTable) {
    const right = store[joinTable] || [];
    const jc = (joinCond || '').trim();
    const m = jc.match(/(\w+)\.(\w+)\s*=\s*(\w+)\.(\w+)/i);
    if (m) {
      const [, lt, lc, rt, rc] = m;
      joined = rows.flatMap(lr => {
        const matches = right.filter(rr => {
          const lv = lt.toLowerCase() === mainTable.toLowerCase() ? lr[lc] : rr[lc];
          const rv = rt.toLowerCase() === mainTable.toLowerCase() ? lr[rc] : rr[rc];
          return lv == rv;
        });
        if (matches.length === 0 && /LEFT/i.test(joinType)) {
          const empty = {}; right[0] && Object.keys(right[0]).forEach(k => empty[k] = null);
          return [{ ...lr, ...prefixKeys(empty, joinTable) }];
        }
        return matches.map(rr => ({ ...prefixKeys(lr, mainTable), ...prefixKeys(rr, joinTable), ...lr, ...rr }));
      });
    }
  }
  function prefixKeys(obj, tname) {
    const out = {};
    Object.keys(obj || {}).forEach(k => { out[`${tname.toLowerCase()}.${k}`] = obj[k]; });
    return out;
  }
  let filtered = joined;
  if (whereStr) {
    filtered = joined.filter(r => {
      const merged = { ...r };
      const simple = whereStr
        .replace(/DATE\(\s*(\w+\.\w+|\w+)\s*\)/g, (_, f) => {
          const v = merged[f] || merged[f.split('.')[1]];
          return v ? `'${String(v).slice(0, 10)}'` : 'NULL';
        })
        .replace(/DATETIME\(\s*'now'[^)]*\)/g, () => `'${new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')}'`)
        .replace(/DATE\(\s*'now'[^)]*\)/g, (m) => {
          const d = new Date();
          if (m.includes('-30 days')) d.setDate(d.getDate() - 30);
          if (m.includes('start of month')) d.setDate(1);
          if (m.includes('+15 minutes')) { d.setMinutes(d.getMinutes() + 15); return `'${d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, '')}'`; }
          return `'${d.toISOString().slice(0, 10)}'`;
        });
      return evalWhere(merged, simple);
    });
  }
  if (groupBy) {
    const groups = {};
    filtered.forEach(r => {
      let key = r[groupBy];
      if (groupBy.includes("strftime('%H'")) {
        const v = r['start_time'];
        key = v ? v.slice(11, 13) : null;
      } else if (groupBy.includes("strftime('%Y-%m'")) {
        const v = r['start_time'];
        key = v ? v.slice(0, 7) : null;
      } else if (groupBy.includes('.')) {
        const parts = groupBy.split('.');
        key = r[parts[1]] ?? r[groupBy];
      }
      const gk = String(key ?? '');
      if (!groups[gk]) groups[gk] = [];
      groups[gk].push(r);
    });
    const colList = cols.split(',').map(c => c.trim());
    const result = Object.entries(groups).map(([k, rows]) => {
      const obj = {};
      colList.forEach(c => {
        const asMatch = c.match(/(.+?)\s+AS\s+(\w+)$/i);
        const expr = (asMatch ? asMatch[1] : c).trim();
        const alias = asMatch ? asMatch[2] : c.trim();
        const cntMatch = expr.match(/COUNT\((\*|.+?)\)/i);
        const sumMatch = expr.match(/SUM\((.+?)\)/i);
        if (cntMatch) obj[alias] = rows.length;
        else if (sumMatch) {
          const f = sumMatch[1].trim();
          const parts = f.split('.');
          obj[alias] = rows.reduce((acc, r) => acc + (Number(r[parts[1]] ?? r[f]) || 0), 0);
        } else if (expr.includes("strftime('%H'")) {
          const v = rows[0]['start_time'];
          obj[alias] = v ? v.slice(11, 13) : null;
          obj['hour'] = obj[alias];
        } else if (expr.includes("strftime('%Y-%m'")) {
          const v = rows[0]['start_time'];
          obj[alias] = v ? v.slice(0, 7) : null;
          obj['month'] = obj[alias];
        } else {
          const parts = expr.split('.');
          obj[alias] = rows[0][parts[1]] ?? rows[0][expr] ?? k;
        }
      });
      return obj;
    });
    filtered = result;
  }
  if (orderBy) {
    const parts = orderBy.split(',').map(o => o.trim());
    filtered.sort((a, b) => {
      for (const o of parts) {
        const [col, dir] = o.split(/\s+/);
        const av = a[col], bv = b[col];
        if (av < bv) return dir && /desc/i.test(dir) ? 1 : -1;
        if (av > bv) return dir && /desc/i.test(dir) ? -1 : 1;
      }
      return 0;
    });
  }
  if (limit) filtered = filtered.slice(0, parseInt(limit, 10));
  if (!cols.includes('*') && !groupBy) {
    const colList = cols.split(',').map(c => {
      const asMatch = c.trim().match(/(.+?)\s+AS\s+(\w+)$/i);
      if (asMatch) return { expr: asMatch[1].trim(), alias: asMatch[2] };
      return { expr: c.trim(), alias: c.trim() };
    });
    filtered = filtered.map(r => {
      const obj = {};
      colList.forEach(({ expr, alias }) => {
        const parts = expr.split('.');
        const val = r[parts[1]] ?? r[expr];
        obj[alias] = val;
      });
      return obj;
    });
  }
  return filtered;
}

const db = {
  prepare(sql) { return new Statement(sql); },
  exec(sql) { sql.split(';').forEach(s => s.trim() && execute(s)); },
  pragma() {},
  transaction(fn) {
    return function(...args) {
      const snapshot = JSON.parse(JSON.stringify(store));
      try {
        const result = fn.apply(null, args);
        saveStore();
        return result;
      } catch (e) {
        store = snapshot;
        saveStore();
        throw e;
      }
    };
  }
};

export default db;
