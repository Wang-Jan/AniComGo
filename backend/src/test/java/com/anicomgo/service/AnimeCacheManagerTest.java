package com.anicomgo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.anicomgo.common.config.CacheConfig;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@ExtendWith(MockitoExtension.class)
class AnimeCacheManagerTest {

    @Mock
    private CacheManager cacheManager;

    @Mock
    private Cache detailCache;

    @Mock
    private Cache listCache;

    private AnimeCacheManager animeCacheManager;

    @BeforeEach
    void setUp() {
        animeCacheManager = new AnimeCacheManager(cacheManager);
        lenient().when(cacheManager.getCache(CacheConfig.ANIME_DETAIL_CACHE)).thenReturn(detailCache);
        lenient().when(cacheManager.getCache(CacheConfig.ANIME_LIST_CACHE)).thenReturn(listCache);
    }

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void evictNowEvictsDetailKeyAndClearsListCache() {
        animeCacheManager.evictNow(3L);

        verify(detailCache).evict(3L);
        verify(listCache).clear();
    }

    @Test
    void evictNowIgnoresNullAnimeIdForDetailCache() {
        animeCacheManager.evictNow(null);

        verify(detailCache, never()).evict(null);
        verify(listCache).clear();
    }

    @Test
    void evictAfterCommitWithoutActiveTransactionEvictsImmediately() {
        animeCacheManager.evictAfterCommit(5L);

        verify(detailCache).evict(5L);
        verify(listCache).clear();
    }

    @Test
    void evictAfterCommitWaitsForCommitWhenSynchronizationIsActive() {
        TransactionSynchronizationManager.initSynchronization();

        animeCacheManager.evictAfterCommit(7L);

        verify(detailCache, never()).evict(7L);
        verify(listCache, never()).clear();

        List<TransactionSynchronization> synchronizations = TransactionSynchronizationManager.getSynchronizations();
        assertThat(synchronizations).hasSize(1);
        synchronizations.forEach(TransactionSynchronization::afterCommit);

        verify(detailCache).evict(7L);
        verify(listCache).clear();
    }

    @Test
    void cacheFailuresAreSwallowedSoDatabaseWritesAreNotBroken() {
        Cache failingDetail = mock(Cache.class);
        lenient().when(cacheManager.getCache(CacheConfig.ANIME_DETAIL_CACHE)).thenReturn(failingDetail);
        doThrow(new RuntimeException("redis down")).when(failingDetail).evict(9L);
        doThrow(new RuntimeException("redis down")).when(listCache).clear();

        assertThatCode(() -> animeCacheManager.evictNow(9L)).doesNotThrowAnyException();
    }
}
