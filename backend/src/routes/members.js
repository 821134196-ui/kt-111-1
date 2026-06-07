import { Router } from 'express';
import db from '../db.js';
import { ok, fail } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { type, status, keyword } = req.query;
  let sql = 'SELECT * FROM members WHERE 1=1';
  const args = [];
  if (type) { sql += ' AND type = ?'; args.push(type); }
  if (status) { sql += ' AND status = ?'; args.push(status); }
  if (keyword) { sql += ' AND (name LIKE ? OR company LIKE ? OR phone LIKE ?)';
    args.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }
  sql += ' ORDER BY id DESC';
  res.json(ok(db.prepare(sql).all(...args)));
});

router.get('/:id', (req, res) => {
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!member) return res.json(fail('会员不存在'));
  const packages = db.prepare('SELECT * FROM point_packages WHERE member_id = ? ORDER BY id DESC').all(req.params.id);
  res.json(ok({ ...member, packages }));
});

router.post('/', (req, res) => {
  const { type, name, email, phone, company, points = 0, access_level = 1, status = 'active', expire_date } = req.body;
  if (!type || !name) return res.json(fail('缺少必填字段'));
  const info = db.prepare(`INSERT INTO members (type, name, email, phone, company, points, access_level, status, expire_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(type, name, email || '', phone || '', company || '', points, access_level, status, expire_date || null);
  res.json(ok({ id: info.lastInsertRowid }));
});

router.put('/:id', (req, res) => {
  const { name, email, phone, company, points, access_level, status, expire_date } = req.body;
  db.prepare(`UPDATE members SET name=COALESCE(?,name), email=COALESCE(?,email), phone=COALESCE(?,phone),
    company=COALESCE(?,company), points=COALESCE(?,points),
    access_level=COALESCE(?,access_level), status=COALESCE(?,status), expire_date=COALESCE(?,expire_date) WHERE id=?`)
    .run(name, email, phone, company, points, access_level, status, expire_date, req.params.id);
  res.json(ok(true));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM members WHERE id = ?').run(req.params.id);
  res.json(ok(true));
});

router.post('/:id/points', (req, res) => {
  const { delta, reason } = req.body;
  const m = db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!m) return res.json(fail('会员不存在'));
  if (m.points + delta < 0) return res.json(fail('点数不足'));
  const tx = db.transaction((delta2) => {
    db.prepare('UPDATE members SET points = points + ? WHERE id = ?').run(delta2, req.params.id);
    if (delta2 > 0) {
      db.prepare(`INSERT INTO point_packages (member_id, name, points, price) VALUES (?, ?, ?, 0)`)
        .run(req.params.id, reason || '点数调整', delta2);
    }
  });
  tx(delta);
  res.json(ok(true));
});

router.post('/:id/packages', (req, res) => {
  const { name, points, price, expire_date } = req.body;
  if (!name || !points || points <= 0) return res.json(fail('参数错误'));
  const tx = db.transaction(() => {
    db.prepare(`INSERT INTO point_packages (member_id, name, points, price, expire_date) VALUES (?, ?, ?, ?, ?)`)
      .run(req.params.id, name, points, price || 0, expire_date || null);
    db.prepare('UPDATE members SET points = points + ? WHERE id = ?').run(points, req.params.id);
  });
  tx();
  res.json(ok(true));
});

router.get('/:id/packages', (req, res) => {
  const rows = db.prepare('SELECT * FROM point_packages WHERE member_id = ? ORDER BY id DESC').all(req.params.id);
  res.json(ok(rows));
});

export default router;
