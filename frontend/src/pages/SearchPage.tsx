import React, { useEffect, useState } from 'react';
import { App, Col, Empty, Input, Row, Spin, theme } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AnimeCard from '../components/AnimeCard';
import PageLayout from '../components/PageLayout';
import { getUpdateInfo } from '../utils/animeUtils';
import type { Anime } from '../data/Model';
import animeService from '../services/animeService';

const SearchPage: React.FC = () => {
    const { token } = theme.useToken();
    const { message } = App.useApp();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = searchParams.get('q') || '';
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<Anime[]>([]);

    useEffect(() => {
        const performSearch = async () => {
            if (!query.trim()) {
                setResults([]);
                return;
            }
            setLoading(true);
            try {
                const { list } = await animeService.getAnimes(1, 50, query);
                setResults(list);
            } catch (error) {
                console.error('Search failed:', error);
                message.error('搜索失败');
            } finally {
                setLoading(false);
            }
        };

        performSearch();
    }, [query, message]);

    const handleSearch = (value: string) => {
        const keyword = value.trim();
        if (keyword) {
            setSearchParams({ q: keyword });
        } else {
            setSearchParams({});
            setResults([]);
        }
    };

    return (
        <PageLayout>
            <div className="page-card" style={{ backgroundColor: token.colorBgContainer }}>
                <div style={{ marginBottom: 24, textAlign: 'center' }}>
                    <h2 style={{ marginTop: 0, marginBottom: 18, color: token.colorTextHeading }}>
                        {query ? `搜索结果: "${query}"` : '搜索番剧'}
                    </h2>
                    <Input.Search
                        key={query}
                        placeholder="搜索番剧..."
                        allowClear
                        enterButton="搜索"
                        size="large"
                        defaultValue={query}
                        onSearch={handleSearch}
                        style={{ width: '100%', maxWidth: 600 }}
                    />
                </div>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <Spin size="large" />
                    </div>
                ) : results.length > 0 ? (
                    <Row gutter={[{ xs: 12, md: 20 }, { xs: 16, md: 24 }]}>
                        {results.map((anime) => (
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
                ) : (
                    <Empty description={query ? '暂无搜索结果' : '输入番剧名称开始搜索'} />
                )}
            </div>
        </PageLayout>
    );
};

export default SearchPage;
