import { Router } from 'express';
import dayjs from 'dayjs';
import db from '../db.js';
import { ok, fail, hasConflict, calcCost } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { resource_id, member_id, status, date } = req.query;
  const bookings = db.prepare('SELECT * FROM bookings WHERE 1=1 ORDER BY start_time DESC LIMIT 200').all();
  const resources = db.prepare('SELECT * FROM resources').all();
  const members = db.prepare('SELECT * FROM members').all();
  const rmap = Object.fromEntries(resources.map(r => [r.id, r]));
  const mmap = Object.fromEntries(members.map(m => [m.id, m]));
  let result = bookings.map(b => ({
    ...b,
    resource_name: rmap[b.resource_id]?.name || '',
    resource_type: rmap[b.resource_id]?.type || '',
    member_name: mmap[b.member_id]?.name || ''
  }));
  if (resource_id) result = result.filter(b => b.resource_id == resource_id);
  if (member_id) result = result.filter(b => b.member_id == member_id);
  if (status) result = result.filter(b => b.status === status);
  if (date) result = result.filter(b => (b.start_time || '').slice(0, 10) === date);
  res.json(ok(result));
});

router.post('/check', (req, res) => {
  const { resource_id, start_time, end_time } = req.body;
  const conflict = hasConflict(db, resource_id, start_time, end_time);
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(resource_id);
  const info = resource ? calcCost(resource, req.body.billing_unit || 'hour', start_time, end_time) : null;
  res.json(ok({ conflict, cost: info }));
});

router.post('/', (req, res) => {
  const { resource_id, member_id, start_time, end_time, billing_unit = 'hour', points_used = 0 } = req.body;
  if (!resource_id || !member_id || !start_time || !end_time) return res.json(fail('缺少必填字段'));
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(resource_id);
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id);
  if (!resource) return res.json(fail('资源不存在'));
  if (!member) return res.json(fail('会员不存在'));
  if (hasConflict(db, resource_id, start_time, end_time)) return res.json(fail('该时段已被预订'));
  const { quantity, total } = calcCost(resource, billing_unit, start_time, end_time);
  if (points_used > member.points) return res.json(fail('点数不足'));

  const tx = db.transaction(() => {
    const info = db.prepare(`INSERT INTO bookings (resource_id, member_id, start_time, end_time, billing_unit, quantity, total_cost, points_used)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(resource_id, member_id, start_time, end_time, billing_unit, quantity, total, points_used);
    if (points_used > 0) {
      db.prepare('UPDATE members SET points = points - ? WHERE id = ?').run(points_used, member_id);
    }
    return info.lastInsertRowid;
  });
  const id = tx();
  res.json(ok({ id, total }));
});

router.put('/:id/cancel', (req, res) => {
  const { reason } = req.body;
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!b) return res.json(fail('预订不存在'));
  if (['checked_in', 'checked_out', 'cancelled'].includes(b.status)) return res.json(fail('当前状态不可取消'));
  const diffMin = dayjs(b.start_time).diff(dayjs(), 'minute');
  let refundPoints = 0;
  if (diffMin > 60) refundPoints = b.points_used;
  const tx = db.transaction(() => {
    db.prepare("UPDATE bookings SET status='cancelled', cancel_reason=? WHERE id=?").run(reason || '', req.params.id);
    if (refundPoints > 0) {
      db.prepare('UPDATE members SET points = points + ? WHERE id = ?').run(refundPoints, b.member_id);
    }
  });
  tx();
  res.json(ok({ refunded_points: refundPoints }));
});

router.put('/:id/checkin', (req, res) => {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!b) return res.json(fail('预订不存在'));
  if (b.status !== 'confirmed') return res.json(fail('当前状态不可签到'));
  db.prepare("UPDATE bookings SET status='checked_in' WHERE id = ?").run(req.params.id);
  res.json(ok(true));
});

router.put('/:id/checkout', (req, res) => {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!b) return res.json(fail('预订不存在'));
  if (b.status !== 'checked_in') return res.json(fail('当前状态不可签退'));
  const endAct = dayjs();
  const endPlan = dayjs(b.end_time);
  let overtimeCharge = 0;
  if (endAct.isAfter(endPlan)) {
    const extra = Math.ceil(endAct.diff(endPlan, 'minute') / 60);
    const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(b.resource_id);
    overtimeCharge = +((extra * (resource?.hourly_rate || 0)).toFixed(2));
  }
  db.prepare("UPDATE bookings SET status='checked_out' WHERE id = ?").run(req.params.id);
  res.json(ok({ overtime_charge: overtimeCharge }));
});

router.put('/:id/release', (req, res) => {
  db.prepare("UPDATE bookings SET status='no_show' WHERE id = ? AND status='confirmed' AND datetime('now') > datetime(start_time, '+15 minutes')").run(req.params.id);
  res.json(ok(true));
});

export default router;
