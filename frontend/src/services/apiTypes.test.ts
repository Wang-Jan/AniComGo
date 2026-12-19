import { describe, expect, it } from 'vitest';
import { getApiErrorMessage, mapUserFromApi } from './apiTypes';

describe('apiTypes helpers', () => {
    it('maps backend camelCase user fields to frontend model fields with defaults', () => {
        const mapped = mapUserFromApi({
            id: 7,
            username: 'demo',
            avatarUrl: '/uploads/avatar/demo.png',
            bio: '简介',
            role: 0,
            status: 1,
            createdAt: '2026-01-01T10:00:00',
            updatedAt: '2026-01-02T10:00:00',
        });

        expect(mapped).toEqual({
            id: 7,
            username: 'demo',
            avatar_url: '/uploads/avatar/demo.png',
            bio: '简介',
            role: 0,
            status: 1,
            created_at: '2026-01-01T10:00:00',
            updated_at: '2026-01-02T10:00:00',
        });

        const minimal = mapUserFromApi({ id: 1, username: 'admin', role: 1, status: 1 });
        expect(minimal.avatar_url).toBe('');
        expect(minimal.bio).toBe('');
        expect(minimal.created_at).toBe('');
        expect(minimal.updated_at).toBe('');
    });

    it('extracts backend error messages and falls back safely', () => {
        expect(getApiErrorMessage({ response: { data: { message: '用户名已存在' } } }, '操作失败'))
            .toBe('用户名已存在');
        expect(getApiErrorMessage(new Error('网络异常'), '操作失败')).toBe('网络异常');
        expect(getApiErrorMessage(null, '操作失败')).toBe('操作失败');
        expect(getApiErrorMessage('unknown', '默认错误')).toBe('默认错误');
    });
});
