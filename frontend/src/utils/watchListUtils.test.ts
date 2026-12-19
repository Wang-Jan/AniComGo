import { describe, expect, it } from 'vitest';
import type { Collection } from '../data/Model';
import { isWatchingCollection, processUserWatchList } from './watchListUtils';

const collectionWith = (id: number, progress: number, totalEpisodes?: number): Collection => ({
    id,
    user_id: 2,
    anime_id: id,
    progress,
    rating: 0,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    anime: totalEpisodes === undefined
        ? undefined
        : {
            id,
            title: `番剧${id}`,
            poster_url: '',
            total_episodes: totalEpisodes,
            release_date: '2026-01-01',
            description: '',
            status: 2,
            rating: 4,
            tags: [],
            studios: [],
        },
});

describe('watchListUtils', () => {
    it('treats progress below total as watching', () => {
        expect(isWatchingCollection(collectionWith(1, 0, 12))).toBe(true);
        expect(isWatchingCollection(collectionWith(2, 11, 12))).toBe(true);
        expect(isWatchingCollection(collectionWith(3, 12, 12))).toBe(false);
        expect(isWatchingCollection(collectionWith(4, 13, 12))).toBe(false);
        expect(isWatchingCollection(collectionWith(5, 1))).toBe(false);
    });

    it('splits valid and missing-anime collections like the existing UI logic', () => {
        const items = [
            collectionWith(1, 0, 12),
            collectionWith(2, 12, 12),
            collectionWith(3, 5, 24),
            collectionWith(4, 1),
        ];
        const { watching, completed } = processUserWatchList(items);

        expect(watching.map((item) => item.id)).toEqual([1, 3]);
        expect(completed.map((item) => item.id)).toEqual([2, 4]);
    });
});
