package com.clinica.booking.security;

import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.service.SecurityMailService;
import com.clinica.booking.web.ApiException;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

@Service @Transactional
public class EmailAuthService {
 public record Account(Long id,String name,String role) {}
 public record Login(String challengeId,Account account,String sessionToken,String trustedToken) {}
 public record Identity(Long id,String sessionHash,Instant verifiedAt) implements java.security.Principal {public String getName(){return id.toString();}}
 private final StaffRepository staff;private final AuthCredentialRepository credentials;private final AuthSecrets secrets;private final AuthRateLimiter rates;private final PasswordEncoder encoder;private final SecurityMailService mail;private final Clock clock;private final AuthSettings settings;private final SecurityAuditService audits;
 private final String dummyHash;
 public EmailAuthService(StaffRepository staff,AuthCredentialRepository credentials,AuthSecrets secrets,AuthRateLimiter rates,PasswordEncoder encoder,SecurityMailService mail,Clock clock,AuthSettings settings,SecurityAuditService audits){this.staff=staff;this.credentials=credentials;this.secrets=secrets;this.rates=rates;this.encoder=encoder;this.mail=mail;this.clock=clock;this.settings=settings;this.audits=audits;dummyHash=encoder.encode(secrets.token());}
 private Instant now(){return clock.instant();}
 private ApiException invalid(){return new ApiException(HttpStatus.UNAUTHORIZED,"Código ou pedido inválido ou expirado.");}
 private void audit(Long id,String event){audits.record(id,event);}
 private AuthCredential credential(String raw,String kind){
  if(raw==null||raw.length()!=43)throw invalid();
  var c=credentials.lock(secrets.hash(raw)).orElseThrow(this::invalid);
  if(!kind.equals(c.kind)||!now().isBefore(c.expiresAt))throw invalid();
  return c;
 }
 private Staff account(AuthCredential c){var s=staff.findByIdForUpdate(c.staffId).orElseThrow(this::invalid);if(s.getTokenVersion()!=c.accountVersion)throw invalid();return s;}
 private String issue(Staff s,String kind,Duration duration){String raw=secrets.token();var c=new AuthCredential();c.tokenHash=secrets.hash(raw);c.staffId=s.getId();c.accountVersion=s.getTokenVersion();c.kind=kind;c.createdAt=now();c.lastUsedAt=now();c.expiresAt=now().plus(duration);credentials.save(c);return raw;}
 private String challenge(Staff s,String kind){
  // Une seule famille de codes par compte; un nouveau login ne remet pas à zéro les limites cumulées.
  credentials.deleteKind(s.getId(),kind);
  String raw=issue(s,kind,Duration.ofMinutes(5));var c=credentials.findById(secrets.hash(raw)).orElseThrow();String code=secrets.code();c.codeHash=secrets.codeHash(raw,code);c.lastSentAt=now();mail.sendCode(s.getEmail(),code);return raw;
 }
 public Login login(String email,String password,String trusted,String ip){
  String address=email.trim().toLowerCase(Locale.ROOT);
  rates.hit("login-ip:"+ip,30,Duration.ofMinutes(15));rates.hit("login-account:"+address,10,Duration.ofMinutes(15));
  var s=staff.findByEmailIgnoreCase(address).orElse(null);
  boolean correct=encoder.matches(password,s==null?dummyHash:s.getPasswordHash());
  if(!correct||s==null||!s.isActive()||s.isInvitationPending()){audit(s==null?null:s.getId(),"LOGIN_REJECTED");throw new ApiException(HttpStatus.UNAUTHORIZED,"Email ou palavra-passe incorretos.");}
  if(trusted!=null&&trusted.length()==43){var c=credentials.lock(secrets.hash(trusted)).orElse(null);if(c!=null&&c.kind.equals("TRUST")&&c.staffId.equals(s.getId())&&c.accountVersion==s.getTokenVersion()&&now().isBefore(c.expiresAt)){String rotated=rotateTrust(s,c);return signedIn(s,false,rotated);}}
  rates.hit("send-account:"+s.getId(),5,Duration.ofHours(1));
  audit(s.getId(),"LOGIN_CODE_SENT");return new Login(challenge(s,"LOGIN"),null,null,null);
 }
 private String rotateTrust(Staff s,AuthCredential previous){Instant expiry=previous.expiresAt;credentials.delete(previous);String raw=issue(s,"TRUST",Duration.between(now(),expiry));return raw;}
 private Login signedIn(Staff s,boolean verified,String trusted){String raw=issue(s,"SESSION",Duration.ofHours(12));var c=credentials.findById(secrets.hash(raw)).orElseThrow();if(verified)c.verifiedAt=now();audit(s.getId(),"LOGIN_SUCCESS");return new Login(null,new Account(s.getId(),s.getName(),s.getRole().name()),raw,trusted);}
 @Transactional(noRollbackFor=ApiException.class)
 public Login verify(String challengeId,String code,boolean remember,String ip){
  rates.hit("verify-ip:"+ip,40,Duration.ofMinutes(15));var c=credential(challengeId,"LOGIN");Staff s=account(c);
  verifyCode(c,s,challengeId,code);credentials.delete(c);
  if(!s.isActive()||s.isInvitationPending())throw invalid();
  return signedIn(s,true,remember?issue(s,"TRUST",Duration.ofDays(60)):null);
 }
 private void verifyCode(AuthCredential c,Staff s,String raw,String code){
  rates.hit("verify-account:"+s.getId(),20,Duration.ofMinutes(15));
  if(c.attempts>=5)throw invalid();c.attempts++;
  if(!secrets.matches(c.codeHash,secrets.codeHash(raw,code))){audit(s.getId(),"CODE_REJECTED");throw invalid();}
 }
 public void resend(String raw,String ip){
  rates.hit("resend-ip:"+ip,20,Duration.ofHours(1));
  if(raw==null||raw.length()!=43)throw invalid();var c=credentials.lock(secrets.hash(raw)).orElseThrow(this::invalid);
  if(!Set.of("LOGIN","STEPUP").contains(c.kind)||!now().isBefore(c.createdAt.plus(Duration.ofMinutes(15)))||c.attempts>=5)throw invalid();
  Staff s=account(c);if(!s.isActive()||s.isInvitationPending())throw invalid();
  if(now().isBefore(c.lastSentAt.plusSeconds(60)))throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,"Aguarde 60 segundos antes de pedir outro código.");
  rates.hit("send-account:"+s.getId(),5,Duration.ofHours(1));String code=secrets.code();c.codeHash=secrets.codeHash(raw,code);c.expiresAt=now().plus(Duration.ofMinutes(5));c.lastSentAt=now();mail.sendCode(s.getEmail(),code);audit(s.getId(),"CODE_RESENT");
 }
 public Identity authenticate(String raw,boolean touch){
  if(raw==null||raw.length()!=43)return null;var c=credentials.lock(secrets.hash(raw)).orElse(null);
  if(c==null||!c.kind.equals("SESSION")||!now().isBefore(c.expiresAt)||!now().isBefore(c.lastUsedAt.plus(Duration.ofMinutes(30))))return null;
  var s=staff.findById(c.staffId).orElse(null);if(s==null||!s.isActive()||s.isInvitationPending()||s.getTokenVersion()!=c.accountVersion)return null;
  if(touch&&now().isAfter(c.lastUsedAt.plusSeconds(60)))c.lastUsedAt=now();return new Identity(s.getId(),c.tokenHash,c.verifiedAt);
 }
 @Transactional(readOnly=true) public Account me(Identity identity){var s=staff.findById(identity.id()).orElseThrow(this::invalid);return new Account(s.getId(),s.getName(),s.getRole().name());}
 public void logout(String session,String trusted){for(String token:Arrays.asList(session,trusted))if(token!=null&&token.length()==43)credentials.deleteById(secrets.hash(token));}
 public String stepUp(Identity identity,String ip){Staff s=staff.findByIdForUpdate(identity.id()).orElseThrow(this::invalid);rates.hit("step-ip:"+ip,10,Duration.ofHours(1));rates.hit("send-account:"+s.getId(),5,Duration.ofHours(1));String raw=challenge(s,"STEPUP");credentials.findById(secrets.hash(raw)).orElseThrow().bindingHash=identity.sessionHash();return raw;}
 @Transactional(noRollbackFor=ApiException.class)
 public void verifyStepUp(Identity identity,String raw,String code){var c=credential(raw,"STEPUP");if(!c.staffId.equals(identity.id())||!identity.sessionHash().equals(c.bindingHash))throw invalid();Staff s=account(c);verifyCode(c,s,raw,code);credentials.delete(c);var session=credentials.lock(identity.sessionHash()).orElseThrow(this::invalid);session.verifiedAt=now();audit(s.getId(),"STEP_UP_SUCCESS");}
 public void requireFresh(Identity identity){if(identity.verifiedAt()==null||now().isAfter(identity.verifiedAt().plus(Duration.ofMinutes(5))))throw new ApiException(HttpStatus.PRECONDITION_REQUIRED,"Confirme o código enviado por email antes de gerir os acessos.");}
 public void sendInvitation(Staff s){
  rates.hit("invite-minute:"+s.getId(),1,Duration.ofMinutes(1));rates.hit("invite-hour:"+s.getId(),5,Duration.ofHours(1));
  credentials.deleteKind(s.getId(),"INVITE");String raw=issue(s,"INVITE",Duration.ofHours(24));mail.sendLink(s.getEmail(),url(raw,"convite"),true);audit(s.getId(),"INVITATION_SENT");
 }
 private String url(String raw,String kind){String base=settings.publicUrl().replaceAll("/+$","");if(!base.startsWith("https://")&&!base.startsWith("http://localhost")&&!base.startsWith("http://127.0.0.1"))throw new IllegalStateException("AUTH_PUBLIC_URL deve ser HTTPS.");return base+"/ativar-acesso#tipo="+kind+"&token="+raw;}
 public void requestRecovery(String email,String ip){
  String address=email.trim().toLowerCase(Locale.ROOT);rates.hit("reset-ip:"+ip,10,Duration.ofHours(1));rates.hit("reset-email:"+address,3,Duration.ofHours(1));var s=staff.findByEmailIgnoreCase(address).orElse(null);
  if(s==null||!s.isActive()||s.isInvitationPending())return;
  credentials.deleteKind(s.getId(),"RESET");String raw=issue(s,"RESET",Duration.ofMinutes(30));mail.queueRecovery(s.getEmail(),url(raw,"recuperar"));audit(s.getId(),"RECOVERY_SENT");
 }
 public void setPassword(String raw,String password,boolean invitation,String ip){
  rates.hit("set-password-ip:"+ip,20,Duration.ofHours(1));
  if(password.length()<12||password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw new ApiException(HttpStatus.BAD_REQUEST,"Use uma palavra-passe com pelo menos 12 caracteres e até 72 bytes.");
  var c=credential(raw,invitation?"INVITE":"RESET");var s=account(c);
  if(invitation?!s.isInvitationPending():!s.isActive()||s.isInvitationPending())throw invalid();
  s.setPasswordHash(encoder.encode(password));s.setInvitationPending(false);s.setActive(true);s.revokeTokens();credentials.delete(c);audit(s.getId(),invitation?"INVITATION_ACCEPTED":"PASSWORD_RESET");
 }
 public void revoke(Long id){var s=staff.findByIdForUpdate(id).orElseThrow(this::invalid);s.revokeTokens();audit(id,"ALL_SESSIONS_REVOKED");}
 public void auditChange(Long id,String event){audit(id,event);}
}
