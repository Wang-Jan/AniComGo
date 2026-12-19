import React, { useState } from 'react';
import {
    Avatar,
    Button,
    Drawer,
    Dropdown,
    Input,
    Layout,
    Menu,
    theme,
    type MenuProps,
} from 'antd';
import {
    CheckCircleOutlined,
    FireOutlined,
    HeartFilled,
    LoginOutlined,
    LogoutOutlined,
    MenuOutlined,
    SearchOutlined,
    SettingOutlined,
    UserOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context';

const { Header } = Layout;

const routeByMenuKey: Record<string, string> = {
    '1': '/',
    '2': '/season',
    '3': '/watchlist',
};

const menuKeyByPath: Record<string, string> = {
    '/': '1',
    '/season': '2',
    '/watchlist': '3',
};

const NavPage: React.FC = () => {
    const { token } = theme.useToken();
    const location = useLocation();
    const navigate = useNavigate();
    const { isAuthenticated, user, openLoginModal, logout } = useAuth();
    const [searchQuery, setSearchQuery] = useState('');
    const [drawerOpen, setDrawerOpen] = useState(false);

    const activeTab = menuKeyByPath[location.pathname] ?? '';

    const handleMenuClick: MenuProps['onClick'] = (e) => {
        navigate(routeByMenuKey[e.key] ?? '/');
    };

    const submitSearch = () => {
        const keyword = searchQuery.trim();
        if (keyword) {
            setDrawerOpen(false);
            navigate(`/search?q=${encodeURIComponent(keyword)}`);
        }
    };

    const handleUserMenuClick: MenuProps['onClick'] = ({ key }) => {
        if (key === 'admin') {
            navigate('/admin');
        } else if (key === 'profile') {
            navigate('/profile');
        } else if (key === 'logout') {
            logout();
            navigate('/');
        }
    };

    const userMenuItems: MenuProps['items'] = [
        ...(user?.role === 1
            ? [
                { key: 'admin', label: '管理后台', icon: <SettingOutlined /> },
                { type: 'divider' as const },
            ]
            : []),
        { key: 'profile', label: '个人中心', icon: <UserOutlined /> },
        { type: 'divider' as const },
        { key: 'logout', label: '退出登录', icon: <LogoutOutlined />, danger: true },
    ];

    const mobileMenuItems: MenuProps['items'] = [
        { key: 'home', icon: <FireOutlined />, label: '热门番剧' },
        { key: 'season', icon: <VideoCameraOutlined />, label: '本季新番' },
        { key: 'watchlist', icon: <HeartFilled />, label: '我的追番' },
        ...(isAuthenticated
            ? [
                { key: 'profile', icon: <UserOutlined />, label: '个人中心' },
                ...(user?.role === 1
                    ? [{ key: 'admin', icon: <SettingOutlined />, label: '管理后台' }]
                    : []),
                { type: 'divider' as const },
                { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
            ]
            : [
                { type: 'divider' as const },
                { key: 'login', icon: <LoginOutlined />, label: '登录 / 注册' },
            ]),
    ];

    const handleMobileMenuClick: MenuProps['onClick'] = ({ key }) => {
        setDrawerOpen(false);
        switch (key) {
            case 'home':
                navigate('/');
                break;
            case 'season':
                navigate('/season');
                break;
            case 'watchlist':
                navigate('/watchlist');
                break;
            case 'profile':
                navigate('/profile');
                break;
            case 'admin':
                navigate('/admin');
                break;
            case 'login':
                openLoginModal();
                break;
            case 'logout':
                logout();
                navigate('/');
                break;
            default:
                break;
        }
    };

    const activeMobileKey = (() => {
        if (location.pathname === '/') return 'home';
        if (location.pathname.startsWith('/season')) return 'season';
        if (location.pathname.startsWith('/watchlist')) return 'watchlist';
        if (location.pathname.startsWith('/profile')) return 'profile';
        if (location.pathname.startsWith('/admin')) return 'admin';
        return '';
    })();

    return (
        <>
            <Header
                className="site-header"
                style={{
                    background: token.colorBgContainer,
                    borderBottomColor: token.colorBorderSecondary,
                    boxShadow: token.boxShadowTertiary,
                }}
            >
                <div className="site-header-inner">
                    <Button
                        className="mobile-only nav-icon-btn"
                        type="text"
                        icon={<MenuOutlined />}
                        aria-label="打开导航菜单"
                        onClick={() => setDrawerOpen(true)}
                    />

                    <div
                        className="site-logo"
                        style={{ color: token.colorPrimary }}
                        onClick={() => navigate('/')}
                    >
                        AniComGo
                    </div>

                    <Menu
                        className="desktop-only site-nav-menu"
                        mode="horizontal"
                        selectedKeys={activeTab ? [activeTab] : []}
                        onClick={handleMenuClick}
                        items={[
                            { key: '1', icon: <FireOutlined />, label: '热门番剧' },
                            { key: '2', icon: <VideoCameraOutlined />, label: '本季新番' },
                            { key: '3', icon: <HeartFilled />, label: '我的追番' },
                        ]}
                    />

                    <div className="site-header-actions">
                        <Input
                            className="desktop-only site-search"
                            aria-label="搜索番剧"
                            placeholder="搜下你想看的..."
                            prefix={<SearchOutlined style={{ color: token.colorTextDescription }} />}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onPressEnter={submitSearch}
                            style={{
                                backgroundColor: token.colorFillAlter,
                                border: 'none',
                            }}
                        />

                        <Button
                            className="mobile-only nav-icon-btn"
                            type="text"
                            icon={<SearchOutlined />}
                            aria-label="搜索番剧"
                            onClick={() => navigate('/search')}
                        />

                        {isAuthenticated ? (
                            <Dropdown
                                menu={{ items: userMenuItems, onClick: handleUserMenuClick }}
                                placement="bottomRight"
                                trigger={['click']}
                            >
                                <button
                                    type="button"
                                    className="avatar-button"
                                    aria-label="用户菜单"
                                >
                                    <Avatar
                                        src={user?.avatar_url || undefined}
                                        icon={<UserOutlined />}
                                        style={{ backgroundColor: token.colorPrimary }}
                                    />
                                </button>
                            </Dropdown>
                        ) : (
                            <>
                                <Button
                                    className="desktop-only"
                                    type="primary"
                                    shape="round"
                                    onClick={openLoginModal}
                                >
                                    登录
                                </Button>
                                <Button
                                    className="mobile-only"
                                    type="primary"
                                    shape="round"
                                    onClick={openLoginModal}
                                >
                                    登录
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </Header>

            <Drawer
                rootClassName="mobile-drawer"
                title="AniComGo"
                placement="left"
                size={280}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
            >
                <div className="drawer-search">
                    <Input.Search
                        aria-label="搜索番剧"
                        placeholder="搜索番剧..."
                        allowClear
                        enterButton="搜索"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onSearch={submitSearch}
                    />
                </div>
                <Menu
                    mode="inline"
                    selectedKeys={activeMobileKey ? [activeMobileKey] : []}
                    items={mobileMenuItems}
                    onClick={handleMobileMenuClick}
                    style={{ borderInlineEnd: 'none', background: 'transparent' }}
                />
                {isAuthenticated && (
                    <div style={{ marginTop: 16, padding: '0 12px', opacity: 0.7, fontSize: 13 }}>
                        <CheckCircleOutlined style={{ marginRight: 6 }} />
                        当前用户：{user?.username}
                    </div>
                )}
            </Drawer>

            <Outlet />
        </>
    );
};

export default NavPage;
