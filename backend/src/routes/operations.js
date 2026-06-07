import { Router } from 'express';
import dayjs from 'dayjs';
import db from '../db.js';
import { ok } from '../utils.js';

const router = Router();

router.get('/occupancy', (req, res) => {
  const { start, end } = req.query;
  const s = start || dayjs().startOf('month').format('YYYY-MM-DD');
  const e = end || dayjs().format('YYYY-MM-DD');

  const allResources = db.prepare('SELECT * FROM resources').all().filter(r => r.status === 'active');
  const totalResources = allResources.length;

  const allBookings = db.prepare('SELECT * FROM bookings').all().filter(b => ['confirmed','checked_in','checked_out'].includes(b.status));
  const bookings = allBookings.filter(b => (b.start_time || '').slice(0, 10) >= s && (b.start_time || '').slice(0, 10) <= e);

  const days = Math.max(1, dayjs(e).diff(dayjs(s), 'day') + 1);
  const totalSlots = totalResources * days * 8;

  let usedSlots = 0;
  bookings.forEach(b => {
    const hours = dayjs(b.end_time).diff(dayjs(b.start_time), 'hour');
    usedSlots += Math.max(1, hours);
  });

  const rate = totalSlots > 0 ? Math.round((usedSlots / totalSlots) * 10000) / 100 : 0;

  const resources = db.prepare('SELECT * FROM resources').all();
  const rmap = Object.fromEntries(resources.map(r => [r.id, r]));
  const typeCount = {};
  bookings.forEach(b => {
    const t = rmap[b.resource_id]?.type || 'unknown';
    typeCount[t] = (typeCount[t] || 0) + 1;
  });
  const byType = Object.entries(typeCount).map(([type, total]) => ({ type, total }));

  res.json(ok({
    period: { start: s, end: e },
    total_resources: totalResources,
    total_bookings: bookings.length,
    occupancy_rate: Math.min(rate, 100),
    by_type: byType
  }));
});

router.get('/peak-hours', (req, res) => {
  const all = db.prepare('SELECT * FROM bookings').all().filter(b => ['confirmed','checked_in','checked_out'].includes(b.status));
  const cutoff = dayjs().subtract(30, 'day').format('YYYY-MM-DD HH:mm:ss');
  const recent = all.filter(b => b.start_time >= cutoff);
  const hourMap = {};
  recent.forEach(b => {
    const h = (b.start_time || '').slice(11, 13);
    if (h) hourMap[h] = (hourMap[h] || 0) + 1;
  });
  const rows = Object.entries(hourMap).map(([hour, cnt]) => ({ hour, cnt })).sort((a, b) => b.cnt - a.cnt);
  res.json(ok(rows));
});

router.get('/retention', (req, res) => {
  const allMembers = db.prepare('SELECT * FROM members').all();
  const total = allMembers.length;
  const active = allMembers.filter(m => m.status === 'active').length;
  const monthStart = dayjs().startOf('month').format('YYYY-MM-DD');
  const newThisMonth = allMembers.filter(m => (m.join_date || '').slice(0, 10) >= monthStart).length;
  const expired = allMembers.filter(m => m.status === 'expired').length;

  const allBookings = db.prepare('SELECT * FROM bookings').all();
  const cutoff = dayjs().subtract(30, 'day').format('YYYY-MM-DD HH:mm:ss');
  const activeMemberIds = new Set(allBookings.filter(b => b.start_time >= cutoff).map(b => b.member_id));
  const retentionRate = total > 0 ? Math.round((activeMemberIds.size / total) * 10000) / 100 : 0;

  res.json(ok({
    total_members: total,
    active_members: active,
    new_this_month: newThisMonth,
    expired_members: expired,
    active_in_30d: activeMemberIds.size,
    retention_rate: retentionRate
  }));
});

router.get('/revenue', (req, res) => {
  const all = db.prepare('SELECT * FROM bookings').all().filter(b => ['confirmed','checked_in','checked_out'].includes(b.status));
  const monthMap = {};
  all.forEach(b => {
    const m = (b.start_time || '').slice(0, 7);
    if (!monthMap[m]) monthMap[m] = { month: m, revenue: 0, bookings: 0 };
    monthMap[m].revenue += Number(b.total_cost) || 0;
    monthMap[m].bookings += 1;
  });
  const rows = Object.values(monthMap)
    .map(x => ({ ...x, revenue: +x.revenue.toFixed(2) }))
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);
  res.json(ok(rows));
});

export default router;
