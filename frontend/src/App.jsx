import React from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import {
  ApartmentOutlined,
  TeamOutlined,
  CalendarOutlined,
  FileTextOutlined,
  ShareAltOutlined,
  BarChartOutlined
} from '@ant-design/icons';
import ResourcesPage from './pages/Resources.jsx';
import MembersPage from './pages/Members.jsx';
import BookingsPage from './pages/Bookings.jsx';
import BillsPage from './pages/Bills.jsx';
import CommunityPage from './pages/Community.jsx';
import OperationsPage from './pages/Operations.jsx';

const { Header, Sider, Content } = Layout;

const menuItems = [
  { key: '/resources', icon: <ApartmentOutlined />, label: <Link to="/resources">空间资源</Link> },
  { key: '/members', icon: <TeamOutlined />, label: <Link to="/members">会员管理</Link> },
  { key: '/bookings', icon: <CalendarOutlined />, label: <Link to="/bookings">预订管理</Link> },
  { key: '/bills', icon: <FileTextOutlined />, label: <Link to="/bills">账单中心</Link> },
  { key: '/community', icon: <ShareAltOutlined />, label: <Link to="/community">社区运营</Link> },
  { key: '/operations', icon: <BarChartOutlined />, label: <Link to="/operations">运营数据</Link> }
];

export default function App() {
  const location = useLocation();
  const selectedKey = '/' + (location.pathname.split('/')[1] || 'resources');

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={200}>
        <div style={{ color: '#fff', padding: '20px 16px', fontSize: 18, fontWeight: 600, borderBottom: '1px solid #333' }}>
          Coworking 空间
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[selectedKey]} items={menuItems} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #e8e8e8', display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 500 }}>共享办公空间预订管理系统</span>
        </Header>
        <Content style={{ padding: 0, background: '#f5f7fa' }}>
          <Routes>
            <Route path="/" element={<ResourcesPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/members" element={<MembersPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/bills" element={<BillsPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/operations" element={<OperationsPage />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}
