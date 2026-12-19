package com.anicomgo.dto.anime;

import lombok.Data;

@Data
public class AnimeTagRow {

    private Long animeId;
    private Long tagId;
    private String name;
}
