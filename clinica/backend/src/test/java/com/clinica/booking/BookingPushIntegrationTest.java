package com.clinica.booking;
import com.clinica.booking.push.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.clinica.booking.AuthTestSupport;
import com.clinica.booking.repo.*;
import com.clinica.booking.service.*;
import com.clinica.booking.security.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import org.springframework.transaction.*;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest(properties={"app.push.enabled=true","app.push.public-key=test-public-key","app.push.dispatch-enabled=false","spring.datasource.url=jdbc:h2:mem:push_tests;MODE=PostgreSQL;DB_CLOSE_DELAY=-1"})
@ActiveProfiles("test") @AutoConfigureMockMvc @org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
class BookingPushIntegrationTest {
 @Autowired MockMvc mvc;@Autowired ObjectMapper json;@Autowired JdbcTemplate db;@Autowired StaffRepository staff;@Autowired TreatmentRepository treatments;
 @Autowired BookingService booking;@Autowired SlotService slots;@Autowired PushSubscriptions subscriptions;@Autowired BookingPushDelivery delivery;@Autowired PlatformTransactionManager manager;
 @MockitoBean WebPushSender sender;
 private String[] browser;private Long owner;
 @BeforeEach void setup()throws Exception{browser=WebPushSenderTest.keys();db.update("delete from push_deliveries");db.update("delete from push_subscriptions");when(sender.enabled()).thenReturn(true);when(sender.send(anyString(),anyString(),anyString(),anyString())).thenReturn(201);owner=staff.findByEmailIgnoreCase("dona@teste.local").orElseThrow().getId();}
 String token(String email,String password)throws Exception{return AuthTestSupport.login(mvc,json,email,password);}
 PushSubscriptions.Subscription subscription(String name){return new PushSubscriptions.Subscription("https://fcm.googleapis.com/fcm/send/"+name,new PushSubscriptions.Keys(browser[0],Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16])));}
 long count(String table){return db.queryForObject("select count(*) from "+table,Long.class);}
 void queueBooking(boolean rollback){
  new TransactionTemplate(manager).executeWithoutResult(tx->{
   var treatment=treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().get(0);LocalDate date=LocalDate.now().plusMonths(3);List<SlotService.Slot> free=List.of();for(int i=0;i<14&&free.isEmpty();i++){date=date.plusDays(1);free=slots.freeSlots(treatment,date);}assertFalse(free.isEmpty());booking.book(treatment.getId(),free.get(0).startsAt(),"PRIVATE CUSTOMER",null,"912345678",false);if(rollback)tx.setRollbackOnly();
  });
 }
 @Test void authPermissionsCsrfAndInputValidation()throws Exception{
  mvc.perform(get("/api/staff/me/push")).andExpect(status().isUnauthorized());
  var cookie=new Cookie("CLINICA_SESSION",token("ines@clinica.local","demo12345"));
  mvc.perform(get("/api/staff/me/push").cookie(cookie)).andExpect(status().isOk());
  mvc.perform(put("/api/staff/me/push").cookie(cookie).with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf().useInvalidToken()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(subscription("valid")))).andExpect(status().isForbidden());
  for(String endpoint:List.of("https://127.0.0.1/secret","http://fcm.googleapis.com/test","https://fcm.googleapis.com.evil.test/test","https://evil@fcm.googleapis.com/test","https://fcm.googleapis.com:8443/test")){
   var body=new PushSubscriptions.Subscription(endpoint,subscription("x").keys());mvc.perform(put("/api/staff/me/push").cookie(cookie).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andExpect(status().isBadRequest());
  }
  mvc.perform(put("/api/staff/me/push").cookie(cookie).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(new PushSubscriptions.Subscription(subscription("x").endpoint(),new PushSubscriptions.Keys("bad","bad"))))).andExpect(status().isBadRequest());
  assertEquals(0,count("push_subscriptions"));
 }
 @Test void subscriptionIsPerAccountAndLogoutRemovesDeviceAndQueue()throws Exception{
  var session=new Cookie("CLINICA_SESSION",token("dona@teste.local","palavra-passe-teste"));
  var response=mvc.perform(put("/api/staff/me/push").cookie(session).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(subscription("owner")))).andExpect(status().isOk()).andReturn().getResponse();
  var device=response.getCookie(PushSubscriptions.COOKIE);assertNotNull(device);assertTrue(device.isHttpOnly());
  Long colleague=staff.findByEmailIgnoreCase("ines@clinica.local").orElseThrow().getId();assertEquals(false,subscriptions.status(colleague,device.getValue()).get("subscribed"));subscriptions.unsubscribe(colleague,device.getValue());assertEquals(1,count("push_subscriptions"));
  queueBooking(false);assertEquals(1,count("push_deliveries"));mvc.perform(post("/api/auth/logout").cookie(session,device)).andExpect(status().isOk());assertEquals(0,count("push_subscriptions"));assertEquals(0,count("push_deliveries"));
 }
 @Test void actualBookingQueuesAtomicallyAndSendsOnlyGenericText()throws Exception{
  subscriptions.subscribe(owner,subscription("delivery"));queueBooking(true);assertEquals(0,count("push_deliveries"));queueBooking(false);assertEquals(1,count("push_deliveries"));assertTrue(delivery.deliverNext());assertEquals(0,count("push_deliveries"));
  var payload=org.mockito.ArgumentCaptor.forClass(String.class);verify(sender).send(anyString(),anyString(),anyString(),payload.capture());assertFalse(payload.getValue().contains("PRIVATE CUSTOMER"));assertFalse(payload.getValue().contains("912345678"));assertTrue(payload.getValue().contains("/painel/reservas"));
 }
 @Test void retriesTransientErrorsAndRemovesExpiredEndpoints()throws Exception{
  subscriptions.subscribe(owner,subscription("retry"));queueBooking(false);when(sender.send(anyString(),anyString(),anyString(),anyString())).thenReturn(503);assertTrue(delivery.deliverNext());assertEquals(1,count("push_deliveries"));assertNull(delivery.claim());
  db.update("update push_deliveries set next_attempt_at=?",java.sql.Timestamp.from(Instant.now().minusSeconds(1)));when(sender.send(anyString(),anyString(),anyString(),anyString())).thenReturn(410);assertTrue(delivery.deliverNext());assertEquals(0,count("push_subscriptions"));assertEquals(0,count("push_deliveries"));
 }
 @Test void revokedAccountOrInactiveAccountCannotReceivePendingMessages()throws Exception{
  subscriptions.subscribe(owner,subscription("revoked"));queueBooking(false);new TransactionTemplate(manager).executeWithoutResult(tx->{staff.findById(owner).orElseThrow().revokeTokens();});assertNull(delivery.claim());verify(sender,never()).send(anyString(),anyString(),anyString(),anyString());assertEquals(0,count("push_deliveries"));
  var colleague=staff.findByEmailIgnoreCase("ines@clinica.local").orElseThrow();subscriptions.subscribe(colleague.getId(),subscription("inactive"));queueBooking(false);db.update("update staff set active=false where id=?",colleague.getId());try{assertNull(delivery.claim());assertEquals(0,count("push_deliveries"));}finally{db.update("update staff set active=true where id=?",colleague.getId());}
 }
 @Test void rebindingDeviceDropsPreviousAccountsQueuedMessages(){
  String id=subscriptions.subscribe(owner,subscription("shared-browser"));queueBooking(false);assertEquals(1,count("push_deliveries"));var colleague=staff.findByEmailIgnoreCase("ines@clinica.local").orElseThrow();assertEquals(id,subscriptions.subscribe(colleague.getId(),subscription("shared-browser")));assertEquals(0,count("push_deliveries"));assertEquals(false,subscriptions.status(owner,id).get("subscribed"));assertEquals(true,subscriptions.status(colleague.getId(),id).get("subscribed"));
 }
}
