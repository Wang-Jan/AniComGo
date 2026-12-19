import React, { useEffect, useState } from 'react';
import { App, Button, Col, Empty, Row, Spin, theme } from 'antd';
import { useNavigate } from 'react-router-dom';
import AnimeCard from '../components/AnimeCard';
import PageLayout from '../components/PageLayout';
import { getUpdateInfo } from '../utils/animeUtils';
import animeService from '../services/animeService';
import type { Anime } from '../data/Model';

const HomePage: React.FC = () => {
    const { token } = theme.useToken();
    const { message } = App.useApp();
    const navigate = useNavigate();
    const [animes, setAnimes] = useState<Anime[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchAnimes = async () => {
            try {
                const { list } = await animeService.getAnimes(1, 20);
                setAnimes(list);
            } catch (error) {
                console.error('Failed to fetch animes', error);
                message.error('无法获取番剧列表');
            } finally {
                setLoading(false);
            }
        };

        fetchAnimes();
    }, [message]);

    return (
        <PageLayout>
            <div className="page-card" style={{ backgroundColor: token.colorBgContainer }}>
                <div className="home-header-row">
                    <h2 style={{ color: token.colorTextHeading }}>大家都在看 🔥</h2>
                    <Button
                        type="link"
                        className="touch-link"
                        style={{ padding: 0, color: token.colorLink, fontSize: 15 }}
                        onClick={() => navigate('/season')}
                    >
                        查看更多 {'>'}
                    </Button>
                </div>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <Spin size="large" />
                    </div>
                ) : animes.length === 0 ? (
                    <Empty description="暂时还没有番剧" />
                ) : (
                    <Row gutter={[{ xs: 12, md: 20 }, { xs: 16, md: 24 }]}>
                        {animes.map((anime) => (
                            <Col xs={12} md={6} key={anime.id}>
                                <AnimeCard
                                    title={anime.title}
                                    poster={anime.poster_url}
                                    rating={anime.rating}
                                    tags={anime.tags ? anime.tags.map((t) => t.name) : []}
                                    updateInfo={getUpdateInfo(anime)}
                                    onClick={() => navigate(`/anime/${anime.id}`)}
                                />
                            </Col>
                        ))}
                    </Row>
                )}
            </div>
        </PageLayout>
    );
};

export default HomePage;
