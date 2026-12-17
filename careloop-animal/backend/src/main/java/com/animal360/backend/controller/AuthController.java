
package com.animal360.backend.controller;

import com.animal360.backend.dto.UserRegistrationRequest;
import com.animal360.backend.dto.UserRegistrationResponse;
import com.animal360.backend.dto.UserLoginRequest;
import com.animal360.backend.service.UserService;
import com.animal360.backend.dto.UserLoginResponse;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;

    public AuthController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    public UserRegistrationResponse registerUser(
            @Valid @RequestBody UserRegistrationRequest request) {

        return userService.registerUser(request);
    }

    @PostMapping("/login")
    public UserLoginResponse loginUser(
            @Valid @RequestBody UserLoginRequest request) {

        return userService.loginUser(request);
    }
}