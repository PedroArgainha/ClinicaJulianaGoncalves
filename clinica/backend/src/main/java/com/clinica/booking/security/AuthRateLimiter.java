package com.clinica.booking.security;
import java.time.*;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.dao.DataIntegrityViolationException;
import com.clinica.booking.web.ApiException;
import org.springframework.http.HttpStatus;
/** Limites persistentes partilhados entre instâncias; transação independente das falhas de login. */
@Service
public class AuthRateLimiter {
 private final JdbcTemplate db;private final TransactionTemplate tx;private final AuthSecrets secrets;private final AuthSettings settings;private final Clock clock;
 public AuthRateLimiter(JdbcTemplate db,PlatformTransactionManager manager,AuthSecrets secrets,AuthSettings settings,Clock clock){this.db=db;this.secrets=secrets;this.settings=settings;this.clock=clock;tx=new TransactionTemplate(manager);tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);}
 public void hit(String key,int limit,Duration period){hit(key,limit,period,"Demasiadas tentativas. Aguarde antes de tentar novamente.");}
 public void hit(String key,int limit,Duration period,String message){
  String bucket=secrets.hash(key);Instant now=clock.instant();
  Boolean allowed=null;
  for(int retry=0;retry<3;retry++)try{allowed=tx.execute(status->{
   var rows=db.queryForList("select window_start,attempts from auth_rate_limits where bucket=? for update",bucket);
   if(rows.isEmpty()){db.update("insert into auth_rate_limits(bucket,window_start,attempts) values (?,?,1)",bucket,java.sql.Timestamp.from(now));return true;}
   Object timestamp=rows.get(0).get("window_start");
   Instant start=timestamp instanceof java.time.OffsetDateTime offset?offset.toInstant():((java.sql.Timestamp)timestamp).toInstant();
   if(!now.isBefore(start.plus(period))){db.update("update auth_rate_limits set window_start=?,attempts=1 where bucket=?",java.sql.Timestamp.from(now),bucket);return true;}
   int attempts=((Number)rows.get(0).get("attempts")).intValue();
   if(attempts>=limit*Math.max(1,settings.rateMultiplier()))return false;
   db.update("update auth_rate_limits set attempts=attempts+1 where bucket=?",bucket);return true;
  });break;}catch(DataIntegrityViolationException e){if(retry==2)throw e;}
  if(!Boolean.TRUE.equals(allowed))throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,message);
 }
}
