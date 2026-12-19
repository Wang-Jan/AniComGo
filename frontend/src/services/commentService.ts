import apiClient from './apiClient';
import type { Comment } from '../data/Model';
import type { ApiResponse, PageData } from './apiTypes';

interface ApiComment {
    id: number;
    userId: number;
    animeId: number;
    parentId?: number | null;
    content: string;
    likesCount?: number;
    status: number;
    createdAt?: string | null;
    updatedAt?: string | null;
}

export interface CommentListResult {
    list: Comment[];
    total: number;
}

export interface CommentLikeResult {
    commentId?: number;
    likesCount?: number;
    liked?: boolean;
}

export interface CommentAuditFilters {
    status?: number;
    keyword?: string;
}

const mapCommentFromApi = (comment: ApiComment): Comment => ({
    id: comment.id,
    user_id: comment.userId,
    anime_id: comment.animeId,
    parent_id: comment.parentId ?? null,
    content: comment.content,
    likes_count: comment.likesCount ?? 0,
    status: comment.status,
    created_at: comment.createdAt || '',
    updated_at: comment.updatedAt || '',
});

const ensureSuccess = (response: ApiResponse<unknown>, fallback: string): void => {
    if (response.code !== 200) {
        throw new Error(response.message || fallback);
    }
};

const commentService = {
    getCommentsToAudit: async (
        page = 1,
        size = 10,
        filters: CommentAuditFilters = {}
    ): Promise<CommentListResult> => {
        const params: Record<string, string | number> = { page, size };
        if (filters.status !== undefined) params.status = filters.status;
        if (filters.keyword) params.keyword = filters.keyword;
        const response = await apiClient.get('/admin/comments', { params }) as unknown as ApiResponse<PageData<ApiComment>>;
        ensureSuccess(response, '加载评论失败');
        return {
            list: response.data.records.map(mapCommentFromApi),
            total: response.data.total,
        };
    },

    auditComment: async (commentId: number, visible: boolean): Promise<void> => {
        const response = await apiClient.patch(`/admin/comments/${commentId}/status`, {
            status: visible ? 1 : 0,
        }) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '审核评论失败');
    },

    batchAuditComments: async (ids: number[], visible: boolean): Promise<void> => {
        const response = await apiClient.patch('/admin/comments/status/batch', {
            ids,
            status: visible ? 1 : 0,
        }) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '批量审核评论失败');
    },

    deleteCommentAdmin: async (commentId: number): Promise<void> => {
        const response = await apiClient.delete(`/admin/comments/${commentId}`) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '删除评论失败');
    },

    getComments: async (
        page = 1,
        size = 10,
        animeId?: number | string,
        userId?: number
    ): Promise<CommentListResult> => {
        try {
            const params: Record<string, string | number> = { page, size };
            if (animeId) params.animeId = Number(animeId);
            if (userId) params.userId = userId;
            const response = await apiClient.get('/comments', { params }) as unknown as ApiResponse<PageData<ApiComment>>;
            ensureSuccess(response, '加载评论失败');
            return {
                list: response.data.records.map(mapCommentFromApi),
                total: response.data.total,
            };
        } catch (error) {
            console.error('Failed to load comments', error);
            return { list: [], total: 0 };
        }
    },

    getCommentLikeStatus: async (commentId: number): Promise<CommentLikeResult> => {
        try {
            const response = await apiClient.get(`/comments/${commentId}/like-status`) as unknown as ApiResponse<CommentLikeResult>;
            return response.code === 200 ? response.data : {};
        } catch {
            return {};
        }
    },

    addComment: async (animeId: number, content: string, parentId?: number): Promise<boolean> => {
        try {
            const payload: Record<string, string | number> = { animeId, content };
            if (parentId) payload.parentId = parentId;
            const response = await apiClient.post('/comments', payload) as unknown as ApiResponse<unknown>;
            return response.code === 200;
        } catch (error) {
            console.error('Failed to add comment', error);
            return false;
        }
    },

    likeComment: async (commentId: number): Promise<CommentLikeResult> => {
        try {
            const response = await apiClient.patch(`/comments/${commentId}/like`) as unknown as ApiResponse<CommentLikeResult>;
            return response.code === 200 ? response.data : {};
        } catch {
            return {};
        }
    },

    unlikeComment: async (commentId: number): Promise<CommentLikeResult> => {
        try {
            const response = await apiClient.delete(`/comments/${commentId}/like`) as unknown as ApiResponse<CommentLikeResult>;
            return response.code === 200 ? response.data : {};
        } catch {
            return {};
        }
    },
};

export default commentService;
