import React, { useEffect, useMemo, useState } from 'react';
import {
    App,
    Avatar,
    Button,
    Col,
    Empty,
    Row,
    Spin,
    Statistic,
    Tabs,
    Upload,
    theme,
} from 'antd';
import type { RcFile } from 'antd/es/upload/interface';
import {
    CameraOutlined,
    CheckCircleOutlined,
    FireOutlined,
    LogoutOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context';
import AnimeCardProgress from '../components/AnimeCardProgress';
import PageLayout from '../components/PageLayout';
import { getUpdateInfo } from '../utils/animeUtils';
import { processUserWatchList } from '../utils/watchListUtils';
import fileService from '../services/fileService';
import userService from '../services/userService';
import type { Collection } from '../data/Model';

const ProfilePage: React.FC = () => {
    const { token } = theme.useToken();
    const { message } = App.useApp();
    const navigate = useNavigate();
    const { isAuthenticated, openLoginModal, logout, user, updateUser } = useAuth();

    const [collections, setCollections] = useState<Collection[]>([]);
    const [loading, setLoading] = useState(false);
    const [avatarOverride, setAvatarOverride] = useState<string | null>(null);
    const avatarUrl = avatarOverride ?? user?.avatar_url ?? '';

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

    const handleBeforeUpload = async (file: RcFile) => {
        const isSupportedImage =
            file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';
        if (!isSupportedImage) {
            message.error('只支持 JPG/PNG/WebP 格式!');
            return Upload.LIST_IGNORE;
        }
        if (file.size / 1024 / 1024 >= 2) {
            message.error('图片必须小于 2MB!');
            return Upload.LIST_IGNORE;
        }
        if (!user) {
            return Upload.LIST_IGNORE;
        }

        try {
            const url = await fileService.uploadImage(file, 'avatar');
            setAvatarOverride(url);
            const updatedUser = await userService.updateMe({
                username: user.username,
                avatarUrl: url,
                bio: user.bio || '',
            });
            updateUser(updatedUser);
            setAvatarOverride(updatedUser.avatar_url || url);
            message.success('头像上传成功!');
        } catch (error) {
            console.error(error);
            message.error('头像上传失败');
        }

        return false;
    };

    const validCollections = useMemo(() => collections.filter((c) => c.anime), [collections]);
    const { watching, completed } = useMemo(
        () => processUserWatchList(validCollections),
        [validCollections]
    );
    const ratedCollections = validCollections.filter((c) => (c.rating || 0) > 0);
    const avgRating = ratedCollections.length > 0
        ? (ratedCollections.reduce((sum, c) => sum + (c.rating || 0), 0) / ratedCollections.length).toFixed(1)
        : '0.0';
    const totalEpisodes = validCollections.reduce((sum, c) => sum + c.progress, 0);

    const renderCollectionGrid = (items: Collection[], mode: 'watching' | 'completed', emptyText: string) => {
        if (items.length === 0) {
            return <Empty description={emptyText} style={{ padding: '24px 0' }} />;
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
                            mode={mode}
                            progress={collection.progress}
                            totalEpisodes={collection.anime?.total_episodes || 1}
                            userRating={collection.rating}
                            onCardClick={() => collection.anime && navigate(`/anime/${collection.anime.id}`)}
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
                    <Avatar size={96} icon={<UserOutlined />} style={{ marginBottom: 16 }} />
                    <h2 style={{ marginTop: 0 }}>请先登录</h2>
                    <Button type="primary" size="large" onClick={openLoginModal}>
                        立即登录 / 注册
                    </Button>
                </div>
            </PageLayout>
        );
    }

    return (
        <PageLayout>
            <div className="page-card" style={{ backgroundColor: token.colorBgContainer }}>
                <div className="profile-head">
                    <div className="profile-avatar-block">
                        <Upload
                            name="avatar"
                            showUploadList={false}
                            beforeUpload={handleBeforeUpload}
                            accept="image/png,image/jpeg,image/webp"
                        >
                            <div
                                className="avatar-upload-trigger"
                                title="点击更换头像"
                                role="button"
                                tabIndex={0}
                            >
                                <div className="profile-avatar-wrap">
                                    <Avatar
                                        size={112}
                                        src={avatarUrl || undefined}
                                        icon={<UserOutlined />}
                                        style={{
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                            border: `2px solid ${token.colorBgContainer}`,
                                        }}
                                    />
                                    <div
                                        className="profile-avatar-camera"
                                        style={{
                                            backgroundColor: token.colorPrimary,
                                            borderColor: token.colorBgContainer,
                                        }}
                                    >
                                        <CameraOutlined />
                                    </div>
                                </div>
                            </div>
                        </Upload>
                        <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.6 }}>点击头像更换</p>
                    </div>

                    <div className="profile-main">
                        <div className="profile-title-row">
                            <h2 style={{ color: token.colorTextHeading }}>{user?.username}</h2>
                            <Button
                                className="profile-logout-btn"
                                type="primary"
                                icon={<LogoutOutlined />}
                                onClick={() => {
                                    logout();
                                    navigate('/');
                                }}
                            >
                                退出登录
                            </Button>
                        </div>
                        <p className="profile-bio">{user?.bio || '这家伙很懒，什么都没有写...'}</p>

                        <Row gutter={[16, 16]} className="profile-stats">
                            <Col xs={12} md={6}>
                                <Statistic
                                    title="追番中"
                                    value={watching.length}
                                    prefix={<FireOutlined />}
                                    styles={{ content: { color: token.colorPrimary } }}
                                />
                            </Col>
                            <Col xs={12} md={6}>
                                <Statistic
                                    title="已看完"
                                    value={completed.length}
                                    prefix={<CheckCircleOutlined />}
                                    styles={{ content: { color: token.colorSuccess } }}
                                />
                            </Col>
                            <Col xs={12} md={6}>
                                <Statistic
                                    title="平均评分"
                                    value={avgRating}
                                    suffix="/5"
                                    styles={{ content: { color: token.colorWarning } }}
                                />
                            </Col>
                            <Col xs={12} md={6}>
                                <Statistic
                                    title="看过集数"
                                    value={totalEpisodes}
                                    suffix="话"
                                    styles={{ content: { color: token.colorInfo } }}
                                />
                            </Col>
                        </Row>
                    </div>
                </div>
            </div>

            <div
                className="profile-tabs-card page-tabs"
                style={{ backgroundColor: token.colorBgContainer }}
            >
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '32px 0' }}>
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
                                children: renderCollectionGrid(watching, 'watching', '还没有追番呢，快去追一部吧～'),
                            },
                            {
                                key: 'completed',
                                label: `已看完 (${completed.length})`,
                                icon: <CheckCircleOutlined />,
                                children: renderCollectionGrid(completed, 'completed', '还没有看完任何番剧呢～'),
                            },
                        ]}
                    />
                )}
            </div>
        </PageLayout>
    );
};

export default ProfilePage;
