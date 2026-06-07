import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Select, DatePicker, InputNumber, Tag, message, Popconfirm } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api.js';

const statusMap = {
  confirmed: { label: '已确认', color: 'blue' },
  checked_in: { label: '已签到', color: 'cyan' },
  checked_out: { label: '已签退', color: 'success' },
  cancelled: { label: '已取消', color: 'default' },
  no_show: { label: '未到', color: 'red' }
};
const typeMap = { desk: '工位', meeting: '会议室', phone: '电话亭' };

export default function BookingsPage() {
  const [data, setData] = useState([]);
  const [resources, setResources] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const [costInfo, setCostInfo] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [bs, rs, ms] = await Promise.all([api.bookings.list(), api.resources.list(), api.members.list()]);
      setData(bs); setResources(rs); setMembers(ms);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const handleCheck = async (v) => {
    if (v.resource_id && v.start_time && v.end_time) {
      try {
        const info = await api.bookings.check({
          resource_id: v.resource_id,
          start_time: v.start_time[0].format('YYYY-MM-DD HH:mm:ss'),
          end_time: v.start_time[1].format('YYYY-MM-DD HH:mm:ss'),
          billing_unit: v.billing_unit
        });
        setCostInfo(info);
        if (info.conflict) message.warning('该时段已冲突，请重新选择');
      } catch (e) { message.error(e.message); }
    }
  };

  const handleSubmit = async (values) => {
    try {
      await api.bookings.create({
        resource_id: values.resource_id,
        member_id: values.member_id,
        start_time: values.start_time[0].format('YYYY-MM-DD HH:mm:ss'),
        end_time: values.start_time[1].format('YYYY-MM-DD HH:mm:ss'),
        billing_unit: values.billing_unit,
        points_used: values.points_used || 0
      });
      message.success('预订成功');
      setOpen(false);
      form.resetFields();
      setCostInfo(null);
      load();
    } catch (e) { message.error(e.message); }
  };

  const doAction = async (fn, id, okMsg) => {
    try { await fn(id); message.success(okMsg); load(); }
    catch (e) { message.error(e.message); }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '资源', dataIndex: 'resource_name', render: (t, r) => `${typeMap[r.resource_type] || ''} ${t}` },
    { title: '会员', dataIndex: 'member_name' },
    { title: '开始时间', dataIndex: 'start_time' },
    { title: '结束时间', dataIndex: 'end_time' },
    { title: '数量', dataIndex: 'quantity', render: (v, r) => `${v} ${r.billing_unit === 'hour' ? '小时' : r.billing_unit === 'day' ? '天' : '月'}` },
    { title: '费用', dataIndex: 'total_cost', render: v => `¥${v}` },
    { title: '状态', dataIndex: 'status', render: s => <Tag color={(statusMap[s] || {}).color || 'default'}>{(statusMap[s] || {}).label || s}</Tag> },
    {
      title: '操作', width: 280, render: (_, r) => (
        <Space>
          {r.status === 'confirmed' && (
            <>
              <Button size="small" type="primary" onClick={() => doAction(api.bookings.checkin, r.id, '签到成功')}>签到</Button>
              <Popconfirm title="确认取消？（提前60分钟以上可退点）" onConfirm={() => doAction(api.bookings.cancel, r.id, '取消成功')}>
                <Button size="small" danger>取消</Button>
              </Popconfirm>
            </>
          )}
          {r.status === 'checked_in' && <Button size="small" type="primary" onClick={() => doAction(api.bookings.checkout, r.id, '签退成功')}>签退</Button>}
          {r.status === 'confirmed' && <Button size="small" onClick={() => doAction(api.bookings.release, r.id, '已释放')}>超时释放</Button>}
        </Space>
      )
    }
  ];

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">预订管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setOpen(true); form.resetFields(); setCostInfo(null); }}>新建预订</Button>
      </div>
      <Table rowKey="id" loading={loading} dataSource={data} columns={columns} />

      <Modal title="新建预订" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose width={600}>
        <Form form={form} layout="vertical" onFinish={handleSubmit} onValuesChange={handleCheck}>
          <Form.Item name="resource_id" label="资源" rules={[{ required: true }]}>
            <Select showSearch optionFilterProp="label" options={resources.map(r => ({ value: r.id, label: `${typeMap[r.type]} - ${r.name} (¥${r.hourly_rate}/h)` }))} />
          </Form.Item>
          <Form.Item name="member_id" label="会员" rules={[{ required: true }]}>
            <Select showSearch optionFilterProp="label" options={members.map(m => ({ value: m.id, label: `${m.name} (点数:${m.points})` }))} />
          </Form.Item>
          <Form.Item name="start_time" label="时间范围" rules={[{ required: true }]}>
            <DatePicker.RangePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="billing_unit" label="计费方式" rules={[{ required: true }]} initialValue="hour">
            <Select options={[{ value: 'hour', label: '按小时' }, { value: 'day', label: '按日' }, { value: 'month', label: '按月' }]} />
          </Form.Item>
          <Form.Item name="points_used" label="使用点数抵扣" initialValue={0}>
            <InputNumber min={0} />
          </Form.Item>
          {costInfo && (
            <div style={{ padding: 12, background: costInfo.conflict ? '#fff1f0' : '#f6ffed', borderRadius: 6 }}>
              <p>冲突检测：{costInfo.conflict ? <Tag color="red">冲突</Tag> : <Tag color="green">可预订</Tag>}</p>
              {costInfo.cost && <p>预估费用：{costInfo.cost.quantity} 单位 × ¥{costInfo.cost.rate} = <strong>¥{costInfo.cost.total}</strong></p>}
            </div>
          )}
        </Form>
      </Modal>
    </div>
  );
}
