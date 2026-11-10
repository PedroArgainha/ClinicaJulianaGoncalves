package com.clinica.booking.web;

import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(
            @NotBlank(message = "Indique o email.") String email,
            @NotBlank(message = "Indique a palavra-passe.") String password) {}

    public record LoginResponse(String token, String name, String role) {}

    private final StaffRepository staff;
    private final PasswordEncoder encoder;
    private final TokenService tokens;

    public AuthController(StaffRepository staff, PasswordEncoder encoder, TokenService tokens) {
        this.staff = staff;
        this.encoder = encoder;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return staff.findByEmailIgnoreCase(req.email().trim())
                .filter(s -> s.isActive() && encoder.matches(req.password(), s.getPasswordHash()))
                .map(s -> new LoginResponse(tokens.issue(s), s.getName(), s.getRole().name()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Email ou palavra-passe incorretos."));
    }
}
