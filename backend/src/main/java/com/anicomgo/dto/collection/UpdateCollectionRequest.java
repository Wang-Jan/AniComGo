package com.anicomgo.dto.collection;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Data;

@Data
public class UpdateCollectionRequest {

    @Min(value = 0, message = "观看进度不能小于 0")
    private Integer progress;

    @Min(value = 1, message = "评分不能小于 1")
    @Max(value = 5, message = "评分不能大于 5")
    private Integer rating;
}
