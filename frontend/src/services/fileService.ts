import apiClient from './apiClient';
import type { ApiResponse } from './apiTypes';

const fileService = {
    uploadImage: async (
        file: File,
        type: 'common' | 'avatar' | 'poster' = 'common'
    ): Promise<string> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);

        const response = await apiClient.post('/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }) as unknown as ApiResponse<string>;

        if (response.code === 200) {
            return response.data;
        }
        throw new Error(response.message || 'Upload failed');
    },
};

export default fileService;
