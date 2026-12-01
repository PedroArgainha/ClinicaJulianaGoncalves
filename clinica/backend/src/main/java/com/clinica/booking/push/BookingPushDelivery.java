package com.clinica.booking.push;

import com.clinica.booking.service.BookingEvents;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.event.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Durable per-device outbox, committed atomically with the new booking. No customer data in pushes. */
@Service
public class BookingPushDelivery {
 private static final Logger log=LoggerFactory.getLogger(BookingPushDelivery.class);
 public record Delivery(long id,String subscriptionId,String generation,int attempt,String endpoint,String key,String auth){@Override public String toString(){return "Delivery[redacted]";}}
 private final JdbcTemplate db;private final WebPushSender sender;private final TransactionTemplate tx;private final Clock clock;private final boolean dispatchEnabled;
 public BookingPushDelivery(JdbcTemplate db,WebPushSender sender,PlatformTransactionManager manager,Clock clock,@Value("${app.push.dispatch-enabled:true}") boolean dispatchEnabled){this.db=db;this.sender=sender;this.tx=new TransactionTemplate(manager);this.clock=clock;this.dispatchEnabled=dispatchEnabled;}
 @TransactionalEventListener(phase=TransactionPhase.BEFORE_COMMIT)
 public void queue(BookingEvents.Confirmed event){
  if(!sender.enabled())return;
  Instant now=clock.instant();
  db.update("""
   insert into push_deliveries(subscription_id,generation,booking_id,attempts,next_attempt_at,expires_at)
   select p.id,p.generation,?,0,?,? from push_subscriptions p join staff s on s.id=p.staff_id
   where s.active=true and s.invitation_pending=false and s.token_version=p.account_version and p.expires_at>?
   """,event.bookingId(),Timestamp.from(now),Timestamp.from(now.plus(Duration.ofDays(1))),Timestamp.from(now));
 }
 public Delivery claim(){return tx.execute(status->{
  Instant now=clock.instant();
  var jobs=db.query("select id,subscription_id,generation,attempts from push_deliveries where next_attempt_at<=? order by id fetch first 1 rows only for update",(rs,n)->new Object[]{rs.getLong(1),rs.getString(2),rs.getString(3),rs.getInt(4)},Timestamp.from(now));
  if(jobs.isEmpty())return null;
  Object[] job=jobs.get(0);long id=(long)job[0];String subscription=(String)job[1],generation=(String)job[2];int attempt=(int)job[3]+1;
  var targets=db.query("""
   select p.endpoint,p.p256dh,p.auth from push_subscriptions p join staff s on s.id=p.staff_id
   join push_deliveries d on d.subscription_id=p.id
   where d.id=? and p.generation=? and s.active=true and s.invitation_pending=false
   and s.token_version=p.account_version and p.expires_at>? and d.expires_at>?
   """,(rs,n)->new String[]{rs.getString(1),rs.getString(2),rs.getString(3)},id,generation,Timestamp.from(now),Timestamp.from(now));
  if(targets.isEmpty()||attempt>5){db.update("delete from push_deliveries where id=?",id);return null;}
  db.update("update push_deliveries set attempts=?,next_attempt_at=? where id=?",attempt,Timestamp.from(now.plusSeconds(60)),id);
  String[] target=targets.get(0);return new Delivery(id,subscription,generation,attempt,target[0],target[1],target[2]);
 });}
 public void finish(Delivery delivery,int code){tx.executeWithoutResult(status->{
  if(code==404||code==410)db.update("delete from push_subscriptions where id=? and generation=?",delivery.subscriptionId(),delivery.generation());
  else if(code>=200&&code<300||delivery.attempt()>=5||code>=400&&code<500&&code!=429)db.update("delete from push_deliveries where id=? and attempts=?",delivery.id(),delivery.attempt());
  else db.update("update push_deliveries set next_attempt_at=? where id=? and attempts=?",Timestamp.from(clock.instant().plusSeconds(Math.min(900,30L<<delivery.attempt()))),delivery.id(),delivery.attempt());
 });}
 @Scheduled(scheduler="pushScheduler",initialDelay=10000,fixedDelayString="${app.push.poll-ms:2000}")
 public void dispatch(){
  if(!dispatchEnabled||!sender.enabled())return;
  for(int i=0;i<20;i++)if(!deliverNext())return;
 }
 public boolean deliverNext(){
  Delivery delivery;
  try{delivery=claim();}catch(Exception ignored){log.warn("Não foi possível consultar a fila de notificações.");return false;}
  if(delivery==null)return false;
  int code=0;
  try{code=sender.send(delivery.endpoint(),delivery.key(),delivery.auth(),"{\"title\":\"Nova marcação\",\"body\":\"Foi confirmada uma nova reserva. Abra o backoffice para consultar.\",\"url\":\"/painel/reservas\",\"tag\":\"booking-push-"+delivery.id()+"\"}");}
  catch(InterruptedException ignored){Thread.currentThread().interrupt();return false;}
  catch(Exception ignored){log.warn("Não foi possível entregar uma notificação; será tentada novamente.");}
  finish(delivery,code);return true;
 }
 @Scheduled(scheduler="pushScheduler",initialDelay=60000,fixedDelay=3600000)
 public void cleanup(){Instant now=clock.instant();db.update("delete from push_deliveries where expires_at<?",Timestamp.from(now));db.update("delete from push_subscriptions where expires_at<? or exists(select 1 from staff s where s.id=push_subscriptions.staff_id and (s.active=false or s.invitation_pending=true or s.token_version<>push_subscriptions.account_version))",Timestamp.from(now));}
}
