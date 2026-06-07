import express from 'express';
import cors from 'cors';
import resourcesRouter from './routes/resources.js';
import membersRouter from './routes/members.js';
import bookingsRouter from './routes/bookings.js';
import billsRouter from './routes/bills.js';
import communityRouter from './routes/community.js';
import operationsRouter from './routes/operations.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ code: 0, data: { status: 'ok', time: new Date().toISOString() }, msg: 'ok' });
});

app.use('/api/resources', resourcesRouter);
app.use('/api/members', membersRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/bills', billsRouter);
app.use('/api/community', communityRouter);
app.use('/api/operations', operationsRouter);

app.use((req, res) => {
  res.status(404).json({ code: 404, data: null, msg: 'Not Found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ code: 500, data: null, msg: err.message || 'Internal Error' });
});

app.listen(PORT, () => {
  console.log(`Coworking backend running on http://localhost:${PORT}`);
});
