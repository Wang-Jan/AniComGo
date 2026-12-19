import apiClient from './apiClient';
import type { User, Collection } from '../data/Model';
import animeService from './animeService';

interface PageHelper<T> {
  list: T[];
  total: number;
}

interface ApiUser {
    id: number;
    username: string;
    avatarUrl?: string | null;
    bio?: string | null;
    role: number;
    status: number;
    createdAt?: string | null;
    updatedAt?: string | null;
}

const mapUserFromApi = (data: ApiUser): User => ({
    id: data.id,
    username: data.username,
    avatar_url: data.avatarUrl || '',
    bio: data.bio || '',
    role: data.role,
    status: data.status,
    created_at: data.createdAt || '',
    updated_at: data.updatedAt || '',
});

const userService = {
    getUsers: async (page = 1, size = 10): Promise<PageHelper<User>> => {
        try {
            // Updated to use the new admin users endpoint
            const response: any = await apiClient.get('/admin/users', { params: { page, size } });
            if (response.code === 200) {
               return {
                   list: response.data.records.map(mapUserFromApi),
                   total: response.data.total
               };
            }
            return { list: [], total: 0 };
        } catch (error) {
            console.error("Failed to fetch users", error);
             return { list: [], total: 0 };
        }
    },
    
    updateStatus: async (userId: number, status: number) => {
       // Updated to use the new PATCH admin endpoint
       return apiClient.patch(`/admin/users/${userId}/status`, { status });
    },

    updateMe: async (data: { username: string; avatarUrl?: string; bio?: string }): Promise<User> => {
        const response: any = await apiClient.put('/users/me', data);
        if(response.code === 200) {
            return mapUserFromApi(response.data);
        }
        throw new Error(response.message || 'Update failed');
    },

    getCollections: async (page = 1, size = 100, animeId?: number | string): Promise<Collection[]> => {
        try {
            const params: any = { page, size };
            if (animeId) params.animeId = animeId;
            const response: any = await apiClient.get('/collections', { params });
            if (response.code === 200) {
                const records = response.data.records;
                // Map camelCase to snake_case and fetch anime details
                const collectionsWithAnime = await Promise.all(
                    records.map(async (record: any) => {
                        const animeDetail = await animeService.getAnimeById(record.animeId);
                        return {
                            id: record.id,
                            user_id: record.userId,
                            anime_id: record.animeId,
                            progress: record.progress,
                            rating: record.rating || 0,
                            created_at: record.createdAt,
                            updated_at: record.updatedAt,
                            anime: animeDetail || undefined
                        } as Collection;
                    })
                );
                return collectionsWithAnime;
            }
            return [];
        } catch (error) {
            console.error("Failed to fetch collections", error);
            return [];
        }
    },

    // Add a collection (Follow anime)
    addCollection: async (animeId: number): Promise<boolean> => {
        try {
            const response: any = await apiClient.post('/collections', { animeId });
            return response.code === 200;
        } catch (error) {
            console.error("Failed to add collection", error);
            return false;
        }
    },

    // Remove a collection (Unfollow anime)
    removeCollection: async (collectionId: number): Promise<boolean> => {
        try {
            const response: any = await apiClient.delete(`/collections/${collectionId}`);
            return response.code === 200;
        } catch (error) {
            console.error("Failed to remove collection", error);
            return false;
        }
    },

    // Update watch progress
    updateCollectionProgress: async (animeId: number, progress: number): Promise<boolean> => {
        try {
            const response: any = await apiClient.patch(`/collections/anime/${animeId}/progress`, { progress });
            return response.code === 200;
        } catch (error) {
            console.error("Failed to update collection progress", error);
            return false;
        }
    },

    // Update collection progress and/or rating without deleting the collection record.
    updateCollection: async (animeId: number, data: { progress?: number; rating?: number }): Promise<boolean> => {
        try {
            const payload: { progress?: number; rating?: number } = {};
            if (data.progress !== undefined) {
                payload.progress = data.progress;
            }
            if (data.rating !== undefined) {
                payload.rating = data.rating;
            }
            const response: any = await apiClient.put(`/collections/anime/${animeId}`, payload);
            return response.code === 200;
        } catch (error) {
             console.error("Failed to update collection", error);
             return false;
        }
    }
};

export default userService;
