package com.anicomgo.dto.auth;

import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class UserProfileResponse {

    private Long id;
    private String username;
    private String avatarUrl;
    private String bio;
    private Byte role;
    private Byte status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
