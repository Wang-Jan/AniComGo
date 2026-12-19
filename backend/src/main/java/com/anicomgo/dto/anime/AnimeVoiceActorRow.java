package com.anicomgo.dto.anime;

import lombok.Data;

@Data
public class AnimeVoiceActorRow {

    private Long animeId;
    private Long characterId;
    private Long voiceActorId;
    private String name;
}
