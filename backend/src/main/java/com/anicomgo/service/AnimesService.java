package com.anicomgo.service;

import com.anicomgo.dto.anime.AnimeRequest;
import com.anicomgo.dto.anime.AnimeResponse;
import com.anicomgo.dto.common.PageResponse;
import com.anicomgo.entity.Animes;
import com.baomidou.mybatisplus.extension.service.IService;

/**
 * <p>
 *  服务类
 * </p>
 *
 * @author AniComGo
 * @since 2026-03-20
 */
public interface AnimesService extends IService<Animes> {

    PageResponse<AnimeResponse> pageAnimeResponses(long page, long size, String title, Integer status);

    AnimeResponse getAnimeResponse(Long animeId);

    void createAnime(AnimeRequest request);

    void updateAnime(Long animeId, AnimeRequest request);

    void deleteAnime(Long animeId);
}
