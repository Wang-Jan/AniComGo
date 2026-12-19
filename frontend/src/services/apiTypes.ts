import type { User } from '../data/Model';

export interface ApiResponse<T> {
    code: number;
    message: string;
    data: T;
}

export interface PageData<T> {
    records: T[];
    total: number;
    current?: number;
    size?: number;
    pages?: number;
}

export interface ApiUser {
    id: number;
    username: string;
    avatarUrl?: string | null;
    bio?: string | null;
    role: number;
    status: number;
    createdAt?: string | null;
    updatedAt?: string | null;
}

export const mapUserFromApi = (data: ApiUser): User => ({
    id: data.id,
    username: data.username,
    avatar_url: data.avatarUrl || '',
    bio: data.bio || '',
    role: data.role,
    status: data.status,
    created_at: data.createdAt || '',
    updated_at: data.updatedAt || '',
});

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
    const axiosLike = error as {
        response?: { data?: { message?: string } };
        message?: string;
    };
    return axiosLike?.response?.data?.message || axiosLike?.message || fallback;
};
