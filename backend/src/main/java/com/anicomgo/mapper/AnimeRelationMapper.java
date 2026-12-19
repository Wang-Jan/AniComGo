package com.anicomgo.mapper;

import com.anicomgo.dto.anime.AnimeCharacterRow;
import com.anicomgo.dto.anime.AnimeStudioRow;
import com.anicomgo.dto.anime.AnimeTagRow;
import com.anicomgo.dto.anime.AnimeVoiceActorRow;
import java.util.List;
import org.apache.ibatis.annotations.Param;

public interface AnimeRelationMapper {

    List<AnimeTagRow> selectTagsByAnimeIds(@Param("animeIds") List<Long> animeIds);

    List<AnimeStudioRow> selectStudiosByAnimeIds(@Param("animeIds") List<Long> animeIds);

    List<AnimeCharacterRow> selectCharactersByAnimeIds(@Param("animeIds") List<Long> animeIds);

    List<AnimeVoiceActorRow> selectVoiceActorsByAnimeIds(@Param("animeIds") List<Long> animeIds);

    Long selectTagIdByName(@Param("name") String name);

    int insertTag(@Param("name") String name);

    int insertAnimeTag(@Param("animeId") Long animeId, @Param("tagId") Long tagId);

    int deleteAnimeTags(@Param("animeId") Long animeId);

    Long selectStudioIdByName(@Param("name") String name);

    int insertStudio(@Param("name") String name);

    int insertAnimeStudio(@Param("animeId") Long animeId, @Param("studioId") Long studioId);

    int deleteAnimeStudios(@Param("animeId") Long animeId);

    int countCollectionsByAnimeId(@Param("animeId") Long animeId);

    int countCommentsByAnimeId(@Param("animeId") Long animeId);
}
