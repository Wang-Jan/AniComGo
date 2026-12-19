package com.anicomgo.dto.anime;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnimeResponse {

    private Long id;
    private String title;
    private String posterUrl;
    private Integer totalEpisodes;
    private LocalDate releaseDate;
    private String description;
    private Byte status;
    private BigDecimal rating;

    @Builder.Default
    private List<TagResponse> tags = new ArrayList<>();

    @Builder.Default
    private List<StudioResponse> studios = new ArrayList<>();

    @Builder.Default
    private List<CharacterResponse> characters = new ArrayList<>();

    @Builder.Default
    private List<VoiceActorResponse> voiceActors = new ArrayList<>();

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
