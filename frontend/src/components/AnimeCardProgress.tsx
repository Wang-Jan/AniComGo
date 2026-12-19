import React from 'react';
import { Button, Progress, Tag, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import AnimeCard from './AnimeCard';

export type AnimeCardProgressProps = {
    title: string;
    poster: string;
    rating: number;
    tags: string[];
    updateInfo: string;
    userRating?: number;
    mode?: 'watching' | 'completed' | 'none';
    progress?: number;
    totalEpisodes?: number;
    onCardClick?: () => void;
    onUpdateProgress?: (newProgress: number) => void;
};

const AnimeCardProgress: React.FC<AnimeCardProgressProps> = ({
    title,
    poster,
    rating,
    tags,
    updateInfo,
    userRating,
    mode,
    progress = 0,
    totalEpisodes = 1,
    onCardClick,
    onUpdateProgress,
}) => {
    const { token } = theme.useToken();
    const safeTotal = Math.max(totalEpisodes, 1);
    const percent = Math.min(100, Math.round((progress / safeTotal) * 100));

    const handlePlusClick = (event: React.MouseEvent) => {
        event.stopPropagation();
        if (onUpdateProgress && progress < safeTotal) {
            onUpdateProgress(progress + 1);
        }
    };

    const footer = (
        <>
            {mode === 'watching' && (
                <>
                    <div className="progress-row" style={{ color: token.colorTextDescription }}>
                        <span>
                            进度: <strong style={{ color: token.colorText }}>{progress}</strong> / {safeTotal}
                        </span>
                        {onUpdateProgress && progress < safeTotal && (
                            <Button
                                type="primary"
                                size="small"
                                shape="round"
                                icon={<PlusOutlined />}
                                onClick={handlePlusClick}
                            >
                                +1 话
                            </Button>
                        )}
                    </div>
                    <Progress percent={percent} size="small" strokeColor={token.colorPrimary} showInfo={false} />
                </>
            )}
            {mode === 'completed' && (
                <Tag color="success" style={{ width: '100%', margin: 0, textAlign: 'center' }}>
                    已完成
                </Tag>
            )}
            {userRating !== undefined && userRating > 0 && (
                <div className="progress-footer-note" style={{ color: token.colorTextDescription }}>
                    我的评分:{' '}
                    <strong style={{ color: token.colorWarning }}>{userRating} / 5</strong>
                </div>
            )}
        </>
    );

    return (
        <AnimeCard
            title={title}
            poster={poster}
            rating={rating}
            tags={tags}
            updateInfo={updateInfo}
            onClick={onCardClick}
            footer={footer}
        />
    );
};

export default AnimeCardProgress;
