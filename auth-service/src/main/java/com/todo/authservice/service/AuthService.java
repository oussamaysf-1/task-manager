package com.todo.authservice.service;

import com.todo.authservice.dto.AuthResponse;
import com.todo.authservice.dto.LoginRequest;
import com.todo.authservice.dto.RegisterRequest;

public interface AuthService {
    AuthResponse register(RegisterRequest request);
    AuthResponse login(LoginRequest request);
}
