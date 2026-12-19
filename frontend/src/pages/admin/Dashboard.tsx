import React, { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Col, Row, Spin, Statistic, theme } from 'antd';
import {
    CommentOutlined,
    ReloadOutlined,
    TeamOutlined,
    UserOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons';
import animeService from '../../services/animeService';
import userService from '../../services/userService';
import commentService from '../../services/commentService';
import { getApiErrorMessage } from '../../services/apiTypes';

interface DashboardStats {
    totalAnimes: number;
    ongoingAnimes: number;
    completedAnimes: number;
    totalUsers: number;
    activeUsers: number;
    disabledUsers: number;
    totalComments: number;
}

const initialStats: DashboardStats = {
    totalAnimes: 0,
    ongoingAnimes: 0,
    completedAnimes: 0,
    totalUsers: 0,
    activeUsers: 0,
    disabledUsers: 0,
    totalComments: 0,
};

const AdminDashboard: React.FC = () => {
    const { token } = theme.useToken();
    const { message } = App.useApp();
    const [stats, setStats] = useState<DashboardStats>(initialStats);
    const [loading, setLoading] = useState(true);

    const loadStats = useCallback(async () => {
        setLoading(true);
        try {
            const [allAnimes, ongoingAnimes, completedAnimes, users, activeUsers, disabledUsers, comments] =
                await Promise.all([
                    animeService.getAnimes(1, 1),
                    animeService.getAnimes(1, 1, undefined, 1),
                    animeService.getAnimes(1, 1, undefined, 2),
                    userService.getUsers(1, 1),
                    userService.getUsers(1, 1, { status: 1 }),
                    userService.getUsers(1, 1, { status: 0 }),
                    commentService.getCommentsToAudit(1, 1),
                ]);
            setStats({
                totalAnimes: allAnimes.total,
                ongoingAnimes: ongoingAnimes.total,
                completedAnimes: completedAnimes.total,
                totalUsers: users.total,
                activeUsers: activeUsers.total,
                disabledUsers: disabledUsers.total,
                totalComments: comments.total,
            });
        } catch (error) {
            message.error(getApiErrorMessage(error, '加载统计数据失败'));
        } finally {
            setLoading(false);
        }
    }, [message]);

    useEffect(() => {
        void loadStats();
    }, [loadStats]);

    const cardStyle = {
        backgroundColor: token.colorBgContainer,
        borderColor: token.colorBorderSecondary,
    };

    return (
        <div>
            <div className="admin-dashboard-page-header">
                <h2 style={{ color: token.colorTextHeading }}>管理仪表盘</h2>
                <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void loadStats()}>
                    刷新数据
                </Button>
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', padding: '64px 0' }}>
                    <Spin size="large" />
                </div>
            ) : (
                <>
                    <Row gutter={[12, 16]}>
                        <Col xs={12} md={6}>
                            <Card className="admin-dashboard-card" style={cardStyle}>
                                <Statistic
                                    title="番剧总数"
                                    value={stats.totalAnimes}
                                    prefix={<VideoCameraOutlined />}
                                    styles={{ content: { color: token.colorPrimary } }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card className="admin-dashboard-card" style={cardStyle}>
                                <Statistic
                                    title="用户总数"
                                    value={stats.totalUsers}
                                    prefix={<TeamOutlined />}
                                    styles={{ content: { color: token.colorInfo } }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card className="admin-dashboard-card" style={cardStyle}>
                                <Statistic
                                    title="评论总数"
                                    value={stats.totalComments}
                                    prefix={<CommentOutlined />}
                                    styles={{ content: { color: token.colorSuccess } }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card className="admin-dashboard-card" style={cardStyle}>
                                <Statistic
                                    title="已完结番剧"
                                    value={stats.completedAnimes}
                                    prefix={<UserOutlined />}
                                    styles={{ content: { color: token.colorWarning } }}
                                />
                            </Card>
                        </Col>
                    </Row>

                    <Row gutter={[12, 16]} style={{ marginTop: 16 }}>
                        <Col xs={24} md={12}>
                            <Card title="番剧状态分布" className="admin-dashboard-card" style={cardStyle}>
                                <Row gutter={16}>
                                    <Col xs={12}>
                                        <Statistic title="连载中" value={stats.ongoingAnimes} />
                                    </Col>
                                    <Col xs={12}>
                                        <Statistic title="已完结" value={stats.completedAnimes} />
                                    </Col>
                                </Row>
                            </Card>
                        </Col>
                        <Col xs={24} md={12}>
                            <Card title="用户状态分布" className="admin-dashboard-card" style={cardStyle}>
                                <Row gutter={16}>
                                    <Col xs={12}>
                                        <Statistic
                                            title="正常"
                                            value={stats.activeUsers}
                                            styles={{ content: { color: token.colorSuccess } }}
                                        />
                                    </Col>
                                    <Col xs={12}>
                                        <Statistic
                                            title="禁用"
                                            value={stats.disabledUsers}
                                            styles={{ content: { color: token.colorError } }}
                                        />
                                    </Col>
                                </Row>
                            </Card>
                        </Col>
                    </Row>
                </>
            )}
        </div>
    );
};

export default AdminDashboard;
