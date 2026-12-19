package com.anicomgo.controller;

import com.anicomgo.common.result.Result;
import com.anicomgo.common.security.SecurityUtils;
import com.anicomgo.dto.auth.UserProfileResponse;
import com.anicomgo.dto.user.ChangePasswordRequest;
import com.anicomgo.dto.user.UpdateProfileRequest;
import com.anicomgo.service.UsersService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UsersController {

    private final UsersService usersService;

    @PutMapping("/me")
    public Result<UserProfileResponse> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return Result.success("更新个人资料成功", usersService.updateProfile(SecurityUtils.getCurrentUserId(), request));
    }

    @PatchMapping("/me/password")
    public Result<String> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        usersService.changePassword(SecurityUtils.getCurrentUserId(), request);
        return Result.success("修改密码成功", null);
    }
}
