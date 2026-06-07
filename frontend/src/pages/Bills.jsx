import React, { useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Tag, message, DatePicker, Descriptions, Drawer } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api.js';

const statusMap = { pending: { label: '待支付', color: 'orange' }, paid: { label: '已支付', color: 'green' }, overdue: { label: '逾期', color: 'red' } };

export default function BillsPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [genOpen, setGenOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await api.bills.list()); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const generate = async (d) => {
    const period = dayjs(d).format('YYYY-MM');
    try {
      const r = await api.bills.generate(period);
      message.success(`成功生成 ${r.count} 张账单`);
      setGenOpen(false);
      load();
    } catch (e) { message.error(e.message); }
  };

  const viewDetail = async (id) => {
    setDetail(await api.bills.get(id));
  };

  const pay = async (id) => {
    await api.bills.pay(id);
    message.success('支付成功');
    load();
  };

  const uploadInvoice = async (id) => {
    const url = `https://example.com/invoice/${id}.pdf`;
    await api.bills.invoice(id, url);
    message.success('已关联发票占位');
    load();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '会员', dataIndex: 'member_name' },
    { title: '账期', dataIndex: 'period' },
    { title: '小计', dataIndex: 'subtotal', render: v => `¥${v}` },
    { title: '超额使用费', dataIndex: 'overtime_charge', render: v => `¥${v}` },
    { title: '合计', dataIndex: 'total', render: v => <strong>¥{v}</strong> },
    { title: '状态', dataIndex: 'status', render: s => <Tag color={(statusMap[s] || {}).color || 'default'}>{(statusMap[s] || {}).label || s}</Tag> },
    { title: '发票', dataIndex: 'invoice_url', render: u => u ? <Tag color="blue">已开具</Tag> : '-' },
    {
      title: '操作', width: 240, render: (_, r) => (
        <Space>
          <Button size="small" icon={<FileTextOutlined />} onClick={() => viewDetail(r.id)}>明细</Button>
          {r.status === 'pending' && <Button size="small" type="primary" onClick={() => pay(r.id)}>标记支付</Button>}
          {!r.invoice_url && <Button size="small" onClick={() => uploadInvoice(r.id)}>生成发票</Button>}
        </Space>
      )
    }
  ];

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">账单中心</h2>
        <Button type="primary" onClick={() => setGenOpen(true)}>批量生成周期账单</Button>
      </div>
      <Table rowKey="id" loading={loading} dataSource={data} columns={columns} />

      <Modal title="选择账期" open={genOpen} onCancel={() => setGenOpen(false)} footer={null}>
        <DatePicker picker="month" onChange={(d) => d && generate(d)} style={{ width: '100%' }} placeholder="选择账期月份" />
      </Modal>

      <Drawer title="账单明细" width={600} open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <div>
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="账单ID">{detail.id}</Descriptions.Item>
              <Descriptions.Item label="会员">{detail.member_name}</Descriptions.Item>
              <Descriptions.Item label="账期">{detail.period}</Descriptions.Item>
              <Descriptions.Item label="小计">¥{detail.subtotal}</Descriptions.Item>
              <Descriptions.Item label="超额使用费">¥{detail.overtime_charge}</Descriptions.Item>
              <Descriptions.Item label="合计"><strong style={{ color: '#f5222d' }}>¥{detail.total}</strong></Descriptions.Item>
              <Descriptions.Item label="状态"><Tag color={(statusMap[detail.status] || {color: 'default'}).color}>{(statusMap[detail.status] || {label: detail.status}).label}</Tag></Descriptions.Item>
              <Descriptions.Item label="发票">{detail.invoice_url || '未开具'}</Descriptions.Item>
            </Descriptions>
            <h4 style={{ marginTop: 20 }}>账单明细</h4>
            <Table size="small" rowKey="id" dataSource={detail.items || []}
              columns={[
                { title: '描述', dataIndex: 'description' },
                { title: '关联预订', dataIndex: 'booking_id', render: v => v || '-' },
                { title: '金额', dataIndex: 'amount', render: v => `¥${v}` }
              ]} pagination={false} />
          </div>
        )}
      </Drawer>
    </div>
  );
}
