import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AnimeCardProgress from './AnimeCardProgress';

const baseProps = {
    title: '葬送的芙莉莲',
    poster: '/gallery/anime/frieren.jpg',
    rating: 3.9,
    tags: ['奇幻冒险'],
    updateInfo: '全28话',
};

describe('AnimeCardProgress', () => {
    it('shows watching progress, user rating and increments progress on +1 click', () => {
        const onUpdateProgress = vi.fn();
        const onCardClick = vi.fn();
        const { container } = render(
            <AnimeCardProgress
                {...baseProps}
                mode="watching"
                progress={3}
                totalEpisodes={28}
                userRating={4}
                onUpdateProgress={onUpdateProgress}
                onCardClick={onCardClick}
            />
        );

        expect(container.textContent).toContain('进度:');
        expect(container.textContent).toContain('3 / 28');
        expect(container.textContent).toContain('我的评分:');
        expect(container.textContent).toContain('4 / 5');

        const plusButton = container.querySelector('.progress-row button') as HTMLElement;
        expect(plusButton).not.toBeNull();
        fireEvent.click(plusButton);
        expect(onUpdateProgress).toHaveBeenCalledWith(4);
        expect(onCardClick).not.toHaveBeenCalled();

        fireEvent.click(container.querySelector('.anime-card') as HTMLElement);
        expect(onCardClick).toHaveBeenCalledTimes(1);
    });

    it('hides +1 button when progress reaches total episodes', () => {
        const onUpdateProgress = vi.fn();
        const { container } = render(
            <AnimeCardProgress
                {...baseProps}
                mode="watching"
                progress={28}
                totalEpisodes={28}
                onUpdateProgress={onUpdateProgress}
            />
        );

        expect(container.textContent).toContain('28 / 28');
        expect(container.querySelector('.progress-row button')).toBeNull();
    });

    it('renders completed tag without watching controls or zero rating', () => {
        const { container } = render(
            <AnimeCardProgress
                {...baseProps}
                mode="completed"
                progress={12}
                totalEpisodes={12}
                userRating={0}
            />
        );

        expect(screen.getByText('已完成')).toBeInTheDocument();
        expect(container.textContent).not.toContain('进度:');
        expect(container.textContent).not.toContain('我的评分:');
        expect(container.querySelector('.progress-row button')).toBeNull();
    });
});
