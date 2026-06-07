import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, InputNumber, Tag, message, Popconfirm } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { api } from '../api.js';

const typeMap = { desk: { label: '工位', color: 'blue' }, meeting: { label: '会议室', color: 'green' }, phone: { label: '电话亭', color: 'orange' } };
const statusMap = { active: { label: '启用', color: 'success' }, maintenance: { label: '维护中', color: 'warning' }, inactive: { label: '停用', color: 'default' } };

export default function ResourcesPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try { setData(await api.resources.list()); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const handleSubmit = async (values) => {
    try {
      if (editing) await api.resources.update(editing.id, values);
      else await api.resources.create(values);
      message.success('保存成功');
      setOpen(false);
      setEditing(null);
      form.resetFields();
      load();
    } catch (e) { message.error(e.message); }
  };

  const handleEdit = (rec) => {
    setEditing(rec);
    form.setFieldsValue(rec);
    setOpen(true);
  };

  const handleDelete = async (id) => {
    await api.resources.delete(id);
    message.success('删除成功');
    load();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name' },
    { title: '类型', dataIndex: 'type', render: (t) => <Tag color={(typeMap[t] || {}).color || 'default'}>{(typeMap[t] || {}).label || t}</Tag> },
    { title: '容量', dataIndex: 'capacity' },
    { title: '位置', dataIndex: 'location' },
    { title: '小时单价', dataIndex: 'hourly_rate', render: v => `¥${v}` },
    { title: '日单价', dataIndex: 'daily_rate', render: v => `¥${v}` },
    { title: '月单价', dataIndex: 'monthly_rate', render: v => `¥${v}` },
    { title: '状态', dataIndex: 'status', render: s => <Tag color={(statusMap[s] || {}).color || 'default'}>{(statusMap[s] || {}).label || s}</Tag> },
    {
      title: '操作', width: 160, render: (_, r) => (
        <Space>
          <Button size="small" onClick={() => handleEdit(r)}>编辑</Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleDelete(r.id)}>
            <Button size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">空间资源管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setOpen(true); }}>新增资源</Button>
      </div>
      <Table rowKey="id" loading={loading} dataSource={data} columns={columns} />
      <Modal title={editing ? '编辑资源' : '新增资源'} open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Select options={[{ value: 'desk', label: '工位' }, { value: 'meeting', label: '会议室' }, { value: 'phone', label: '电话亭' }]} />
          </Form.Item>
          <Form.Item name="capacity" label="容量"><InputNumber min={1} /></Form.Item>
          <Form.Item name="location" label="位置"><Input /></Form.Item>
          <Form.Item name="description" label="描述"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item label="计费单价">
            <Space>
              <Form.Item name="hourly_rate" noStyle><InputNumber min={0} addonBefore="时" /></Form.Item>
              <Form.Item name="daily_rate" noStyle><InputNumber min={0} addonBefore="日" /></Form.Item>
              <Form.Item name="monthly_rate" noStyle><InputNumber min={0} addonBefore="月" /></Form.Item>
            </Space>
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="active">
            <Select options={[{ value: 'active', label: '启用' }, { value: 'maintenance', label: '维护中' }, { value: 'inactive', label: '停用' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
