import { render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import animeService from '../../services/animeService';
import userService from '../../services/userService';
import commentService from '../../services/commentService';
import AdminDashboard from './Dashboard';

vi.mock('../../services/animeService', () => ({
    default: { getAnimes: vi.fn() },
}));

vi.mock('../../services/userService', () => ({
    default: { getUsers: vi.fn() },
}));

vi.mock('../../services/commentService', () => ({
    default: { getCommentsToAudit: vi.fn() },
}));

describe('AdminDashboard', () => {
    beforeEach(() => {
        vi.mocked(animeService.getAnimes).mockImplementation(async (_page, _size, _title, status) => ({
            list: [],
            total: status === 1 ? 1 : status === 2 ? 4 : 5,
        }));
        vi.mocked(userService.getUsers).mockImplementation(async (_page, _size, filters) => ({
            list: [],
            total: filters?.status === 0 ? 0 : 2,
        }));
        vi.mocked(commentService.getCommentsToAudit).mockResolvedValue({ list: [], total: 3 });
    });

    it('renders real statistics from services and removes fake metrics', async () => {
        const { container } = render(
            <AntApp>
                <AdminDashboard />
            </AntApp>
        );

        await screen.findByText('番剧状态分布');
        await waitFor(() => {
            const titles = Array.from(container.querySelectorAll('.ant-statistic-title')).map(
                (node) => node.textContent?.trim()
            );
            expect(titles).toContain('番剧总数');
        });

        const pairs = Array.from(container.querySelectorAll('.ant-statistic')).map((node) => ({
            title: node.querySelector('.ant-statistic-title')?.textContent?.trim(),
            value: node.querySelector('.ant-statistic-content-value')?.textContent?.trim(),
        }));
        const statMap = Object.fromEntries(pairs.map((item) => [item.title, item.value]));

        expect(statMap['番剧总数']).toBe('5');
        expect(statMap['用户总数']).toBe('2');
        expect(statMap['评论总数']).toBe('3');
        expect(statMap['已完结番剧']).toBe('4');
        expect(statMap['连载中']).toBe('1');
        expect(statMap['已完结']).toBe('4');
        expect(statMap['正常']).toBe('2');
        expect(statMap['禁用']).toBe('0');

        const text = container.textContent || '';
        expect(text).not.toContain('总浏览量');
        expect(text).not.toContain('系统健康');
        expect(text).not.toContain('99.9%');

        expect(animeService.getAnimes).toHaveBeenCalledWith(1, 1);
        expect(animeService.getAnimes).toHaveBeenCalledWith(1, 1, undefined, 1);
        expect(animeService.getAnimes).toHaveBeenCalledWith(1, 1, undefined, 2);
        expect(userService.getUsers).toHaveBeenCalledWith(1, 1, { status: 1 });
        expect(commentService.getCommentsToAudit).toHaveBeenCalledWith(1, 1);
    });
});
