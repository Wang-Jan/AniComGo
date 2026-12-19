package com.anicomgo.service.impl;

import com.anicomgo.common.exception.BusinessException;
import com.anicomgo.common.result.ResultCode;
import com.anicomgo.common.config.CacheConfig;
import com.anicomgo.dto.anime.AnimeCharacterRow;
import com.anicomgo.dto.anime.AnimeRequest;
import com.anicomgo.dto.anime.AnimeResponse;
import com.anicomgo.dto.anime.AnimeStudioRow;
import com.anicomgo.dto.anime.AnimeTagRow;
import com.anicomgo.dto.anime.AnimeVoiceActorRow;
import com.anicomgo.dto.anime.CharacterResponse;
import com.anicomgo.dto.anime.StudioResponse;
import com.anicomgo.dto.anime.TagResponse;
import com.anicomgo.dto.anime.VoiceActorResponse;
import com.anicomgo.dto.common.PageResponse;
import com.anicomgo.entity.Animes;
import com.anicomgo.mapper.AnimeRelationMapper;
import com.anicomgo.mapper.AnimesMapper;
import com.anicomgo.service.AnimesService;
import com.anicomgo.service.AnimeCacheManager;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.cache.annotation.Cacheable;

@Service
public class AnimesServiceImpl extends ServiceImpl<AnimesMapper, Animes> implements AnimesService {

    private final AnimeRelationMapper animeRelationMapper;
    private final AnimeCacheManager animeCacheManager;

    public AnimesServiceImpl(AnimeRelationMapper animeRelationMapper, AnimeCacheManager animeCacheManager) {
        this.animeRelationMapper = animeRelationMapper;
        this.animeCacheManager = animeCacheManager;
    }

    @Override
    @Cacheable(
            cacheNames = CacheConfig.ANIME_LIST_CACHE,
            key = "#page + ':' + #size + ':' + (#title == null || #title.trim().isEmpty() ? 'all' : #title.trim()) + ':' + (#status == null ? 'all' : #status)"
    )
    public PageResponse<AnimeResponse> pageAnimeResponses(long page, long size, String title, Integer status) {
        Page<Animes> pageRequest = new Page<>(page, size);
        LambdaQueryWrapper<Animes> queryWrapper = new LambdaQueryWrapper<>();
        queryWrapper.like(StringUtils.hasText(title), Animes::getTitle, title == null ? null : title.trim());
        queryWrapper.eq(status != null, Animes::getStatus, status);
        queryWrapper.orderByDesc(Animes::getCreatedAt).orderByDesc(Animes::getId);

        IPage<Animes> animePage = page(pageRequest, queryWrapper);
        Map<Long, AnimeResponse> assembled = assemble(animePage.getRecords());
        List<AnimeResponse> records = animePage.getRecords().stream()
                .map(anime -> assembled.get(anime.getId()))
                .toList();
        return PageResponse.<AnimeResponse>builder()
                .records(records)
                .total(animePage.getTotal())
                .current(animePage.getCurrent())
                .size(animePage.getSize())
                .pages(animePage.getPages())
                .build();
    }

    @Override
    @Cacheable(cacheNames = CacheConfig.ANIME_DETAIL_CACHE, key = "#animeId")
    public AnimeResponse getAnimeResponse(Long animeId) {
        Animes anime = getById(animeId);
        if (anime == null) {
            throw new BusinessException(ResultCode.NOT_FOUND, "番剧不存在");
        }
        return assemble(List.of(anime)).get(animeId);
    }

    @Override
    @Transactional
    public void createAnime(AnimeRequest request) {
        Animes anime = buildAnime(request);
        if (!save(anime)) {
            throw new BusinessException(ResultCode.ERROR, "新增番剧失败");
        }
        syncTags(anime.getId(), request.getTags());
        syncStudios(anime.getId(), request.getStudios());
        animeCacheManager.evictAfterCommit(anime.getId());
    }

    @Override
    @Transactional
    public void updateAnime(Long animeId, AnimeRequest request) {
        Animes existingAnime = getById(animeId);
        if (existingAnime == null) {
            throw new BusinessException(ResultCode.NOT_FOUND, "番剧不存在");
        }

        Animes anime = buildAnime(request);
        anime.setId(animeId);
        if (!updateById(anime)) {
            throw new BusinessException(ResultCode.ERROR, "修改番剧失败");
        }
        syncTags(animeId, request.getTags());
        syncStudios(animeId, request.getStudios());
        animeCacheManager.evictAfterCommit(animeId);
    }

    @Override
    @Transactional
    public void deleteAnime(Long animeId) {
        Animes existingAnime = getById(animeId);
        if (existingAnime == null) {
            throw new BusinessException(ResultCode.NOT_FOUND, "番剧不存在");
        }
        int collectionCount = animeRelationMapper.countCollectionsByAnimeId(animeId);
        int commentCount = animeRelationMapper.countCommentsByAnimeId(animeId);
        if (collectionCount > 0 || commentCount > 0) {
            throw new BusinessException(ResultCode.BAD_REQUEST, "该番剧存在追番或评论记录，无法删除");
        }
        if (!removeById(animeId)) {
            throw new BusinessException(ResultCode.ERROR, "删除番剧失败");
        }
        animeCacheManager.evictAfterCommit(animeId);
    }

