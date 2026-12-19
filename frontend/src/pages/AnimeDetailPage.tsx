import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    App,
    Avatar,
    Breadcrumb,
    Button,
    Card,
    Col,
    Descriptions,
    Divider,
    Empty,
    Input,
    Rate,
    Row,
    Spin,
    Tag,
    Typography,
    theme,
} from 'antd';
import {
    CheckOutlined,
    LikeFilled,
    LikeOutlined,
    MessageOutlined,
    PlusOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { type Anime, type Collection, type Comment, getRatingLevel } from '../data/Model';
import animeService from '../services/animeService';
import userService from '../services/userService';
import commentService from '../services/commentService';
import { useAuth } from '../context/auth-context';
import PageLayout from '../components/PageLayout';

const { Title, Paragraph } = Typography;
const { TextArea } = Input;

const AnimeDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { token } = theme.useToken();
    const { message, modal } = App.useApp();
    const { user, openLoginModal } = useAuth();

    const [anime, setAnime] = useState<Anime | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [collection, setCollection] = useState<Collection | null>(null);
    const [collectionReady, setCollectionReady] = useState(true);
    const [comments, setComments] = useState<Comment[]>([]);
    const [replyingTo, setReplyingTo] = useState<number | null>(null);
    const [replyContent, setReplyContent] = useState('');

    const loadComments = useCallback(async (animeId: number) => {
        try {
            const commentData = await commentService.getComments(1, 100, animeId);
            let loadedComments = commentData.list;
            if (user && loadedComments.length > 0) {
                loadedComments = await Promise.all(
                    loadedComments.map(async (comment) => {
                        const status = await commentService.getCommentLikeStatus(comment.id);
                        return {
                            ...comment,
                            isLiked: status.liked || false,
                            likes_count:
                                status.likesCount !== undefined ? status.likesCount : comment.likes_count,
                        };
                    })
                );
            }
            setComments(loadedComments);
        } catch {
            console.error('Failed to load comments');
        }
    }, [user]);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        const fetchAnime = async () => {
            setLoading(true);
            setAnime(null);
            try {
                const animeData = await animeService.getAnimeById(Number(id));
                if (cancelled) return;
                if (!animeData) {
                    message.error('番剧不存在');
                    navigate('/');
                    return;
                }
                setAnime(animeData);
            } catch (error) {
                if (!cancelled) {
                    console.error('Failed to fetch anime detail', error);
                    message.error('加载失败');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        void fetchAnime();
        return () => {
            cancelled = true;
        };
    }, [id, navigate, message]);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        const animeId = Number(id);
        const fetchUserContext = async () => {
            if (user) {
                setCollectionReady(false);
                try {
                    const myCollections = await userService.getCollections(1, 100, animeId);
                    if (!cancelled) {
                        setCollection(myCollections.find((c) => c.anime_id === animeId) || null);
                    }
                } catch {
                    if (!cancelled) setCollection(null);
                } finally {
                    if (!cancelled) setCollectionReady(true);
                }
            } else {
                setCollection(null);
                setCollectionReady(true);
            }
            await loadComments(animeId);
        };
        void fetchUserContext();
        return () => {
            cancelled = true;
        };
    }, [id, user, loadComments]);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [id]);

    const handleReply = (commentId: number) => {
        if (replyingTo === commentId) {
            setReplyingTo(null);
            setReplyContent('');
        } else {
            setReplyingTo(commentId);
            setReplyContent('');
        }
    };

    const submitReply = async (parentId: number | null) => {
        if (!user) {
            message.warning('请先登录');
            return;
        }
        if (!replyContent.trim()) {
            message.warning('请输入回复内容');
            return;
        }
        if (!anime) return;

        setSubmitting(true);
        try {
            const success = await commentService.addComment(anime.id, replyContent, parentId || undefined);
            if (success) {
                message.success(parentId ? '回复成功' : '评论成功');
                setReplyContent('');
                setReplyingTo(null);
                await loadComments(anime.id);
            } else {
                message.error('发表失败，请确认已追番且内容合法');
            }
        } catch {
            message.error('回复失败');
        } finally {
            setSubmitting(false);
        }
    };

    const handleLike = async (commentId: number) => {
        if (!user) {
            message.warning('请先登录');
            return;
        }
        const comment = comments.find((c) => c.id === commentId);
        if (!comment) return;

        try {
            const result = comment.isLiked
                ? await commentService.unlikeComment(commentId)
                : await commentService.likeComment(commentId);

            if (result.likesCount !== undefined && result.liked !== undefined) {
                setComments((prev) =>
                    prev.map((c) =>
                        c.id === commentId
                            ? { ...c, likes_count: result.likesCount!, isLiked: result.liked }
                            : c
                    )
                );
            } else {
                message.error(comment.isLiked ? '取消点赞失败' : '点赞失败');
            }
        } catch {
            message.error('操作失败');
        }
    };

    const handleFollowClick = async () => {
        if (!user) {
            openLoginModal();
            return;
        }
        if (!anime) return;

        if (collection) {
            modal.confirm({
                title: '你确认要取消追番吗？',
                onOk: async () => {
                    const success = await userService.removeCollection(collection.id);
                    if (success) {
                        setCollection(null);
                        message.success('已取消追番');
                    } else {
                        message.error('操作失败');
                    }
                },
            });
            return;
        }

        const success = await userService.addCollection(anime.id);
        if (success) {
            try {
                const myCollections = await userService.getCollections(1, 100, anime.id);
                const found = myCollections.find((c) => c.anime_id === anime.id);
                if (found) {
                    setCollection(found);
                }
                message.success('已加入追番列表');
            } catch {
                message.warning('已追番，请刷新页面查看状态');
            }
        } else {
            message.error('操作失败');
        }
    };

    const handleRateChange = async (value: number) => {
        if (!user) {
            openLoginModal();
            return;
        }
        if (!collection || !anime) {
            message.warning('请先加入追番列表后再评分');
            return;
        }

        modal.confirm({
            title: `确定给这部番剧 ${value} 分吗？`,
            onOk: async () => {
                const success = await userService.updateCollection(anime.id, {
                    rating: value,
                    progress: collection.progress,
                });
                if (success) {
                    message.success('评分成功');
                    setCollection({ ...collection, rating: value });
                } else {
                    message.error('评分失败');
                }
            },
        });
    };

    if (loading) {
        return (
            <PageLayout>
                <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
                    <Spin size="large" />
                </div>
            </PageLayout>
        );
    }

    if (!anime) return null;

    const levelInfo = getRatingLevel(anime.rating);
    const cardStyle = {
        backgroundColor: token.colorBgContainer,
        borderColor: token.colorBorderSecondary,
    };

    return (
        <PageLayout backdropImage={anime.poster_url}>
            <Breadcrumb
                className="detail-breadcrumb"
                items={[
                    { title: <a onClick={() => navigate('/')}>主页</a> },
                    { title: <a onClick={() => navigate('/season')}>番剧</a> },
                    { title: anime.title },
                ]}
            />

            <div className="detail-header" style={{ borderColor: token.colorBorderSecondary }}>
                <Title level={1} className="detail-title" style={{ color: token.colorTextHeading }}>
                    {anime.title}
                </Title>
                <div className="detail-meta-row">
                    <Rate disabled allowHalf value={anime.rating} style={{ fontSize: 16, color: '#faad14' }} />
                    <span className="detail-rating-value">{anime.rating}</span>
                    <Divider vertical />
                    <span>{anime.type || 'TV'}</span>
                    <Divider vertical />
                    <span>{anime.release_date ? anime.release_date.split('-')[0] : '未知年份'}</span>
                </div>

                <div className="detail-action-bar" style={cardStyle}>
                    <Button
                        type="primary"
                        size="large"
                        className="detail-follow-btn"
                        icon={collection ? <CheckOutlined /> : <PlusOutlined />}
                        onClick={handleFollowClick}
                        loading={!!user && !collectionReady}
                        disabled={!!user && !collectionReady}
                        style={
                            collection
                                ? {
                                    backgroundColor: '#d9d9d9',
                                    borderColor: '#d9d9d9',
                                    color: 'rgba(0, 0, 0, 0.45)',
                                    boxShadow: 'none',
                                }
                                : { boxShadow: '0 4px 15px rgba(255, 103, 154, 0.3)' }
                        }
                    >
                        {collection ? '已追番' : '追番'}
                    </Button>
                    <div className="detail-rating-box">
                        <span style={{ color: token.colorTextSecondary }}>我的评分:</span>
                        <Rate value={collection?.rating || 0} onChange={handleRateChange} disabled={!collection} />
                    </div>
                </div>
            </div>

            <Row gutter={[24, 24]}>
                <Col xs={{ span: 24, order: 2 }} md={{ span: 16, order: 1 }}>
                    <section className="page-card detail-section" style={cardStyle}>
                        <Title level={3} className="detail-section-title">简介</Title>
                        <Paragraph style={{ fontSize: 16, lineHeight: 1.8, marginBottom: 0 }}>
                            {anime.description || '暂无简介'}
                        </Paragraph>
                    </section>

                    {anime.characters && anime.characters.length > 0 && (
                        <section className="page-card detail-section" style={cardStyle}>
                            <Title level={3} className="detail-section-title">角色</Title>
                            <div className="horizontal-scroll">
                                {anime.characters.map((character) => (
                                    <div
                                        key={character.id}
                                        className="character-card"
                                        style={{ backgroundColor: token.colorFillAlter }}
                                    >
                                        <Avatar
                                            src={character.avatar_url || undefined}
                                            icon={<UserOutlined />}
                                            size={72}
                                        />
                                        <div className="character-name">{character.name}</div>
                                        <div className="character-desc">{character.description}</div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {anime.voice_actors && anime.voice_actors.length > 0 && (
                        <section className="page-card detail-section" style={cardStyle}>
                            <Title level={3} className="detail-section-title">声优</Title>
                            <div className="horizontal-scroll">
                                {anime.voice_actors.map((actor) => (
                                    <div
                                        key={actor.id}
                                        className="character-card"
                                        style={{ backgroundColor: token.colorFillAlter }}
                                    >
                                        <Avatar
                                            src={actor.avatar_url || undefined}
                                            icon={<UserOutlined />}
                                            size={72}
                                        />
                                        <div className="character-name">{actor.name}</div>
                                        <div className="character-desc">CV</div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    <section className="page-card detail-section" style={cardStyle}>
                        <Title level={3} className="detail-section-title">
                            评论区 ({comments.length})
                        </Title>

                        <div className="comment-card" style={{ backgroundColor: token.colorFillAlter }}>
                            <div className="comment-input-row">
                                <Avatar
                                    className="comment-avatar"
                                    size="large"
                                    icon={<UserOutlined />}
                                    src={user?.avatar_url || undefined}
                                    style={{ backgroundColor: token.colorPrimary, flexShrink: 0 }}
                                />
                                <div className="comment-input-main">
                                    <TextArea
                                        rows={4}
                                        value={replyContent}
                                        onChange={(e) => setReplyContent(e.target.value)}
                                        placeholder={
                                            user
                                                ? collection
                                                    ? '发条评论吐槽一下吧...'
                                                    : '收藏番剧后即可发表评论~'
                                                : '登录后参与讨论...'
                                        }
                                        style={{ marginBottom: 12, borderRadius: 8, resize: 'none' }}
                                        disabled={!user || !collection}
                                    />
                                    <div className="comment-submit-row">
                                        <Button
                                            type="primary"
                                            icon={<MessageOutlined />}
                                            onClick={() => submitReply(null)}
                                            disabled={!user || !collection || !replyContent.trim()}
                                            loading={submitting}
                                        >
                                            发表评论
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="comment-list">
                            {comments.length === 0 ? (
                                <Empty description="还没有人评论，来抢沙发吧！" style={{ padding: '20px 0' }} />
                            ) : (
                                comments.map((item) => (
                                    <div
                                        key={item.id}
                                        className="comment-item"
                                        style={{
                                            backgroundColor: token.colorFillAlter,
                                            borderColor: token.colorBorderSecondary,
                                        }}
                                    >
                                        <div className="comment-head">
                                            <Avatar src={item.user?.avatar || undefined} icon={<UserOutlined />} />
                                            <div className="comment-meta">
                                                <div className="comment-author">
                                                    {item.user?.username || `用户${item.user_id}`}
                                                </div>
                                                <div
                                                    className="comment-time"
                                                    style={{ color: token.colorTextSecondary }}
                                                >
                                                    {item.created_at
                                                        ? new Date(item.created_at).toLocaleString()
                                                        : ''}
                                                </div>
                                            </div>
                                        </div>

                                        <Paragraph
                                            ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
                                            style={{ margin: '8px 0 0', fontSize: 15 }}
                                        >
                                            {item.content}
                                        </Paragraph>

                                        <div className="comment-actions">
                                            <span
                                                className="comment-action"
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => handleLike(item.id)}
                                                style={{ color: item.isLiked ? token.colorPrimary : 'inherit' }}
                                            >
                                                {item.isLiked ? <LikeFilled /> : <LikeOutlined />}
                                                <span>{item.likes_count}</span>
                                            </span>
                                            <span
                                                className="comment-action"
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => handleReply(item.id)}
                                            >
                                                回复
                                            </span>
                                            {user?.role === 1 && (
                                                <span
                                                    className="comment-action"
                                                    style={{
                                                        fontSize: 12,
                                                        color: item.status === 1 ? 'green' : 'red',
                                                    }}
                                                >
                                                    {item.status === 1 ? '已通过' : '待审核/拒绝'}
                                                </span>
                                            )}
                                        </div>

                                        {replyingTo === item.id && (
                                            <div
                                                className="reply-box"
                                                style={{ backgroundColor: token.colorBgContainer }}
                                            >
                                                <TextArea
                                                    rows={2}
                                                    value={replyContent}
                                                    onChange={(e) => setReplyContent(e.target.value)}
                                                    placeholder={`回复 @${item.user?.username || `用户${item.user_id}`}...`}
                                                    style={{ marginBottom: 8 }}
                                                    autoFocus
                                                />
                                                <div className="reply-actions">
                                                    <Button onClick={() => setReplyingTo(null)}>取消</Button>
                                                    <Button
                                                        type="primary"
                                                        loading={submitting}
                                                        onClick={() => submitReply(item.id)}
                                                    >
                                                        回复
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </section>
                </Col>

                <Col xs={{ span: 24, order: 1 }} md={{ span: 8, order: 2 }}>
                    <Card className="detail-sidebar-card" style={cardStyle} styles={{ body: { padding: 0 } }}>
                        <div
                            className="detail-sidebar-poster"
                            style={{ backgroundColor: token.colorBgLayout }}
                        >
                            <img src={anime.poster_url} alt={anime.title} />
                        </div>

                        <Descriptions
                            bordered
                            column={1}
                            size="small"
                            styles={{
                                label: {
                                    width: 88,
                                    backgroundColor: token.colorBgLayout,
                                    fontWeight: 500,
                                },
                            }}
                        >
                            <Descriptions.Item label="动画名称">{anime.title}</Descriptions.Item>
                            <Descriptions.Item label="类型">{anime.type || 'TV'}</Descriptions.Item>
                            <Descriptions.Item label="话数">{anime.total_episodes}</Descriptions.Item>
                            <Descriptions.Item label="状态">
                                {anime.status === 2 ? '已完结' : '连载中'}
                            </Descriptions.Item>
                            <Descriptions.Item label="首播日期">
                                {anime.release_date || '未知'}
                            </Descriptions.Item>
                            <Descriptions.Item label="制作公司">
                                {anime.studios.map((s) => s.name).join(', ') || '未知'}
                            </Descriptions.Item>
                            <Descriptions.Item label="分类">
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                    {anime.tags.map((tag) => (
                                        <Tag key={tag.id} color="magenta" variant="filled" style={{ margin: 0 }}>
                                            {tag.name}
                                        </Tag>
                                    ))}
                                </div>
                            </Descriptions.Item>
                            <Descriptions.Item label="评分">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontSize: 14, fontWeight: 'bold', color: '#faad14' }}>
                                        {anime.rating}
                                    </span>
                                    <span
                                        style={{
                                            fontSize: 14,
                                            fontWeight: 'bold',
                                            color: levelInfo.color,
                                            textShadow: '0 1px 1px rgba(0,0,0,0.08)',
                                        }}
                                    >
                                        {levelInfo.text}
                                    </span>
                                </div>
                            </Descriptions.Item>
                        </Descriptions>
                    </Card>
                </Col>
            </Row>
        </PageLayout>
    );
};

export default AnimeDetailPage;
