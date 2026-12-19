package com.anicomgo.dto.anime;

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
public class CharacterResponse {

    private Long id;
    private String name;
    private String description;
    private String avatarUrl;
    private String role;

    @Builder.Default
    private List<VoiceActorResponse> voiceActors = new ArrayList<>();
}
