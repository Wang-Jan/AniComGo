import { describe, expect, it } from 'vitest';
import type { Anime, Collection } from '../data/Model';
import { getRatingLevel } from '../data/Model';
import { getUpdateInfo, isWatching, processWatchList } from './animeUtils';

const createAnime = (overrides: Partial<Anime> = {}): Anime => ({
    id: 1,
    title: '测试番剧',
    poster_url: '/gallery/anime/test.jpg',
    total_episodes: 12,
    release_date: '2026-01-01',
    description: '简介',
    status: 2,
    rating: 4.2,
    tags: [],
    studios: [],
    ...overrides,
});

const createCollection = (overrides: Partial<Collection> = {}): Collection => ({
    id: 1,
    user_id: 2,
    anime_id: 1,
    progress: 3,
    rating: 0,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    anime: createAnime(),
    ...overrides,
});

describe('animeUtils', () => {
    it('returns update info for movie, completed, ongoing and unknown status', () => {
        expect(getUpdateInfo(createAnime({ type: 'Movie', status: 2, total_episodes: 1 }))).toBe('剧场版');
        expect(getUpdateInfo(createAnime({ status: 2, total_episodes: 12 }))).toBe('全12话');
        expect(getUpdateInfo(createAnime({ status: 1, total_episodes: 12 }))).toBe('更新至第10话');
        expect(getUpdateInfo(createAnime({ status: 1, total_episodes: 1 }))).toBe('更新至第1话');
        expect(getUpdateInfo(createAnime({ status: 0 }))).toBe('即将开播');
    });

    it('detects watching state from progress and total episodes', () => {
        expect(isWatching(createCollection({ progress: 3 }))).toBe(true);
        expect(isWatching(createCollection({ progress: 12 }))).toBe(false);
        expect(isWatching(createCollection({ progress: 99 }))).toBe(false);
        expect(isWatching(createCollection({ anime: undefined }))).toBe(false);
    });

    it('splits collections into watching and completed groups', () => {
        const watching = createCollection({ id: 1, progress: 2 });
        const completed = createCollection({ id: 2, progress: 12 });
        const result = processWatchList([watching, completed]);

        expect(result.watching.map((item) => item.id)).toEqual([1]);
        expect(result.completed.map((item) => item.id)).toEqual([2]);
    });

    it('maps rating values to the expected level labels', () => {
        expect(getRatingLevel(0).text).toBe('拉完了');
        expect(getRatingLevel(1).text).toBe('NPC');
        expect(getRatingLevel(2.5).text).toBe('人上人');
        expect(getRatingLevel(3).text).toBe('顶级');
        expect(getRatingLevel(4.9).text).toBe('夯');
        expect(getRatingLevel(5).text).toBe('夯爆了');
        expect(getRatingLevel(-1).text).toBe('暂无');
    });
});
