import db from './db.js';
import dayjs from 'dayjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data.json');

console.log('Seeding database...');

const resources = [
  { name: '工位 A01', type: 'desk', capacity: 1, location: '1F-A区', hourly_rate: 20, daily_rate: 150, monthly_rate: 1800 },
  { name: '工位 A02', type: 'desk', capacity: 1, location: '1F-A区', hourly_rate: 20, daily_rate: 150, monthly_rate: 1800 },
  { name: '工位 A03', type: 'desk', capacity: 1, location: '1F-A区', hourly_rate: 20, daily_rate: 150, monthly_rate: 1800 },
  { name: '工位 B01', type: 'desk', capacity: 1, location: '1F-B区', hourly_rate: 25, daily_rate: 180, monthly_rate: 2200 },
  { name: '会议室 金星', type: 'meeting', capacity: 8, location: '2F', hourly_rate: 80, daily_rate: 600, monthly_rate: 0 },
  { name: '会议室 火星', type: 'meeting', capacity: 12, location: '2F', hourly_rate: 120, daily_rate: 900, monthly_rate: 0 },
  { name: '电话亭 1', type: 'phone', capacity: 1, location: '1F', hourly_rate: 15, daily_rate: 100, monthly_rate: 0 },
  { name: '电话亭 2', type: 'phone', capacity: 1, location: '2F', hourly_rate: 15, daily_rate: 100, monthly_rate: 0 }
];

const members = [
  { type: 'individual', name: '张三', email: 'zhangsan@x.com', phone: '13800000001', company: '', points: 500, access_level: 2, status: 'active' },
  { type: 'individual', name: '李四', email: 'lisi@x.com', phone: '13800000002', company: '', points: 200, access_level: 1, status: 'active' },
  { type: 'individual', name: '王五', email: 'wangwu@x.com', phone: '13800000003', company: '', points: 0, access_level: 1, status: 'active' },
  { type: 'enterprise', name: 'Alpha 科技', company: 'Alpha 科技有限公司', email: 'hr@alpha.com', phone: '010-10001', points: 2000, access_level: 3, status: 'active' },
  { type: 'enterprise', name: 'Beta 工作室', company: 'Beta Studio', email: 'contact@beta.com', phone: '010-10002', points: 800, access_level: 2, status: 'active' }
];

const data = {
  resources: [], members: [], point_packages: [], bookings: [],
  bills: [], bill_items: [], announcements: [], events: [],
  event_registrations: [], visitors: []
};

let ids = { resources: 0, members: 0, point_packages: 0, bookings: 0, bills: 0, bill_items: 0, announcements: 0, events: 0, event_registrations: 0, visitors: 0 };
function id(t) { return ++ids[t]; }

resources.forEach(r => data.resources.push({ id: id('resources'), ...r, description: '', status: 'active', created_at: new Date().toISOString() }));
members.forEach(m => data.members.push({ id: id('members'), ...m, expire_date: null, join_date: new Date().toISOString().slice(0, 10) }));

data.point_packages.push(
  { id: id('point_packages'), member_id: 1, name: '新手包', points: 500, price: 500, expire_date: dayjs().add(180, 'day').format('YYYY-MM-DD'), created_at: new Date().toISOString() },
  { id: id('point_packages'), member_id: 4, name: '企业季度包', points: 2000, price: 2000, expire_date: dayjs().add(90, 'day').format('YYYY-MM-DD'), created_at: new Date().toISOString() }
);

function fmt(d) { return d.format('YYYY-MM-DD HH:mm:ss'); }
const bookingDefs = [
  { resource_id: 1, member_id: 1, start: dayjs().hour(9).minute(0).second(0), hours: 3, unit: 'hour' },
  { resource_id: 5, member_id: 4, start: dayjs().hour(10).minute(0).second(0), hours: 2, unit: 'hour' },
  { resource_id: 2, member_id: 2, start: dayjs().subtract(1, 'day').hour(9).minute(0).second(0), hours: 8, unit: 'day' },
  { resource_id: 7, member_id: 3, start: dayjs().subtract(2, 'day').hour(14).minute(0).second(0), hours: 1, unit: 'hour' },
  { resource_id: 1, member_id: 1, start: dayjs().subtract(5, 'day').hour(9).minute(0).second(0), hours: 4, unit: 'hour' }
];
bookingDefs.forEach(b => {
  const res = data.resources.find(r => r.id === b.resource_id);
  const start = fmt(b.start);
  const end = fmt(b.start.add(b.hours, 'hour'));
  let qty = b.hours, rate = res.hourly_rate;
  if (b.unit === 'day') { qty = Math.ceil(b.hours / 8); rate = res.daily_rate; }
  if (b.unit === 'month') { qty = 1; rate = res.monthly_rate; }
  data.bookings.push({
    id: id('bookings'), resource_id: b.resource_id, member_id: b.member_id,
    start_time: start, end_time: end, billing_unit: b.unit, quantity: qty,
    total_cost: +(qty * rate).toFixed(2), points_used: 0, status: 'confirmed', cancel_reason: null,
    created_at: new Date().toISOString()
  });
});

data.announcements.push(
  { id: id('announcements'), title: '欢迎入驻', content: '感谢您选择我们的共享办公空间，祝您工作愉快！', priority: 'high', created_at: new Date().toISOString() },
  { id: id('announcements'), title: '咖啡吧新饮品', content: '本周咖啡吧新上架桂花拿铁，欢迎品尝。', priority: 'normal', created_at: new Date().toISOString() }
);

data.events.push({
  id: id('events'), title: 'AI 产品沙龙', description: '与行业专家探讨 AI 产品的落地实践',
  location: '2F 多功能厅',
  start_time: fmt(dayjs().add(3, 'day').hour(14).minute(0)),
  end_time: fmt(dayjs().add(3, 'day').hour(17).minute(0)),
  capacity: 40, registered_count: 0, created_at: new Date().toISOString()
});

data.visitors.push({
  id: id('visitors'), name: '访客赵六', phone: '13900000001', company: '客户公司',
  host_member_id: 1, purpose: '商务洽谈',
  check_in: new Date().toISOString().replace('T', ' ').replace(/\.\d+Z$/, ''), check_out: null
});

fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
console.log('Seed completed. Total resources:', data.resources.length, 'members:', data.members.length, 'bookings:', data.bookings.length);
