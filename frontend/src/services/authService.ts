import apiClient from './apiClient';
import jsCookie from 'js-cookie';
import type { User } from '../data/Model';
import { type ApiResponse, type ApiUser, mapUserFromApi } from './apiTypes';

interface AuthData {
    token: string;
    user: ApiUser;
}

export interface AuthResponse {
    code: number;
    message: string;
    data: {
        token: string;
        user: User;
    };
}

export interface RegisterParams {
    username: string;
    password?: string;
    avatarUrl?: string;
    bio?: string;
}

export interface LoginParams {
    username: string;
    password?: string;
}

const persistSession = (response: ApiResponse<AuthData>): AuthResponse => {
    if (response.code === 200 && response.data?.token) {
        const user = mapUserFromApi(response.data.user);
        jsCookie.set('token', response.data.token, { expires: 7 });
        localStorage.setItem('user', JSON.stringify(user));
        return {
            code: response.code,
            message: response.message,
            data: { token: response.data.token, user },
        };
    }
    return {
        code: response.code,
        message: response.message,
        data: { token: '', user: mapUserFromApi({ id: 0, username: '', role: 0, status: 0 }) },
    };
};

const authService = {
    login: async (credentials: LoginParams): Promise<AuthResponse> => {
        const response = await apiClient.post('/auth/login', credentials) as unknown as ApiResponse<AuthData>;
        return persistSession(response);
    },

    register: async (details: RegisterParams): Promise<AuthResponse> => {
        const response = await apiClient.post('/auth/register', details) as unknown as ApiResponse<AuthData>;
        return persistSession(response);
    },

    logout: () => {
        jsCookie.remove('token');
        localStorage.removeItem('user');
    },

    getCurrentUser: (): User | null => {
        const userStr = localStorage.getItem('user');
        if (!userStr) return null;
        try {
            return JSON.parse(userStr) as User;
        } catch {
            return null;
        }
    },

    checkAuth: async (): Promise<User | null> => {
        try {
            const response = await apiClient.get('/auth/me') as unknown as ApiResponse<ApiUser>;
            if (response.code === 200) {
                const user = mapUserFromApi(response.data);
                localStorage.setItem('user', JSON.stringify(user));
                return user;
            }
            return null;
        } catch {
            return null;
        }
    },
};

export default authService;