    private Map<Long, AnimeResponse> assemble(List<Animes> animes) {
        Map<Long, AnimeResponse> result = new LinkedHashMap<>();
        if (animes == null || animes.isEmpty()) {
            return result;
        }
        for (Animes anime : animes) {
            result.put(anime.getId(), AnimeResponse.builder()
                    .id(anime.getId())
                    .title(anime.getTitle())
                    .posterUrl(anime.getPosterUrl())
                    .totalEpisodes(anime.getTotalEpisodes())
                    .releaseDate(anime.getReleaseDate())
                    .description(anime.getDescription())
                    .status(anime.getStatus())
                    .rating(anime.getRating())
                    .createdAt(anime.getCreatedAt())
                    .updatedAt(anime.getUpdatedAt())
                    .tags(new ArrayList<>())
                    .studios(new ArrayList<>())
                    .characters(new ArrayList<>())
                    .voiceActors(new ArrayList<>())
                    .build());
        }

        List<Long> animeIds = new ArrayList<>(result.keySet());
        for (AnimeTagRow row : animeRelationMapper.selectTagsByAnimeIds(animeIds)) {
            AnimeResponse response = result.get(row.getAnimeId());
            if (response != null) {
                response.getTags().add(new TagResponse(row.getTagId(), row.getName()));
            }
        }
        for (AnimeStudioRow row : animeRelationMapper.selectStudiosByAnimeIds(animeIds)) {
            AnimeResponse response = result.get(row.getAnimeId());
            if (response != null) {
                response.getStudios().add(new StudioResponse(row.getStudioId(), row.getName()));
            }
        }

        Map<String, CharacterResponse> characterMap = new HashMap<>();
        for (AnimeCharacterRow row : animeRelationMapper.selectCharactersByAnimeIds(animeIds)) {
            AnimeResponse response = result.get(row.getAnimeId());
            if (response == null) {
                continue;
            }
            CharacterResponse character = CharacterResponse.builder()
                    .id(row.getCharacterId())
                    .name(row.getName())
                    .description(row.getDescription())
                    .avatarUrl(row.getAvatarUrl())
                    .role(row.getRole())
                    .voiceActors(new ArrayList<>())
                    .build();
            response.getCharacters().add(character);
            characterMap.put(row.getAnimeId() + ":" + row.getCharacterId(), character);
        }
        for (AnimeVoiceActorRow row : animeRelationMapper.selectVoiceActorsByAnimeIds(animeIds)) {
            AnimeResponse response = result.get(row.getAnimeId());
            if (response == null) {
                continue;
            }
            CharacterResponse character = characterMap.get(row.getAnimeId() + ":" + row.getCharacterId());
            if (character != null) {
                character.getVoiceActors().add(new VoiceActorResponse(row.getVoiceActorId(), row.getName()));
            }
            boolean exists = response.getVoiceActors().stream()
                    .anyMatch(actor -> actor.getId().equals(row.getVoiceActorId()));
            if (!exists) {
                response.getVoiceActors().add(new VoiceActorResponse(row.getVoiceActorId(), row.getName()));
            }
        }
        return result;
    }

    private void syncTags(Long animeId, String rawTags) {
        List<String> names = parseNames(rawTags, 50, "单个标签长度不能超过 50 个字符");
        animeRelationMapper.deleteAnimeTags(animeId);
        for (String name : names) {
            Long tagId = animeRelationMapper.selectTagIdByName(name);
            if (tagId == null) {
                animeRelationMapper.insertTag(name);
                tagId = animeRelationMapper.selectTagIdByName(name);
            }
            animeRelationMapper.insertAnimeTag(animeId, tagId);
        }
    }

    private void syncStudios(Long animeId, String rawStudios) {
        List<String> names = parseNames(rawStudios, 100, "单个制作公司名称长度不能超过 100 个字符");
        animeRelationMapper.deleteAnimeStudios(animeId);
        for (String name : names) {
            Long studioId = animeRelationMapper.selectStudioIdByName(name);
            if (studioId == null) {
                animeRelationMapper.insertStudio(name);
                studioId = animeRelationMapper.selectStudioIdByName(name);
            }
            animeRelationMapper.insertAnimeStudio(animeId, studioId);
        }
    }

    private List<String> parseNames(String rawValue, int maxLength, String tooLongMessage) {
        if (!StringUtils.hasText(rawValue)) {
            return List.of();
        }
        String normalized = rawValue.replace('，', ',');
        Set<String> names = new LinkedHashSet<>();
        for (String part : normalized.split(",")) {
            String name = part.trim();
            if (name.isEmpty()) {
                continue;
            }
            if (name.length() > maxLength) {
                throw new BusinessException(ResultCode.BAD_REQUEST, tooLongMessage);
            }
            names.add(name);
        }
        return new ArrayList<>(names);
    }

    private Animes buildAnime(AnimeRequest request) {
        Animes anime = new Animes();
        anime.setTitle(request.getTitle().trim());
        anime.setPosterUrl(trimToNull(request.getPosterUrl()));
        anime.setRating(request.getRating());
        anime.setTotalEpisodes(request.getTotalEpisodes());
        anime.setReleaseDate(request.getReleaseDate());
        anime.setDescription(trimToNull(request.getDescription()));
        anime.setStatus(request.getStatus());
        return anime;
    }

    private String trimToNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }
}
