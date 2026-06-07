import { Router } from 'express';
import db from '../db.js';
import { ok, fail } from '../utils.js';

const router = Router();
const TYPES = { desk: '工位', meeting: '会议室', phone: '电话亭' };

router.get('/', (req, res) => {
  const { type, status } = req.query;
  let sql = 'SELECT * FROM resources WHERE 1=1';
  const args = [];
  if (type) { sql += ' AND type = ?'; args.push(type); }
  if (status) { sql += ' AND status = ?'; args.push(status); }
  sql += ' ORDER BY id DESC';
  const rows = db.prepare(sql).all(...args);
  res.json(ok(rows.map(r => ({ ...r, type_name: TYPES[r.type] }))));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
  if (!row) return res.json(fail('资源不存在'));
  res.json(ok({ ...row, type_name: TYPES[row.type] }));
});

router.post('/', (req, res) => {
  const { name, type, capacity = 1, location, description, hourly_rate = 0, daily_rate = 0, monthly_rate = 0, status = 'active' } = req.body;
  if (!name || !type) return res.json(fail('缺少必填字段'));
  const info = db.prepare(`INSERT INTO resources (name, type, capacity, location, description, hourly_rate, daily_rate, monthly_rate, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(name, type, capacity, location || '', description || '', hourly_rate, daily_rate, monthly_rate, status);
  res.json(ok({ id: info.lastInsertRowid }));
});

router.put('/:id', (req, res) => {
  const { name, type, capacity, location, description, hourly_rate, daily_rate, monthly_rate, status } = req.body;
  db.prepare(`UPDATE resources SET name=COALESCE(?,name), type=COALESCE(?,type), capacity=COALESCE(?,capacity),
    location=COALESCE(?,location), description=COALESCE(?,description),
    hourly_rate=COALESCE(?,hourly_rate), daily_rate=COALESCE(?,daily_rate),
    monthly_rate=COALESCE(?,monthly_rate), status=COALESCE(?,status) WHERE id=?`)
    .run(name, type, capacity, location, description, hourly_rate, daily_rate, monthly_rate, status, req.params.id);
  res.json(ok(true));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM resources WHERE id = ?').run(req.params.id);
  res.json(ok(true));
});

export default router;
