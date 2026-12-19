import apiClient from './apiClient';
import type { User, Collection } from '../data/Model';
import animeService from './animeService';
import {
    type ApiResponse,
    type ApiUser,
    type PageData,
    mapUserFromApi,
} from './apiTypes';

interface ApiCollection {
    id: number;
    userId: number;
    animeId: number;
    progress: number;
    rating?: number | null;
    createdAt?: string | null;
    updatedAt?: string | null;
}

export interface UserListFilters {
    username?: string;
    role?: number;
    status?: number;
}

interface UserListResult {
    list: User[];
    total: number;
}

const ensureSuccess = (response: ApiResponse<unknown>, fallback: string): void => {
    if (response.code !== 200) {
        throw new Error(response.message || fallback);
    }
};

const userService = {
    getUsers: async (page = 1, size = 10, filters: UserListFilters = {}): Promise<UserListResult> => {
        const params: Record<string, string | number> = { page, size };
        if (filters.username) params.username = filters.username;
        if (filters.role !== undefined) params.role = filters.role;
        if (filters.status !== undefined) params.status = filters.status;

        const response = await apiClient.get('/admin/users', { params }) as unknown as ApiResponse<PageData<ApiUser>>;
        ensureSuccess(response, '加载用户失败');
        return {
            list: response.data.records.map(mapUserFromApi),
            total: response.data.total,
        };
    },

    updateStatus: async (userId: number, status: number): Promise<void> => {
        const response = await apiClient.patch(`/admin/users/${userId}/status`, { status }) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '修改用户状态失败');
    },

    updateRole: async (userId: number, role: number): Promise<void> => {
        const response = await apiClient.patch(`/admin/users/${userId}/role`, { role }) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '修改用户角色失败');
    },

    resetPassword: async (userId: number, newPassword: string): Promise<void> => {
        const response = await apiClient.patch(`/admin/users/${userId}/password/reset`, {
            newPassword,
        }) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '重置密码失败');
    },

    updateMe: async (data: { username: string; avatarUrl?: string; bio?: string }): Promise<User> => {
        const response = await apiClient.put('/users/me', data) as unknown as ApiResponse<ApiUser>;
        ensureSuccess(response, '更新个人资料失败');
        return mapUserFromApi(response.data);
    },

    getCollections: async (page = 1, size = 100, animeId?: number | string): Promise<Collection[]> => {
        try {
            const params: Record<string, string | number> = { page, size };
            if (animeId) params.animeId = Number(animeId);
            const response = await apiClient.get('/collections', { params }) as unknown as ApiResponse<PageData<ApiCollection>>;
            ensureSuccess(response, '获取追番列表失败');
            return await Promise.all(
                response.data.records.map(async (record) => {
                    const animeDetail = await animeService.getAnimeById(record.animeId);
                    return {
                        id: record.id,
                        user_id: record.userId,
                        anime_id: record.animeId,
                        progress: record.progress,
                        rating: record.rating ?? 0,
                        created_at: record.createdAt || '',
                        updated_at: record.updatedAt || '',
                        anime: animeDetail || undefined,
                    } as Collection;
                })
            );
        } catch (error) {
            console.error('Failed to fetch collections', error);
            return [];
        }
    },

    addCollection: async (animeId: number): Promise<boolean> => {
        try {
            const response = await apiClient.post('/collections', { animeId }) as unknown as ApiResponse<unknown>;
            return response.code === 200;
        } catch (error) {
            console.error('Failed to add collection', error);
            return false;
        }
    },

    removeCollection: async (collectionId: number): Promise<boolean> => {
        try {
            const response = await apiClient.delete(`/collections/${collectionId}`) as unknown as ApiResponse<unknown>;
            return response.code === 200;
        } catch (error) {
            console.error('Failed to remove collection', error);
            return false;
        }
    },

    updateCollectionProgress: async (animeId: number, progress: number): Promise<boolean> => {
        try {
            const response = await apiClient.patch(`/collections/anime/${animeId}/progress`, {
                progress,
            }) as unknown as ApiResponse<unknown>;
            return response.code === 200;
        } catch (error) {
            console.error('Failed to update collection progress', error);
            return false;
        }
    },

    updateCollection: async (
        animeId: number,
        data: { progress?: number; rating?: number }
    ): Promise<boolean> => {
        try {
            const payload: { progress?: number; rating?: number } = {};
            if (data.progress !== undefined) payload.progress = data.progress;
            if (data.rating !== undefined) payload.rating = data.rating;
            const response = await apiClient.put(`/collections/anime/${animeId}`, payload) as unknown as ApiResponse<unknown>;
            return response.code === 200;
        } catch (error) {
            console.error('Failed to update collection', error);
            return false;
        }
    },
};

export default userService;
