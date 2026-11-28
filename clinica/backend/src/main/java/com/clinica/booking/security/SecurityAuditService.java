package com.clinica.booking.security;
import java.time.Clock;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
/** Auditoria sem palavras-passe, códigos, endereços de recuperação ou tokens. */
@Service
public class SecurityAuditService {
 private final JdbcTemplate db;private final Clock clock;
 public SecurityAuditService(JdbcTemplate db,Clock clock){this.db=db;this.clock=clock;}
 @Transactional(propagation=Propagation.REQUIRES_NEW)
 public void record(Long id,String event){db.update("insert into auth_audit(occurred_at,staff_id,event) values (?,?,?)",java.sql.Timestamp.from(clock.instant()),id,event);}
}
