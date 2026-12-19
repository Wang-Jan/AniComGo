package com.anicomgo.dto.anime;

import lombok.Data;

@Data
public class AnimeCharacterRow {

    private Long animeId;
    private Long characterId;
    private String name;
    private String description;
    private String avatarUrl;
    private String role;
}
