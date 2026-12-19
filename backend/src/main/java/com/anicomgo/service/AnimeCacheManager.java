package com.anicomgo.service;

import com.anicomgo.common.config.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class AnimeCacheManager {

    private static final Logger log = LoggerFactory.getLogger(AnimeCacheManager.class);

    private final CacheManager cacheManager;

    public AnimeCacheManager(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    public void evictAfterCommit(Long animeId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evictNow(animeId);
                }
            });
        } else {
            evictNow(animeId);
        }
    }

    public void evictNow(Long animeId) {
        if (animeId != null) {
            evict(CacheConfig.ANIME_DETAIL_CACHE, animeId);
        }
        clear(CacheConfig.ANIME_LIST_CACHE);
    }

    private void evict(String cacheName, Object key) {
        try {
            Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.evict(key);
            }
        } catch (RuntimeException exception) {
            log.warn("Redis cache eviction failed after commit. cache={}, key={}, error={}",
                    cacheName, key, exception.getMessage());
        }
    }

    private void clear(String cacheName) {
        try {
            Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.clear();
            }
        } catch (RuntimeException exception) {
            log.warn("Redis cache clear failed after commit. cache={}, error={}",
                    cacheName, exception.getMessage());
        }
    }
}
