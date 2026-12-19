import React, { useEffect, useMemo, useState } from 'react';
import { Col, Empty, Row, Spin, theme, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import AnimeCard from '../components/AnimeCard';
import PageLayout from '../components/PageLayout';
import type { Anime } from '../data/Model';
import { getUpdateInfo } from '../utils/animeUtils';
import animeService from '../services/animeService';

const { Title } = Typography;

const SeasonPage: React.FC = () => {
    const { token } = theme.useToken();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [animes, setAnimes] = useState<Anime[]>([]);

    useEffect(() => {
        const fetchAnimes = async () => {
            setLoading(true);
            try {
                const { list } = await animeService.getAnimes(1, 100);
                setAnimes(list);
            } catch (error) {
                console.error('Failed to fetch season animes', error);
            } finally {
                setLoading(false);
            }
        };
        fetchAnimes();
    }, []);

    const { ongoing, completed } = useMemo(() => ({
        ongoing: animes.filter((anime) => anime.status === 1),
        completed: animes.filter((anime) => anime.status === 2),
    }), [animes]);

    const renderSection = (title: string, items: Anime[], accentColor: string) => {
        if (items.length === 0) return null;
        return (
            <section style={{ marginBottom: 28 }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        marginBottom: 14,
                        paddingLeft: 12,
                        borderLeft: `4px solid ${accentColor}`,
                    }}
                >
                    <Title level={3} style={{ margin: 0, color: token.colorText }}>
                        {title}
                    </Title>
                    <span style={{ color: token.colorTextDescription, fontSize: 13 }}>
                        共 {items.length} 部
                    </span>
                </div>
                <Row gutter={[{ xs: 12, md: 20 }, { xs: 16, md: 24 }]}>
                    {items.map((anime) => (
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
            </section>
        );
    };

    return (
        <PageLayout>
            <div className="page-card" style={{ backgroundColor: token.colorBgContainer }}>
                <Title level={2} style={{ marginTop: 0, marginBottom: 24, color: token.colorTextHeading }}>
                    番剧放送表 📅
                </Title>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <Spin size="large" />
                    </div>
                ) : animes.length === 0 ? (
                    <Empty description="暂时还没有番剧" />
                ) : (
                    <>
                        {renderSection('连载中', ongoing, token.colorPrimary)}
                        {renderSection('已完结', completed, token.colorSuccess)}
                    </>
                )}
            </div>
        </PageLayout>
    );
};

export default SeasonPage;
