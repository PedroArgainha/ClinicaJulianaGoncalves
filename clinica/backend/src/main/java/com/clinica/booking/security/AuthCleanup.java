package com.clinica.booking.security;
import java.time.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.*;
@Component @EnableScheduling
public class AuthCleanup {
 private final JdbcTemplate db;private final Clock clock;
 public AuthCleanup(JdbcTemplate db,Clock clock){this.db=db;this.clock=clock;}
 @Scheduled(initialDelay=3600000,fixedDelay=3600000)
 public void cleanup(){Instant now=clock.instant();db.update("delete from auth_credentials where expires_at < ?",java.sql.Timestamp.from(now.minus(Duration.ofDays(1))));db.update("delete from auth_rate_limits where window_start < ?",java.sql.Timestamp.from(now.minus(Duration.ofDays(2))));db.update("delete from auth_audit where occurred_at < ?",java.sql.Timestamp.from(now.minus(Duration.ofDays(180))));}
}
