package com.clinica.booking.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity @Table(name="auth_credentials")
public class AuthCredential {
 @Id public String tokenHash;
 public Long staffId;
 public String kind;
 public int accountVersion;
 public Instant createdAt;
 public Instant expiresAt;
 public Instant lastUsedAt;
 public Instant verifiedAt;
 public String bindingHash;
 public String codeHash;
 public int attempts;
 public Instant lastSentAt;
}
