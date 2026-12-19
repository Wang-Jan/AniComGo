import React, { type ReactNode, useState } from 'react';
import { theme, Tag, Rate, Typography } from 'antd';

const { Text } = Typography;

interface AnimeCardProps {
    title: string;
    poster: string;
    rating: number;
    tags: string[];
    updateInfo: string;
    onClick?: () => void;
    footer?: ReactNode;
}

const AnimeCard: React.FC<AnimeCardProps> = ({
    title,
    poster,
    rating,
    tags,
    updateInfo,
    onClick,
    footer,
}) => {
    const { token } = theme.useToken();
    const [isHovered, setIsHovered] = useState(false);

    return (
        <div
            className="anime-card"
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={(event) => {
                if (onClick && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    onClick();
                }
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            style={{
                backgroundColor: token.colorBgContainer,
                borderColor: token.colorBorderSecondary,
                boxShadow: isHovered ? token.boxShadow : token.boxShadowTertiary,
            }}
        >
            <div className="anime-card-poster" style={{ backgroundColor: token.colorFillTertiary }}>
                <img src={poster} alt={title} loading="lazy" />
                {updateInfo && <span className="anime-card-badge">{updateInfo}</span>}
            </div>

            <div className="anime-card-info">
                <div className="anime-card-heading">
                    <div className="anime-card-accent" style={{ backgroundColor: token.colorPrimary }} />
                    <Text
                        className="anime-card-title"
                        ellipsis={{ tooltip: title }}
                        style={{ color: token.colorText }}
                    >
                        {title}
                    </Text>
                </div>

                <div className="anime-card-tags">
                    {tags.map((tag) => (
                        <Tag key={tag} color="magenta" variant="filled">
                            {tag}
                        </Tag>
                    ))}
                </div>

                <div className="anime-card-rating">
                    <Rate disabled allowHalf value={rating} count={5} />
                    <span className="anime-card-score">{rating.toFixed(1)}</span>
                </div>

                {footer && (
                    <div className="anime-card-footer" style={{ borderColor: token.colorBorderSecondary }}>
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AnimeCard;
