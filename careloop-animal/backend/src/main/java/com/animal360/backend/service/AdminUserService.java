package com.animal360.backend.service;

import com.animal360.backend.dto.AdminUserResponse;
import com.animal360.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.data.domain.Sort;

import java.util.List;

@Service
public class AdminUserService {

    private final UserRepository userRepository;

    public AdminUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public List<AdminUserResponse> getAllUsers() {

        return userRepository
                .findAll(Sort.by(Sort.Direction.ASC, "userId"))
                .stream()
                .map(user -> new AdminUserResponse(
                        user.getUserId(),
                        user.getFullName(),
                        user.getEmail(),
                        String.valueOf(user.getRole())
                ))
                .toList();
    }
}