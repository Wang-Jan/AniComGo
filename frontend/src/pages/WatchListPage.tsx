import React, { useEffect, useMemo, useState } from 'react';
import { App, Button, Col, Empty, Row, Spin, Tabs, theme } from 'antd';
import { CheckCircleOutlined, FireOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context';
import userService from '../services/userService';
import type { Collection } from '../data/Model';
import AnimeCardProgress from '../components/AnimeCardProgress';
import PageLayout from '../components/PageLayout';
import { getUpdateInfo } from '../utils/animeUtils';
import { processUserWatchList } from '../utils/watchListUtils';

const WatchListPage: React.FC = () => {
    const { token } = theme.useToken();
    const { message } = App.useApp();
    const navigate = useNavigate();
    const { isAuthenticated, openLoginModal } = useAuth();
    const [collections, setCollections] = useState<Collection[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchCollections = async () => {
            if (!isAuthenticated) {
                setCollections([]);
                return;
            }
            setLoading(true);
            try {
                const data = await userService.getCollections();
                setCollections(data);
            } catch {
                message.error('获取追番列表失败');
            } finally {
                setLoading(false);
            }
        };
        fetchCollections();
    }, [isAuthenticated, message]);

    const { watching, completed } = useMemo(() => {
        const validCollections = collections.filter((c) => c.anime);
        return processUserWatchList(validCollections);
    }, [collections]);

    const handleProgressUpdate = async (collectionId: number, animeId: number, newProgress: number) => {
        setCollections((prev) =>
            prev.map((c) => (c.id === collectionId ? { ...c, progress: newProgress } : c))
        );

        try {
            const success = await userService.updateCollectionProgress(animeId, newProgress);
            if (!success) {
                message.error('更新进度失败');
                const data = await userService.getCollections();
                setCollections(data);
            } else {
                message.success(`更新进度至第 ${newProgress} 话`);
            }
        } catch {
            message.error('更新进度异常');
        }
    };

    const renderCollectionGrid = (items: Collection[], emptyText: string) => {
        if (items.length === 0) {
            return <Empty description={emptyText} style={{ padding: '32px 0' }} />;
        }
        return (
            <Row gutter={[{ xs: 12, md: 16 }, { xs: 16, md: 20 }]}>
                {items.map((collection) => (
                    <Col xs={24} md={12} lg={8} key={collection.id}>
                        <AnimeCardProgress
                            title={collection.anime?.title || ''}
                            poster={collection.anime?.poster_url || ''}
                            rating={collection.anime?.rating || 0}
                            tags={collection.anime?.tags.map((tag) => tag.name) || []}
                            updateInfo={getUpdateInfo(collection.anime!)}
                            mode={collection.anime && collection.progress < collection.anime.total_episodes ? 'watching' : 'completed'}
                            progress={collection.progress}
                            totalEpisodes={collection.anime?.total_episodes}
                            userRating={collection.rating}
                            onCardClick={() => navigate(`/anime/${collection.anime!.id}`)}
                            onUpdateProgress={(newVal) =>
                                handleProgressUpdate(collection.id, collection.anime!.id, newVal)
                            }
                        />
                    </Col>
                ))}
            </Row>
        );
    };

    if (!isAuthenticated) {
        return (
            <PageLayout>
                <div
                    className="page-card"
                    style={{ textAlign: 'center', backgroundColor: token.colorBgContainer }}
                >
                    <Empty description="请先登录查看您的追番列表" />
                    <Button type="primary" onClick={openLoginModal} style={{ marginTop: 16 }}>
                        去登录
                    </Button>
                </div>
            </PageLayout>
        );
    }

    return (
        <PageLayout>
            <div className="page-card page-tabs" style={{ backgroundColor: token.colorBgContainer }}>
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <Spin size="large" />
                    </div>
                ) : (
                    <Tabs
                        defaultActiveKey="watching"
                        items={[
                            {
                                key: 'watching',
                                label: `正在追番 (${watching.length})`,
                                icon: <FireOutlined />,
                                children: renderCollectionGrid(watching, '还没有追番呢，快去追一部吧～'),
                            },
                            {
                                key: 'completed',
                                label: `已看完 (${completed.length})`,
                                icon: <CheckCircleOutlined />,
                                children: renderCollectionGrid(completed, '还没有看完任何番剧呢～'),
                            },
                        ]}
                    />
                )}
            </div>
        </PageLayout>
    );
};

export default WatchListPage;
