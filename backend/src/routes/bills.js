import { Router } from 'express';
import dayjs from 'dayjs';
import db from '../db.js';
import { ok, fail } from '../utils.js';

const router = Router();

router.get('/', (req, res) => {
  const { member_id, status, period } = req.query;
  const bills = db.prepare('SELECT * FROM bills ORDER BY id DESC').all();
  const members = db.prepare('SELECT * FROM members').all();
  const mmap = Object.fromEntries(members.map(m => [m.id, m]));
  let result = bills.map(b => ({ ...b, member_name: mmap[b.member_id]?.name || '' }));
  if (member_id) result = result.filter(b => b.member_id == member_id);
  if (status) result = result.filter(b => b.status === status);
  if (period) result = result.filter(b => b.period === period);
  res.json(ok(result));
});

router.get('/:id', (req, res) => {
  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(req.params.id);
  if (!bill) return res.json(fail('账单不存在'));
  const member = db.prepare('SELECT * FROM members WHERE id = ?').get(bill.member_id);
  const items = db.prepare('SELECT * FROM bill_items WHERE bill_id = ?').all(req.params.id);
  res.json(ok({ ...bill, member_name: member?.name || '', items }));
});

router.post('/generate', (req, res) => {
  const { period } = req.body;
  const targetPeriod = period || dayjs().subtract(1, 'month').format('YYYY-MM');
  const [y, m] = targetPeriod.split('-').map(Number);
  const start = dayjs(`${y}-${m}-01`).format('YYYY-MM-DD');
  const end = dayjs(start).add(1, 'month').format('YYYY-MM-DD');

  const allBookings = db.prepare('SELECT * FROM bookings').all();
  const bookings = allBookings.filter(b =>
    ['checked_out','checked_in','confirmed'].includes(b.status) &&
    (b.start_time || '').slice(0, 10) >= start &&
    (b.start_time || '').slice(0, 10) < end
  );

  const grouped = {};
  bookings.forEach(b => {
    if (!grouped[b.member_id]) grouped[b.member_id] = [];
    grouped[b.member_id].push(b);
  });

  const billIds = [];
  const tx = db.transaction(() => {
    Object.entries(grouped).forEach(([mid, bs]) => {
      let subtotal = 0;
      bs.forEach(b => subtotal += b.total_cost);
      const overtime = Math.round(subtotal * 0.05 * 100) / 100;
      const total = +(subtotal + overtime).toFixed(2);
      const info = db.prepare(`INSERT INTO bills (member_id, period, subtotal, overtime_charge, total, status)
        VALUES (?, ?, ?, ?, ?, 'pending')`).run(mid, targetPeriod, subtotal, overtime, total);
      billIds.push(info.lastInsertRowid);
      bs.forEach(b => {
        db.prepare(`INSERT INTO bill_items (bill_id, booking_id, description, amount)
          VALUES (?, ?, ?, ?)`).run(info.lastInsertRowid, b.id, `预订 #${b.id}`, b.total_cost);
      });
    });
  });
  tx();
  res.json(ok({ period: targetPeriod, count: billIds.length, bill_ids: billIds }));
});

router.put('/:id/pay', (req, res) => {
  db.prepare("UPDATE bills SET status='paid', paid_at=datetime('now') WHERE id = ?").run(req.params.id);
  res.json(ok(true));
});

router.put('/:id/invoice', (req, res) => {
  const { url } = req.body;
  db.prepare('UPDATE bills SET invoice_url=? WHERE id=?').run(url || '', req.params.id);
  res.json(ok(true));
});

export default router;
