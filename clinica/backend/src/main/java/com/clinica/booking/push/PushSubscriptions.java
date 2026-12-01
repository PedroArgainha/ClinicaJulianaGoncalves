package com.clinica.booking.push;

import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.security.AuthSecrets;
import com.clinica.booking.security.AuthRateLimiter;
import com.clinica.booking.web.ApiException;
import java.net.URI;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PushSubscriptions {
 public static final String COOKIE="CLINICA_PUSH_DEVICE";
 public record Keys(String p256dh,String auth){@Override public String toString(){return "Keys[redacted]";}}
 public record Subscription(String endpoint,Keys keys){@Override public String toString(){return "Subscription[redacted]";}}
 private final JdbcTemplate db;private final StaffRepository staff;private final WebPushSender sender;
 private final PushSettings settings;private final AuthSecrets secrets;private final AuthRateLimiter rates;private final Clock clock;
 public PushSubscriptions(JdbcTemplate db,StaffRepository staff,WebPushSender sender,PushSettings settings,AuthSecrets secrets,AuthRateLimiter rates,Clock clock){this.db=db;this.staff=staff;this.sender=sender;this.settings=settings;this.secrets=secrets;this.rates=rates;this.clock=clock;}
 public Map<String,Object> status(Long staffId,String device){
  boolean subscribed=device!=null&&device.matches("[a-f0-9]{64}")&&db.queryForObject("select count(*) from push_subscriptions p join staff s on s.id=p.staff_id where p.id=? and p.staff_id=? and s.active=true and s.invitation_pending=false and p.account_version=s.token_version and p.expires_at>?",Integer.class,device,staffId,Timestamp.from(clock.instant()))>0;
  return Map.of("enabled",sender.enabled(),"publicKey",sender.enabled()?settings.publicKey():"","subscribed",subscribed);
 }
 public static void validateEndpoint(String value){
  try {
   if(value==null||value.length()>2048)throw new IllegalArgumentException();
   URI uri=URI.create(value);String host=uri.getHost();
   if(!"https".equals(uri.getScheme())||host==null||uri.getRawUserInfo()!=null||uri.getRawFragment()!=null||(uri.getPort()!=-1&&uri.getPort()!=443))throw new IllegalArgumentException();
   host=host.toLowerCase(Locale.ROOT);
   if(!(host.equals("fcm.googleapis.com")||host.equals("updates.push.services.mozilla.com")||host.endsWith(".push.services.mozilla.com")||host.equals("web.push.apple.com")||host.endsWith(".notify.windows.com")))throw new IllegalArgumentException();
  }catch(Exception ignored){throw new ApiException(HttpStatus.BAD_REQUEST,"Este serviço de notificações não é suportado.");}
 }
 @Transactional public String subscribe(Long staffId,Subscription subscription){
  if(!sender.enabled())throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"As notificações ainda não estão disponíveis neste site.");
  if(subscription==null||subscription.keys()==null)throw new ApiException(HttpStatus.BAD_REQUEST,"Subscrição inválida.");
  validateEndpoint(subscription.endpoint());
  try {
   if(subscription.keys().p256dh()==null||subscription.keys().p256dh().length()>100||subscription.keys().auth()==null||subscription.keys().auth().length()>50)throw new IllegalArgumentException();
   var publicBytes=Base64.getUrlDecoder().decode(subscription.keys().p256dh());
   if(publicBytes.length!=65||publicBytes[0]!=4||Base64.getUrlDecoder().decode(subscription.keys().auth()).length!=16)throw new IllegalArgumentException();
   nl.martijndwars.webpush.Utils.loadPublicKey(subscription.keys().p256dh());
  }catch(Exception ignored){throw new ApiException(HttpStatus.BAD_REQUEST,"Subscrição inválida.");}
  rates.hit("push-subscribe:"+staffId,30,Duration.ofHours(1));
  staff.lockAllForBooking();
  var account=staff.findById(staffId).filter(s->s.isActive()&&!s.isInvitationPending()).orElseThrow(()->new ApiException(HttpStatus.UNAUTHORIZED,"Inicie sessão para continuar."));
  String id=secrets.hash(subscription.endpoint());
  int count=db.queryForObject("select count(*) from push_subscriptions where staff_id=? and id<>? and expires_at>?",Integer.class,staffId,id,Timestamp.from(clock.instant()));
  if(count>=10)throw new ApiException(HttpStatus.CONFLICT,"Já existem dez dispositivos ativos nesta conta. Desative um antes de adicionar outro.");
  // Rebinding a browser to another account also deletes all pending messages for its previous account.
  db.update("delete from push_subscriptions where id=?",id);
  db.update("insert into push_subscriptions(id,staff_id,account_version,generation,endpoint,p256dh,auth,expires_at) values(?,?,?,?,?,?,?,?)",id,staffId,account.getTokenVersion(),UUID.randomUUID().toString(),subscription.endpoint(),subscription.keys().p256dh(),subscription.keys().auth(),Timestamp.from(clock.instant().plus(Duration.ofDays(60))));
  return id;
 }
 @Transactional public void unsubscribe(Long staffId,String device){if(device!=null&&device.matches("[a-f0-9]{64}"))db.update("delete from push_subscriptions where id=? and staff_id=?",device,staffId);}
 /** The opaque, HttpOnly device cookie is also cleared on logout, even after a session has expired. */
 @Transactional public void logoutDevice(String device){if(device!=null&&device.matches("[a-f0-9]{64}"))db.update("delete from push_subscriptions where id=?",device);}
}
