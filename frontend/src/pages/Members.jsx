import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Form, Input, Select, InputNumber, Tag, message, Popconfirm, Input as AntInput, Drawer, Divider } from 'antd';
import { PlusOutlined, EyeOutlined } from '@ant-design/icons';
import { api } from '../api.js';

const typeMap = { individual: { label: '个人会员', color: 'blue' }, enterprise: { label: '企业会员', color: 'purple' } };
const statusMap = { active: { label: '正常', color: 'success' }, suspended: { label: '暂停', color: 'warning' }, expired: { label: '过期', color: 'default' } };
const accessMap = { 1: '基础', 2: '标准', 3: '高级' };

export default function MembersPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form] = Form.useForm();
  const [ptForm] = Form.useForm();
  const [pkgForm] = Form.useForm();
  const [ptOpen, setPtOpen] = useState(false);
  const [pkgOpen, setPkgOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await api.members.list({ keyword })); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [keyword]);

  const handleSubmit = async (values) => {
    try {
      if (editing) await api.members.update(editing.id, values);
      else await api.members.create(values);
      message.success('保存成功');
      setOpen(false);
      load();
    } catch (e) { message.error(e.message); }
  };

  const handleDelete = async (id) => {
    await api.members.delete(id);
    message.success('删除成功');
    load();
  };

  const handleView = async (id) => {
    const d = await api.members.get(id);
    setDetail(d);
  };

  const handleAdjustPoints = async (values) => {
    await api.members.adjustPoints(detail.id, values.delta, values.reason);
    message.success('调整成功');
    setPtOpen(false);
    ptForm.resetFields();
    handleView(detail.id);
    load();
  };

  const handleAddPackage = async (values) => {
    await api.members.addPackage(detail.id, values);
    message.success('添加成功');
    setPkgOpen(false);
    pkgForm.resetFields();
    handleView(detail.id);
    load();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '类型', dataIndex: 'type', render: t => <Tag color={(typeMap[t] || {}).color || 'default'}>{(typeMap[t] || {}).label || t}</Tag> },
    { title: '名称', dataIndex: 'name' },
    { title: '公司', dataIndex: 'company' },
    { title: '手机号', dataIndex: 'phone' },
    { title: '剩余点数', dataIndex: 'points', render: v => <Tag color="gold">{v}</Tag> },
    { title: '门禁等级', dataIndex: 'access_level', render: v => accessMap[v] },
    { title: '状态', dataIndex: 'status', render: s => <Tag color={(statusMap[s] || {}).color || 'default'}>{(statusMap[s] || {}).label || s}</Tag> },
    {
      title: '操作', width: 200, render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => handleView(r.id)}>详情</Button>
          <Button size="small" onClick={() => { setEditing(r); form.setFieldsValue(r); setOpen(true); }}>编辑</Button>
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
        <h2 className="page-title">会员管理</h2>
        <Space>
          <AntInput.Search placeholder="搜索姓名/公司/手机" allowClear onSearch={setKeyword} style={{ width: 260 }} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setOpen(true); }}>新增会员</Button>
        </Space>
      </div>
      <Table rowKey="id" loading={loading} dataSource={data} columns={columns} />

      <Modal title={editing ? '编辑会员' : '新增会员'} open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="type" label="类型" rules={[{ required: true }]}>
            <Select options={[{ value: 'individual', label: '个人' }, { value: 'enterprise', label: '企业' }]} />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="company" label="公司"><Input /></Form.Item>
          <Form.Item name="email" label="邮箱"><Input /></Form.Item>
          <Form.Item name="phone" label="电话"><Input /></Form.Item>
          <Form.Item name="points" label="初始点数"><InputNumber min={0} /></Form.Item>
          <Form.Item name="access_level" label="门禁等级" initialValue={1}>
            <Select options={[{ value: 1, label: '基础' }, { value: 2, label: '标准' }, { value: 3, label: '高级' }]} />
          </Form.Item>
          <Form.Item name="status" label="状态" initialValue="active">
            <Select options={[{ value: 'active', label: '正常' }, { value: 'suspended', label: '暂停' }, { value: 'expired', label: '过期' }]} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer title="会员详情" width={560} open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <div>
            <p><strong>类型：</strong>{(typeMap[detail.type] || {label: detail.type}).label}</p>
            <p><strong>名称：</strong>{detail.name}</p>
            <p><strong>剩余点数：</strong><Tag color="gold">{detail.points}</Tag></p>
            <p><strong>门禁等级：</strong>{accessMap[detail.access_level]}</p>
            <Space>
              <Button onClick={() => setPtOpen(true)}>调整点数</Button>
              <Button type="primary" onClick={() => setPkgOpen(true)}>购买点数包</Button>
            </Space>
            <Divider orientation="left">点数包记录</Divider>
            <Table size="small" rowKey="id" dataSource={detail.packages || []}
              columns={[
                { title: '名称', dataIndex: 'name' },
                { title: '点数', dataIndex: 'points' },
                { title: '价格', dataIndex: 'price', render: v => `¥${v}` },
                { title: '到期日', dataIndex: 'expire_date' }
              ]} pagination={false} />
          </div>
        )}
        <Modal title="调整点数" open={ptOpen} onCancel={() => setPtOpen(false)} onOk={() => ptForm.submit()} destroyOnClose>
          <Form form={ptForm} layout="vertical" onFinish={handleAdjustPoints}>
            <Form.Item name="delta" label="点数变动（正数增加，负数减少）" rules={[{ required: true }]}><InputNumber /></Form.Item>
            <Form.Item name="reason" label="备注"><Input /></Form.Item>
          </Form>
        </Modal>
        <Modal title="购买点数包" open={pkgOpen} onCancel={() => setPkgOpen(false)} onOk={() => pkgForm.submit()} destroyOnClose>
          <Form form={pkgForm} layout="vertical" onFinish={handleAddPackage}>
            <Form.Item name="name" label="包名称" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="points" label="点数" rules={[{ required: true }]}><InputNumber min={1} /></Form.Item>
            <Form.Item name="price" label="价格" rules={[{ required: true }]}><InputNumber min={0} /></Form.Item>
          </Form>
        </Modal>
      </Drawer>
    </div>
  );
}
