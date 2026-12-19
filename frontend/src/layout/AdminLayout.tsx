import React, { useState } from 'react';
import { Avatar, Button, Drawer, Dropdown, Layout, Menu, theme, type MenuProps } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    CommentOutlined,
    DashboardOutlined,
    HomeOutlined,
    LogoutOutlined,
    MenuFoldOutlined,
    MenuOutlined,
    MenuUnfoldOutlined,
    UserOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/auth-context';

const { Header, Sider, Content } = Layout;

const AdminLayout: React.FC = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const { token } = theme.useToken();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout } = useAuth();

    const getSelectedKey = () => {
        const path = location.pathname;
        if (path.includes('/admin/anime')) return 'anime';
        if (path.includes('/admin/users')) return 'users';
        if (path.includes('/admin/comments')) return 'comments';
        return 'dashboard';
    };

    const pageTitleMap: Record<string, string> = {
        dashboard: '管理仪表盘',
        anime: '番剧管理',
        users: '用户管理',
        comments: '评论审核',
    };
    const selectedKey = getSelectedKey();

    const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
        setDrawerOpen(false);
        switch (key) {
            case 'dashboard':
                navigate('/admin');
                break;
            case 'anime':
                navigate('/admin/anime');
                break;
            case 'users':
                navigate('/admin/users');
                break;
            case 'comments':
                navigate('/admin/comments');
                break;
            case 'home':
                navigate('/');
                break;
            default:
                break;
        }
    };

    const handleUserMenuClick: MenuProps['onClick'] = ({ key }) => {
        if (key === 'logout') {
            logout();
            navigate('/');
        } else if (key === 'home') {
            navigate('/');
        }
    };

    const adminMenuItems: MenuProps['items'] = [
        { key: 'dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
        { key: 'anime', icon: <VideoCameraOutlined />, label: '番剧管理' },
        { key: 'users', icon: <UserOutlined />, label: '用户管理' },
        { key: 'comments', icon: <CommentOutlined />, label: '评论审核' },
    ];

    const mobileMenuItems: MenuProps['items'] = [
        ...adminMenuItems,
        { type: 'divider' as const },
        { key: 'home', icon: <HomeOutlined />, label: '返回前台' },
    ];

    const userMenuItems: MenuProps['items'] = [
        { key: 'home', label: '返回前台', icon: <HomeOutlined /> },
        { type: 'divider' as const },
        { key: 'logout', label: '退出登录', icon: <LogoutOutlined />, danger: true },
    ];

    return (
        <Layout className="admin-layout" style={{ minHeight: '100vh' }}>
            <Sider
                className="desktop-only admin-sider"
                trigger={null}
                collapsible
                collapsed={collapsed}
                theme="dark"
                width={200}
            >
                <div className="admin-sider-logo" onClick={() => navigate('/admin')}>
                    {collapsed ? 'ACG' : 'AniComGo 后台'}
                </div>
                <Menu
                    theme="dark"
                    mode="inline"
                    selectedKeys={[selectedKey]}
                    onClick={handleMenuClick}
                    items={adminMenuItems}
                />
            </Sider>

            <Layout>
                <Header
                    className="admin-header"
                    style={{
                        background: token.colorBgContainer,
                        borderBottomColor: token.colorBorderSecondary,
                    }}
                >
                    <div className="admin-header-left">
                        <Button
                            className="desktop-only admin-collapse-btn"
                            type="text"
                            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                            aria-label="折叠侧边栏"
                            onClick={() => setCollapsed(!collapsed)}
                        />
                        <Button
                            className="mobile-only nav-icon-btn"
                            type="text"
                            icon={<MenuOutlined />}
                            aria-label="打开管理菜单"
                            onClick={() => setDrawerOpen(true)}
                        />
                        <span className="admin-header-title" style={{ color: token.colorTextHeading }}>
                            {pageTitleMap[selectedKey]}
                        </span>
                    </div>

                    <div className="admin-header-right">
                        <span className="desktop-only" style={{ color: token.colorTextSecondary }}>
                            欢迎, {user?.username}
                        </span>
                        <Dropdown
                            menu={{ items: userMenuItems, onClick: handleUserMenuClick }}
                            placement="bottomRight"
                            trigger={['click']}
                        >
                            <button type="button" className="avatar-button" aria-label="管理员菜单">
                                <Avatar
                                    src={user?.avatar_url || undefined}
                                    icon={<UserOutlined />}
                                    style={{ backgroundColor: token.colorPrimary }}
                                />
                            </button>
                        </Dropdown>
                    </div>
                </Header>

                <Content
                    className="admin-content"
                    style={{
                        background: token.colorBgContainer,
                        borderRadius: token.borderRadiusLG,
                    }}
                >
                    <Outlet />
                </Content>
            </Layout>

            <Drawer
                rootClassName="mobile-drawer admin-drawer"
                title="AniComGo 后台"
                placement="left"
                size={280}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
            >
                <div className="drawer-user" style={{ color: token.colorTextSecondary }}>
                    当前管理员：{user?.username}
                </div>
                <Menu
                    mode="inline"
                    selectedKeys={[selectedKey]}
                    items={mobileMenuItems}
                    onClick={handleMenuClick}
                    style={{ borderInlineEnd: 'none', background: 'transparent' }}
                />
            </Drawer>
        </Layout>
    );
};

export default AdminLayout;
