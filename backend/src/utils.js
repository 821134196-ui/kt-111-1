import dayjs from 'dayjs';

export function ok(data) {
  return { code: 0, data, msg: 'ok' };
}

export function fail(msg, code = 1) {
  return { code, data: null, msg };
}

export function hasConflict(db, resourceId, startTime, endTime, excludeId = null) {
  const stmt = excludeId
    ? db.prepare(`
        SELECT id FROM bookings
        WHERE resource_id = ? AND status IN ('confirmed', 'checked_in')
          AND id != ?
          AND start_time < ? AND end_time > ?
        LIMIT 1
      `)
    : db.prepare(`
        SELECT id FROM bookings
        WHERE resource_id = ? AND status IN ('confirmed', 'checked_in')
          AND start_time < ? AND end_time > ?
        LIMIT 1
      `);
  const row = excludeId ? stmt.get(resourceId, excludeId, endTime, startTime) : stmt.get(resourceId, endTime, startTime);
  return !!row;
}

export function calcCost(resource, billingUnit, start, end) {
  const s = dayjs(start);
  const e = dayjs(end);
  if (!e.isAfter(s)) return 0;
  let quantity = 0;
  let rate = 0;
  if (billingUnit === 'hour') {
    quantity = Math.ceil(e.diff(s, 'minute') / 60);
    rate = resource.hourly_rate;
  } else if (billingUnit === 'day') {
    quantity = Math.max(1, e.diff(s, 'day'));
    rate = resource.daily_rate;
  } else if (billingUnit === 'month') {
    quantity = Math.max(1, Math.ceil(e.diff(s, 'day') / 30));
    rate = resource.monthly_rate;
  }
  return { quantity, rate, total: +(quantity * rate).toFixed(2) };
}
