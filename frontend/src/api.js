import axios from 'axios';

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
});

request.interceptors.response.use(
  (res) => {
    if (res.data.code === 0) return res.data.data;
    return Promise.reject(new Error(res.data.msg || 'Request failed'));
  },
  (err) => Promise.reject(err)
);

export const api = {
  resources: {
    list: (params) => request.get('/resources', { params }),
    get: (id) => request.get(`/resources/${id}`),
    create: (data) => request.post('/resources', data),
    update: (id, data) => request.put(`/resources/${id}`, data),
    delete: (id) => request.delete(`/resources/${id}`)
  },
  members: {
    list: (params) => request.get('/members', { params }),
    get: (id) => request.get(`/members/${id}`),
    create: (data) => request.post('/members', data),
    update: (id, data) => request.put(`/members/${id}`, data),
    delete: (id) => request.delete(`/members/${id}`),
    adjustPoints: (id, delta, reason) => request.post(`/members/${id}/points`, { delta, reason }),
    addPackage: (id, data) => request.post(`/members/${id}/packages`, data),
    getPackages: (id) => request.get(`/members/${id}/packages`)
  },
  bookings: {
    list: (params) => request.get('/bookings', { params }),
    check: (data) => request.post('/bookings/check', data),
    create: (data) => request.post('/bookings', data),
    cancel: (id, reason) => request.put(`/bookings/${id}/cancel`, { reason }),
    checkin: (id) => request.put(`/bookings/${id}/checkin`),
    checkout: (id) => request.put(`/bookings/${id}/checkout`),
    release: (id) => request.put(`/bookings/${id}/release`)
  },
  bills: {
    list: (params) => request.get('/bills', { params }),
    get: (id) => request.get(`/bills/${id}`),
    generate: (period) => request.post('/bills/generate', { period }),
    pay: (id) => request.put(`/bills/${id}/pay`),
    invoice: (id, url) => request.put(`/bills/${id}/invoice`, { url })
  },
  community: {
    announcements: () => request.get('/community/announcements'),
    createAnnouncement: (data) => request.post('/community/announcements', data),
    deleteAnnouncement: (id) => request.delete(`/community/announcements/${id}`),
    events: () => request.get('/community/events'),
    createEvent: (data) => request.post('/community/events', data),
    registerEvent: (id, data) => request.post(`/community/events/${id}/register`, data),
    getRegistrations: (id) => request.get(`/community/events/${id}/registrations`),
    visitors: () => request.get('/community/visitors'),
    createVisitor: (data) => request.post('/community/visitors', data),
    checkoutVisitor: (id) => request.put(`/community/visitors/${id}/checkout`)
  },
  operations: {
    occupancy: (params) => request.get('/operations/occupancy', { params }),
    peakHours: () => request.get('/operations/peak-hours'),
    retention: () => request.get('/operations/retention'),
    revenue: () => request.get('/operations/revenue')
  }
};

export default request;
