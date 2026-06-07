import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, DatePicker, Spin } from 'antd';
import ReactECharts from 'echarts-for-react';
import { api } from '../api.js';
import dayjs from 'dayjs';

export default function OperationsPage() {
  const [range, setRange] = useState([dayjs().startOf('month'), dayjs()]);
  const [occupancy, setOccupancy] = useState(null);
  const [peak, setPeak] = useState([]);
  const [retention, setRetention] = useState(null);
  const [revenue, setRevenue] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [occ, pk, rt, rv] = await Promise.all([
        api.operations.occupancy({ start: range[0].format('YYYY-MM-DD'), end: range[1].format('YYYY-MM-DD') }),
        api.operations.peakHours(),
        api.operations.retention(),
        api.operations.revenue()
      ]);
      setOccupancy(occ); setPeak(pk); setRetention(rt); setRevenue(rv);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [range[0].valueOf(), range[1].valueOf()]);

  const revenueOption = {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: revenue.map(r => r.month).reverse() },
    yAxis: { type: 'value' },
    series: [{ name: '营收', type: 'bar', data: revenue.map(r => r.revenue).reverse(), itemStyle: { color: '#1677ff' } }]
  };

  const peakOption = {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: peak.map(p => `${p.hour}:00`) },
    yAxis: { type: 'value' },
    series: [{ name: '预订数', type: 'line', smooth: true, areaStyle: {}, data: peak.map(p => p.cnt), itemStyle: { color: '#52c41a' } }]
  };

  const typePie = {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie', radius: ['40%', '70%'],
      data: (occupancy?.by_type || []).map(t => ({ value: t.total, name: { desk: '工位', meeting: '会议室', phone: '电话亭' }[t.type] || t.type }))
    }]
  };

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">运营数据看板</h2>
        <DatePicker.RangePicker value={range} onChange={(v) => v && setRange(v)} />
      </div>
      <Spin spinning={loading}>
        <Row gutter={[16, 16]}>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="空间出租率" value={occupancy?.occupancy_rate || 0} suffix="%" /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="周期预订数" value={occupancy?.total_bookings || 0} /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="会员总数" value={retention?.total_members || 0} /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="30天留存率" value={retention?.retention_rate || 0} suffix="%" /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="活跃会员(30天)" value={retention?.active_in_30d || 0} /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="本月新增会员" value={retention?.new_this_month || 0} /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="空间总数" value={occupancy?.total_resources || 0} /></Card>
          </Col>
          <Col span={6}>
            <Card className="stat-card"><Statistic title="过期会员" value={retention?.expired_members || 0} valueStyle={{ color: '#ff4d4f' }} /></Card>
          </Col>

          <Col span={12}>
            <Card title="月度营收趋势"><ReactECharts option={revenueOption} style={{ height: 320 }} /></Card>
          </Col>
          <Col span={12}>
            <Card title="热门时段分布（近30天）"><ReactECharts option={peakOption} style={{ height: 320 }} /></Card>
          </Col>
          <Col span={12}>
            <Card title="预订类型占比"><ReactECharts option={typePie} style={{ height: 320 }} /></Card>
          </Col>
          <Col span={12}>
            <Card title="会员留存概览">
              <div style={{ padding: '20px 0' }}>
                <p>总会员：<strong>{retention?.total_members || 0}</strong></p>
                <p>正常状态：<strong style={{ color: '#52c41a' }}>{retention?.active_members || 0}</strong></p>
                <p>近30天活跃：<strong>{retention?.active_in_30d || 0}</strong></p>
                <p>本月新增：<strong style={{ color: '#1677ff' }}>{retention?.new_this_month || 0}</strong></p>
                <p>过期会员：<strong style={{ color: '#ff4d4f' }}>{retention?.expired_members || 0}</strong></p>
                <p style={{ marginTop: 12, fontSize: 16 }}>留存率：<strong style={{ color: '#1677ff' }}>{retention?.retention_rate || 0}%</strong></p>
              </div>
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
}
