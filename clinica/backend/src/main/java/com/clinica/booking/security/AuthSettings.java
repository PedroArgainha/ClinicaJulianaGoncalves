package com.clinica.booking.security;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
@ConfigurationProperties("app.auth")
public record AuthSettings(@DefaultValue("true") boolean secureCookies,
 @DefaultValue("https://clinicajulianagoncalves.pt") String publicUrl,
 @DefaultValue("1") int rateMultiplier) {}
