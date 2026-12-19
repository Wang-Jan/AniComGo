import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AnimeCard from './AnimeCard';

const baseProps = {
    title: '葬送的芙莉莲',
    poster: '/gallery/anime/frieren.jpg',
    rating: 3.9,
    tags: ['奇幻冒险', '魔法'],
    updateInfo: '全28话',
};

describe('AnimeCard', () => {
    it('renders poster, title, tags, rating, update badge and footer', () => {
        const { container } = render(
            <AnimeCard {...baseProps} footer={<span>自定义底部</span>} />
        );

        expect(screen.getByAltText('葬送的芙莉莲')).toHaveAttribute('src', '/gallery/anime/frieren.jpg');
        expect(screen.getByText('葬送的芙莉莲')).toBeInTheDocument();
        expect(screen.getByText('奇幻冒险')).toBeInTheDocument();
        expect(screen.getByText('魔法')).toBeInTheDocument();
        expect(screen.getByText('3.9')).toBeInTheDocument();
        expect(screen.getByText('全28话')).toBeInTheDocument();
        expect(screen.getByText('自定义底部')).toBeInTheDocument();
        expect(container.querySelector('.anime-card-footer')).not.toBeNull();
        expect(container.querySelector('.anime-card')?.getAttribute('role')).toBeNull();
    });

    it('triggers onClick on click, Enter and Space keys', () => {
        const onClick = vi.fn();
        const { container } = render(<AnimeCard {...baseProps} onClick={onClick} />);
        const card = container.querySelector('.anime-card') as HTMLElement;

        expect(card.getAttribute('role')).toBe('button');
        expect(card.tabIndex).toBe(0);

        fireEvent.click(card);
        fireEvent.keyDown(card, { key: 'Enter' });
        fireEvent.keyDown(card, { key: ' ' });
        fireEvent.keyDown(card, { key: 'Escape' });

        expect(onClick).toHaveBeenCalledTimes(3);
    });

    it('omits optional update badge and footer when not provided', () => {
        const { container } = render(<AnimeCard {...baseProps} updateInfo="" />);

        expect(container.querySelector('.anime-card-badge')).toBeNull();
        expect(container.querySelector('.anime-card-footer')).toBeNull();
    });
});
