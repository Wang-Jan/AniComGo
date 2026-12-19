import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PageLayout from './PageLayout';

describe('PageLayout', () => {
    it('renders children, footer, backdrop image and custom max width', () => {
        const { container } = render(
            <PageLayout backdropImage="/gallery/anime/frieren.jpg" maxWidth={960}>
                <div>页面内容</div>
            </PageLayout>
        );

        expect(screen.getByText('页面内容')).toBeInTheDocument();
        expect(screen.getByText('AniComGo ©2026')).toBeInTheDocument();
        const backdrop = container.querySelector('.app-backdrop') as HTMLElement;
        expect(backdrop).not.toBeNull();
        expect(backdrop.style.backgroundImage).toContain('/gallery/anime/frieren.jpg');
        const pageContainer = container.querySelector('.page-container') as HTMLElement;
        expect(pageContainer.style.maxWidth).toBe('960px');
    });

    it('uses the default max width of 1200px', () => {
        const { container } = render(
            <PageLayout>
                <span>内容</span>
            </PageLayout>
        );

        const pageContainer = container.querySelector('.page-container') as HTMLElement;
        expect(pageContainer.style.maxWidth).toBe('1200px');
    });
});
