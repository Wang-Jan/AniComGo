import apiClient from './apiClient';
import type { Anime, Character, VoiceActor } from '../data/Model';

interface NamedApiItem {
    id: number;
    name: string;
}

interface VoiceActorApi {
    id: number;
    name: string;
    avatarUrl?: string | null;
}

interface CharacterApi {
    id: number;
    name: string;
    description?: string | null;
    avatarUrl?: string | null;
    role?: string | null;
    voiceActors?: VoiceActorApi[];
}

interface AnimeApiResponse {
    id: number;
    title: string;
    posterUrl?: string | null;
    poster_url?: string | null;
    totalEpisodes?: number | null;
    total_episodes?: number | null;
    releaseDate?: string | null;
    release_date?: string | null;
    description?: string | null;
    status: number;
    rating?: number | null;
    tags?: NamedApiItem[] | string | null;
    studios?: NamedApiItem[] | string | null;
    characters?: CharacterApi[];
    voiceActors?: VoiceActorApi[];
    voice_actors?: VoiceActorApi[];
    createdAt?: string | null;
    updatedAt?: string | null;
}

interface PageResponse<T> {
    records: T[];
    total: number;
    current?: number;
    size?: number;
    pages?: number;
}

interface ApiResponse<T> {
    code: number;
    message: string;
    data: T;
}

const parseNamedList = (value: NamedApiItem[] | string | null | undefined): NamedApiItem[] => {
    if (Array.isArray(value)) {
        return value
            .map((item, index) => {
                if (typeof item === 'string') {
                    return { id: index, name: item };
                }
                return { id: item.id ?? index, name: item.name ?? '' };
            })
            .filter(item => item.name);
    }
    if (typeof value === 'string') {
        return value
            .split(/[,，]/)
            .map(name => name.trim())
            .filter(Boolean)
            .map((name, index) => ({ id: index, name }));
    }
    return [];
};

const mapVoiceActor = (actor: VoiceActorApi): VoiceActor => ({
    id: actor.id,
    name: actor.name,
    avatar_url: actor.avatarUrl || undefined,
    created_at: '',
    updated_at: '',
});

const mapCharacter = (character: CharacterApi): Character => ({
    id: character.id,
    name: character.name,
    description: character.description || '',
    avatar_url: character.avatarUrl || '',
    role: character.role || undefined,
    voiceActors: (character.voiceActors || []).map(mapVoiceActor),
    created_at: '',
    updated_at: '',
});

// Mapper to convert API camelCase to Model snake_case
const mapAnimeFromApi = (data: AnimeApiResponse): Anime => {
    const characters = (data.characters || []).map(mapCharacter);
    const voiceActors: VoiceActor[] = [];
    const seenVoiceActorIds = new Set<number>();
    const collectVoiceActor = (actor: VoiceActorApi) => {
        if (!seenVoiceActorIds.has(actor.id)) {
            seenVoiceActorIds.add(actor.id);
            voiceActors.push(mapVoiceActor(actor));
        }
    };
    (data.voiceActors || data.voice_actors || []).forEach(collectVoiceActor);
    (data.characters || []).forEach(character => (character.voiceActors || []).forEach(collectVoiceActor));

    return {
        id: data.id,
        title: data.title,
        poster_url: data.posterUrl || data.poster_url || '',
        total_episodes: data.totalEpisodes ?? data.total_episodes ?? 0,
        release_date: data.releaseDate || data.release_date || '',
        description: data.description || '',
        status: data.status,
        rating: data.rating ?? 0,
        tags: parseNamedList(data.tags),
        studios: parseNamedList(data.studios),
        type: 'TV',
        created_at: data.createdAt || '',
        updated_at: data.updatedAt || '',
        characters,
        voice_actors: voiceActors,
    };
};

const joinNames = (items: Array<{ name: string } | string> | undefined): string => {
    if (!Array.isArray(items)) {
        return '';
    }
    return items
        .map(item => (typeof item === 'string' ? item : item.name))
        .map(name => name.trim())
        .filter(Boolean)
        .join(',');
};

// Mapper for creating/updating anime (Frontend -> Backend)
const mapAnimeToApi = (anime: Partial<Anime>): Record<string, unknown> => ({
    title: anime.title,
    posterUrl: anime.poster_url,
    totalEpisodes: anime.total_episodes,
    releaseDate: anime.release_date || undefined,
    description: anime.description,
    status: anime.status,
    rating: anime.rating,
    tags: joinNames(anime.tags),
    studios: joinNames(anime.studios),
});

const ensureSuccess = (response: ApiResponse<unknown>, fallback: string): void => {
    if (response.code !== 200) {
        throw new Error(response.message || fallback);
    }
};

const animeService = {
    // 分页获取番剧列表
    getAnimes: async (page = 1, size = 10, keyword?: string, status?: number): Promise<{ list: Anime[]; total: number }> => {
        const params: Record<string, string | number> = { page, size };
        if (keyword) params.title = keyword;
        if (status !== undefined) params.status = status;

        const response = await apiClient.get('/animes', { params }) as unknown as ApiResponse<PageResponse<AnimeApiResponse>>;
        if (response.code === 200) {
            return {
                list: response.data.records.map(mapAnimeFromApi),
                total: response.data.total,
            };
        }
        return { list: [], total: 0 };
    },

    // 获取番剧详情
    getAnimeById: async (id: number): Promise<Anime | null> => {
        try {
            const response = await apiClient.get(`/animes/${id}`) as unknown as ApiResponse<AnimeApiResponse>;
            if (response.code === 200) {
                return mapAnimeFromApi(response.data);
            }
        } catch (error) {
            console.error(error);
        }
        return null;
    },

    // Admin: Create Anime
    createAnime: async (anime: Partial<Anime>): Promise<void> => {
        const payload = mapAnimeToApi(anime);
        const response = await apiClient.post('/animes', payload) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '新增番剧失败');
    },

    // Admin: Update Anime
    updateAnime: async (id: number, anime: Partial<Anime>): Promise<void> => {
        const payload = mapAnimeToApi(anime);
        const response = await apiClient.put(`/animes/${id}`, payload) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '修改番剧失败');
    },

    // Admin: Delete Anime
    deleteAnime: async (id: number): Promise<void> => {
        const response = await apiClient.delete(`/animes/${id}`) as unknown as ApiResponse<unknown>;
        ensureSuccess(response, '删除番剧失败');
    },
};

export default animeService;
