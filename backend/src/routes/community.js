import { Router } from 'express';
import db from '../db.js';
import { ok, fail } from '../utils.js';

const router = Router();

router.get('/announcements', (req, res) => {
  res.json(ok(db.prepare('SELECT * FROM announcements ORDER BY id DESC').all()));
});

router.post('/announcements', (req, res) => {
  const { title, content, priority = 'normal' } = req.body;
  if (!title || !content) return res.json(fail('缺少必填字段'));
  const info = db.prepare('INSERT INTO announcements (title, content, priority) VALUES (?, ?, ?)').run(title, content, priority);
  res.json(ok({ id: info.lastInsertRowid }));
});

router.delete('/announcements/:id', (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  res.json(ok(true));
});

router.get('/events', (req, res) => {
  res.json(ok(db.prepare('SELECT * FROM events ORDER BY start_time DESC').all()));
});

router.post('/events', (req, res) => {
  const { title, description, location, start_time, end_time, capacity = 50 } = req.body;
  if (!title || !start_time || !end_time) return res.json(fail('缺少必填字段'));
  const info = db.prepare(`INSERT INTO events (title, description, location, start_time, end_time, capacity)
    VALUES (?, ?, ?, ?, ?, ?)`).run(title, description || '', location || '', start_time, end_time, capacity);
  res.json(ok({ id: info.lastInsertRowid }));
});

router.post('/events/:id/register', (req, res) => {
  const { member_id, name, phone } = req.body;
  if (!member_id || !name) return res.json(fail('缺少必填字段'));
  const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!ev) return res.json(fail('活动不存在'));
  if (ev.registered_count >= ev.capacity) return res.json(fail('名额已满'));
  try {
    db.prepare(`INSERT INTO event_registrations (event_id, member_id, name, phone) VALUES (?, ?, ?, ?)`)
      .run(req.params.id, member_id, name, phone || '');
    db.prepare('UPDATE events SET registered_count = registered_count + 1 WHERE id = ?').run(req.params.id);
    res.json(ok(true));
  } catch (e) {
    res.json(fail('已报名过该活动'));
  }
});

router.get('/events/:id/registrations', (req, res) => {
  const regs = db.prepare(`SELECT * FROM event_registrations WHERE event_id = ? ORDER BY id DESC`).all(req.params.id);
  const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  res.json(ok(regs.map(r => ({ ...r, event_title: ev?.title || '' }))));
});

router.get('/visitors', (req, res) => {
  const visitors = db.prepare(`SELECT * FROM visitors ORDER BY check_in DESC LIMIT 200`).all();
  const members = db.prepare('SELECT * FROM members').all();
  const mmap = Object.fromEntries(members.map(m => [m.id, m]));
  const result = visitors.map(v => ({ ...v, host_name: mmap[v.host_member_id]?.name || '' }));
  res.json(ok(result));
});

router.post('/visitors', (req, res) => {
  const { name, phone, company, host_member_id, purpose } = req.body;
  if (!name) return res.json(fail('缺少必填字段'));
  const info = db.prepare(`INSERT INTO visitors (name, phone, company, host_member_id, purpose)
    VALUES (?, ?, ?, ?, ?)`).run(name, phone || '', company || '', host_member_id || null, purpose || '');
  res.json(ok({ id: info.lastInsertRowid }));
});

router.put('/visitors/:id/checkout', (req, res) => {
  db.prepare("UPDATE visitors SET check_out=datetime('now') WHERE id=?").run(req.params.id);
  res.json(ok(true));
});

export default router;
