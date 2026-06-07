import React, { useEffect, useState } from 'react';
import { Tabs, List, Button, Card, Space, Modal, Form, Input, Tag, message, Table, Popconfirm, DatePicker, Select, Avatar } from 'antd';
import { PlusOutlined, BellOutlined, CalendarOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api.js';

const priorityMap = { high: 'red', normal: 'blue', low: 'default' };

function Announcements() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const load = async () => setList(await api.community.announcements());
  useEffect(() => { load(); }, []);
  const submit = async (v) => { await api.community.createAnnouncement(v); message.success('发布成功'); setOpen(false); form.resetFields(); load(); };
  const del = async (id) => { await api.community.deleteAnnouncement(id); load(); };

  return (
    <div>
      <div className="page-header">
        <span></span>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>发布公告</Button>
      </div>
      <List
        dataSource={list}
        renderItem={(item) => (
          <List.Item
            actions={[<Popconfirm title="确认删除？" onConfirm={() => del(item.id)}><a>删除</a></Popconfirm>]}
          >
            <List.Item.Meta
              avatar={<BellOutlined style={{ fontSize: 20, color: '#1677ff' }} />}
              title={<Space><Tag color={priorityMap[item.priority]}>{item.priority}</Tag>{item.title}</Space>}
              description={<Space><span>{item.content}</span><span style={{ color: '#999' }}>{item.created_at}</span></Space>}
            />
          </List.Item>
        )}
      />
      <Modal title="发布公告" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true }]}><Input.TextArea rows={4} /></Form.Item>
          <Form.Item name="priority" label="优先级" initialValue="normal">
            <Select options={[{ value: 'low', label: '低' }, { value: 'normal', label: '普通' }, { value: 'high', label: '紧急' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function Events() {
  const [list, setList] = useState([]);
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(false);
  const [regOpen, setRegOpen] = useState(false);
  const [regListOpen, setRegListOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [regs, setRegs] = useState([]);
  const [form] = Form.useForm();
  const [regForm] = Form.useForm();

  const load = async () => {
    const [evs, ms] = await Promise.all([api.community.events(), api.members.list()]);
    setList(evs); setMembers(ms);
  };
  useEffect(() => { load(); }, []);

  const submit = async (v) => {
    await api.community.createEvent({
      ...v,
      start_time: v.time[0].format('YYYY-MM-DD HH:mm:ss'),
      end_time: v.time[1].format('YYYY-MM-DD HH:mm:ss')
    });
    message.success('活动创建成功');
    setOpen(false); form.resetFields(); load();
  };

  const register = async (v) => {
    await api.community.registerEvent(current.id, v);
    message.success('报名成功');
    setRegOpen(false); regForm.resetFields(); load();
  };

  const viewRegs = async (id) => {
    setRegs(await api.community.getRegistrations(id));
    setRegListOpen(true);
  };

  return (
    <div>
      <div className="page-header">
        <span></span>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>创建活动</Button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {list.map(ev => (
          <Card key={ev.id} hoverable>
            <Space align="center" style={{ marginBottom: 12 }}>
              <CalendarOutlined style={{ fontSize: 24, color: '#1677ff' }} />
              <h3 style={{ margin: 0 }}>{ev.title}</h3>
            </Space>
            <p><strong>时间：</strong>{ev.start_time} ~ {ev.end_time}</p>
            <p><strong>地点：</strong>{ev.location || '-'}</p>
            <p><strong>人数：</strong>{ev.registered_count}/{ev.capacity}</p>
            <p>{ev.description}</p>
            <Space>
              <Button size="small" type="primary" onClick={() => { setCurrent(ev); setRegOpen(true); }}>我要报名</Button>
              <Button size="small" onClick={() => viewRegs(ev.id)}>报名名单 ({ev.registered_count})</Button>
            </Space>
          </Card>
        ))}
      </div>

      <Modal title="创建活动" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="title" label="活动标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="description" label="描述"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="location" label="地点"><Input /></Form.Item>
          <Form.Item name="time" label="起止时间" rules={[{ required: true }]}>
            <DatePicker.RangePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="capacity" label="容量"><Input type="number" /></Form.Item>
        </Form>
      </Modal>

      <Modal title="活动报名" open={regOpen} onCancel={() => setRegOpen(false)} onOk={() => regForm.submit()} destroyOnClose>
        <Form form={regForm} layout="vertical" onFinish={register}>
          <Form.Item name="member_id" label="选择会员" rules={[{ required: true }]}>
            <Select showSearch optionFilterProp="label" options={members.map(m => ({ value: m.id, label: m.name }))} />
          </Form.Item>
          <Form.Item name="name" label="报名人姓名" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="联系电话"><Input /></Form.Item>
        </Form>
      </Modal>

      <Modal title="报名名单" open={regListOpen} onCancel={() => setRegListOpen(false)} footer={null} width={520}>
        <Table size="small" rowKey="id" dataSource={regs}
          columns={[
            { title: '姓名', dataIndex: 'name' },
            { title: '电话', dataIndex: 'phone' },
            { title: '报名时间', dataIndex: 'created_at' }
          ]} pagination={false} />
      </Modal>
    </div>
  );
}

function Visitors() {
  const [list, setList] = useState([]);
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const load = async () => {
    const [vs, ms] = await Promise.all([api.community.visitors(), api.members.list()]);
    setList(vs); setMembers(ms);
  };
  useEffect(() => { load(); }, []);
  const submit = async (v) => { await api.community.createVisitor(v); message.success('登记成功'); setOpen(false); form.resetFields(); load(); };
  const checkout = async (id) => { await api.community.checkoutVisitor(id); message.success('已签退'); load(); };

  return (
    <div>
      <div className="page-header">
        <span></span>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>访客登记</Button>
      </div>
      <Table rowKey="id" dataSource={list}
        columns={[
          { title: '访客姓名', dataIndex: 'name', render: t => <Space><Avatar icon={<UserOutlined />} />{t}</Space> },
          { title: '电话', dataIndex: 'phone' },
          { title: '公司', dataIndex: 'company' },
          { title: '被访人', dataIndex: 'host_name' },
          { title: '来访事由', dataIndex: 'purpose' },
          { title: '签到时间', dataIndex: 'check_in' },
          { title: '签退时间', dataIndex: 'check_out', render: t => t || <Tag color="orange">在场</Tag> },
          { title: '操作', render: (_, r) => !r.check_out && <Button size="small" onClick={() => checkout(r.id)}>签退</Button> }
        ]} />
      <Modal title="访客登记" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="name" label="访客姓名" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="电话"><Input /></Form.Item>
          <Form.Item name="company" label="公司"><Input /></Form.Item>
          <Form.Item name="host_member_id" label="被访会员">
            <Select showSearch optionFilterProp="label" options={members.map(m => ({ value: m.id, label: m.name }))} />
          </Form.Item>
          <Form.Item name="purpose" label="来访事由"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default function CommunityPage() {
  return (
    <div className="page">
      <h2 className="page-title" style={{ marginBottom: 16 }}>社区运营</h2>
      <Tabs items={[
        { key: 'a', label: '公告', children: <Announcements /> },
        { key: 'e', label: '活动', children: <Events /> },
        { key: 'v', label: '访客登记', children: <Visitors /> }
      ]} />
    </div>
  );
}
