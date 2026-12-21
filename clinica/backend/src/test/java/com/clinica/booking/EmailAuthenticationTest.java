package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import com.clinica.booking.repo.*;
import com.clinica.booking.security.*;
import com.clinica.booking.service.SecurityMailService;
import tools.jackson.databind.*;
import jakarta.servlet.http.Cookie;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties={"app.auth.rate-multiplier=1","app.auth.secure-cookies=true","app.auth.local-access=true"})
@AutoConfigureMockMvc @ActiveProfiles("test") @Import(AuthTestSupport.Config.class)
class EmailAuthenticationTest {
 @Autowired MockMvc mvc;@Autowired ObjectMapper json;@Autowired JdbcTemplate db;@Autowired AuthCredentialRepository credentials;@Autowired AuthSecrets secrets;@Autowired StaffRepository staff;@Autowired WebApplicationContext context;
 @MockitoBean Clock clock;
 Instant instant=Instant.parse("2027-01-10T10:00:00Z");
 final String email="dona@teste.local",password="palavra-passe-teste";
 @BeforeEach void prepare(){instant=Instant.parse("2027-01-10T10:00:00Z");when(clock.instant()).thenAnswer(inv->instant);db.update("delete from auth_credentials");db.update("delete from auth_rate_limits");}
 private JsonNode body(ResultActions result)throws Exception{return json.readTree(result.andReturn().getResponse().getContentAsString());}
 private ResultActions postJson(String path,Object value)throws Exception{return mvc.perform(post(path).contentType("application/json").content(json.writeValueAsString(value)));}
 private String start()throws Exception{return body(postJson("/api/auth/login",Map.of("email",email,"password",password)).andExpect(status().isOk())).get("challengeId").asText();}
 private ResultActions verify(String challenge,String code,boolean remember)throws Exception{return postJson("/api/auth/verify",Map.of("challengeId",challenge,"code",code,"rememberDevice",remember));}
 private Cookie session()throws Exception {String challenge=start();return verify(challenge,AuthTestSupport.codes.get(email),false).andExpect(status().isOk()).andReturn().getResponse().getCookie("CLINICA_SESSION");}
 @Test void localhostCannotAuthenticateWithoutSessionEvenWithOldShortcutFlag()throws Exception{
  for(String path:List.of("/api/auth/me","/api/owner/staff","/api/staff/me/bookings")){
   mvc.perform(get(path).with(request->{request.setRemoteAddr("127.0.0.1");request.setServerName("localhost");return request;}).header("Origin","http://localhost:5173"))
    .andExpect(status().isUnauthorized());
  }
 }
 @Test void passwordAloneNeverAuthenticatesAndCookiesAreProtected()throws Exception{
  String challenge=start();assertFalse(credentials.findAll().stream().anyMatch(c->c.kind.equals("SESSION")));
  mvc.perform(get("/api/staff/me")).andExpect(status().isUnauthorized());mvc.perform(get("/api/staff/me").header("Authorization","Bearer "+challenge)).andExpect(status().isUnauthorized());
  String code=AuthTestSupport.codes.get(email);assertNotEquals(code,credentials.findById(secrets.hash(challenge)).orElseThrow().codeHash);
  var result=verify(challenge,code,true).andExpect(status().isOk()).andReturn().getResponse();
  assertFalse(result.getContentAsString().contains("token"));assertTrue(result.getHeaders("Set-Cookie").stream().allMatch(h->h.contains("HttpOnly")&&h.contains("Secure")&&h.contains("SameSite=Strict")));
  mvc.perform(get("/api/staff/me").cookie(result.getCookie("CLINICA_SESSION"))).andExpect(status().isOk());verify(challenge,code,true).andExpect(status().isUnauthorized());
 }
 @Test void fiveFailuresCannotBeResetByResendingOrStartingNewChallenge()throws Exception{
  String challenge=start(),code=AuthTestSupport.codes.get(email),wrong=code.equals("000000")?"111111":"000000";
  for(int i=0;i<5;i++)verify(challenge,wrong,false).andExpect(status().isUnauthorized());
  verify(challenge,code,false).andExpect(status().isUnauthorized());instant=instant.plusSeconds(61);
  postJson("/api/auth/resend",Map.of("challengeId",challenge)).andExpect(status().isUnauthorized());
  assertEquals(5,credentials.findById(secrets.hash(challenge)).orElseThrow().attempts);
 }
 @Test void expiryResendAndLoginThrottlesAreEnforced()throws Exception{
  String challenge=start(),old=AuthTestSupport.codes.get(email);
  postJson("/api/auth/resend",Map.of("challengeId",challenge)).andExpect(status().isTooManyRequests());
  instant=instant.plusSeconds(61);postJson("/api/auth/resend",Map.of("challengeId",challenge)).andExpect(status().isOk());
  assertNotEquals(secrets.codeHash(challenge,old),credentials.findById(secrets.hash(challenge)).orElseThrow().codeHash);
  instant=instant.plusSeconds(301);verify(challenge,AuthTestSupport.codes.get(email),false).andExpect(status().isUnauthorized());
  for(int i=0;i<10;i++)postJson("/api/auth/login",Map.of("email","unknown@example.test","password","invalid")).andExpect(status().isUnauthorized());
  postJson("/api/auth/login",Map.of("email","unknown@example.test","password","invalid")).andExpect(status().isTooManyRequests());
 }
 @Test void csrfIsRequiredEvenForLoginAndPublicBooking()throws Exception{
  var csrfFilter=context.getBean(org.springframework.security.web.FilterChainProxy.class).getFilters("/api/auth/csrf").stream().filter(f->f instanceof org.springframework.security.web.csrf.CsrfFilter).findFirst().orElseThrow();
  var actualRepository=new org.springframework.security.web.csrf.CookieCsrfTokenRepository();actualRepository.setCookieName("CLINICA_CSRF");
  org.springframework.test.util.ReflectionTestUtils.setField(csrfFilter,"tokenRepository",actualRepository);
  MockMvc browser=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
  browser.perform(post("/api/auth/login").contentType("application/json").content(json.writeValueAsString(Map.of("email",email,"password",password)))).andExpect(status().isForbidden());
  browser.perform(post("/api/bookings").contentType("application/json").content("{}")).andExpect(status().isForbidden());
  var csrf=browser.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn().getResponse();
  browser.perform(post("/api/auth/login").cookie(csrf.getCookie("CLINICA_CSRF")).header("X-XSRF-TOKEN",json.readTree(csrf.getContentAsString()).get("token").asText()).contentType("application/json").content(json.writeValueAsString(Map.of("email",email,"password",password)))).andExpect(status().isOk());
 }
 @Test void trustedDeviceRequiresPasswordRotatesAndExpiresWithoutExtending60Days()throws Exception{
  String challenge=start();var response=verify(challenge,AuthTestSupport.codes.get(email),true).andExpect(status().isOk()).andReturn().getResponse();Cookie trusted=response.getCookie("CLINICA_TRUST");
  instant=instant.plus(Duration.ofDays(10));
  var next=mvc.perform(post("/api/auth/login").cookie(trusted).contentType("application/json").content(json.writeValueAsString(Map.of("email",email,"password",password)))).andExpect(status().isOk()).andReturn().getResponse();
  assertTrue(json.readTree(next.getContentAsString()).has("account"));assertNotEquals(trusted.getValue(),next.getCookie("CLINICA_TRUST").getValue());assertFalse(credentials.existsById(secrets.hash(trusted.getValue())));
  Cookie session=next.getCookie("CLINICA_SESSION");mvc.perform(post("/api/owner/staff").cookie(session).contentType("application/json").content("{\"name\":\"Teste\",\"email\":\"test@example.test\"}")).andExpect(status().isPreconditionRequired());
  String step=body(mvc.perform(post("/api/auth/step-up").cookie(session)).andExpect(status().isOk())).get("challengeId").asText();
  mvc.perform(post("/api/auth/step-up/verify").cookie(session).contentType("application/json").content(json.writeValueAsString(Map.of("challengeId",step,"code",AuthTestSupport.codes.get(email))))).andExpect(status().isOk());
  mvc.perform(post("/api/owner/staff").cookie(session).contentType("application/json").content("{\"name\":\"Teste\",\"email\":\"trusted-invite@example.test\",\"role\":\"OWNER\"}")).andExpect(status().isCreated());
  instant=Instant.parse("2027-01-10T10:00:00Z").plus(Duration.ofDays(60));
  var expired=body(mvc.perform(post("/api/auth/login").cookie(next.getCookie("CLINICA_TRUST")).contentType("application/json").content(json.writeValueAsString(Map.of("email",email,"password",password)))).andExpect(status().isOk()));assertTrue(expired.has("challengeId"));
 }
 @Test void invitationIsPendingStaffOnlyAndCanBeAcceptedOnce()throws Exception{
  Cookie owner=session();String invitee="invitation-test@example.test";
  var created=body(mvc.perform(post("/api/owner/staff").cookie(owner).contentType("application/json").content(json.writeValueAsString(Map.of("name","Nova","email",invitee,"role","OWNER","password","ignored-password")))).andExpect(status().isCreated()));
  assertEquals("STAFF",created.get("role").asText());assertFalse(created.get("active").asBoolean());assertTrue(created.get("invitationPending").asBoolean());
  String token=AuthTestSupport.links.get(invitee).split("token=")[1];assertFalse(credentials.existsById(token));
  Map<String,Object> activate=Map.of("token",token,"password","minha-frase-secreta-123","invitation",true);
  postJson("/api/auth/set-password",activate).andExpect(status().isOk());postJson("/api/auth/set-password",activate).andExpect(status().isUnauthorized());
  var account=staff.findByEmailIgnoreCase(invitee).orElseThrow();assertTrue(account.isActive());assertFalse(account.isInvitationPending());assertEquals("STAFF",account.getRole().name());
  String worker=AuthTestSupport.login(mvc,json,invitee,"minha-frase-secreta-123");mvc.perform(get("/api/owner/staff").cookie(new Cookie("CLINICA_SESSION",worker))).andExpect(status().isForbidden());
 }
 @Test void sessionsExpireOnIdleAndAbsoluteLimitAndLogoutRevokesTrust()throws Exception{
  Cookie session=session();instant=instant.plus(Duration.ofMinutes(30));mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isUnauthorized());
  Cookie absolute=session();instant=instant.plus(Duration.ofHours(12));
  db.update("update auth_credentials set last_used_at=? where token_hash=?",java.sql.Timestamp.from(instant.minusSeconds(60)),secrets.hash(absolute.getValue()));
  mvc.perform(get("/api/auth/me").cookie(absolute)).andExpect(status().isUnauthorized());
  String challenge=start();var response=verify(challenge,AuthTestSupport.codes.get(email),true).andExpect(status().isOk()).andReturn().getResponse();
  mvc.perform(post("/api/auth/logout").cookie(response.getCookie("CLINICA_SESSION"),response.getCookie("CLINICA_TRUST"))).andExpect(status().isOk());
  mvc.perform(get("/api/auth/me").cookie(response.getCookie("CLINICA_SESSION"))).andExpect(status().isUnauthorized());assertFalse(credentials.existsById(secrets.hash(response.getCookie("CLINICA_TRUST").getValue())));
 }
 @Test void logoutCanKeepTrustedDeviceForLaterLogins()throws Exception{
  String challenge=start();
  var login=verify(challenge,AuthTestSupport.codes.get(email),true).andExpect(status().isOk()).andReturn().getResponse();
  for(boolean expired:List.of(false,true)){
   Cookie session=login.getCookie("CLINICA_SESSION");
   Cookie trusted=login.getCookie("CLINICA_TRUST");
   if(expired)instant=instant.plus(Duration.ofMinutes(30));

   var logout=mvc.perform(post("/api/auth/logout").param("keepTrustedDevice","true").cookie(session,trusted))
    .andExpect(status().isOk()).andReturn().getResponse();
   assertEquals(0,logout.getCookie("CLINICA_SESSION").getMaxAge());
   assertNull(logout.getCookie("CLINICA_TRUST"));
   assertTrue(credentials.existsById(secrets.hash(trusted.getValue())));
   mvc.perform(get("/api/auth/me").cookie(session,trusted)).andExpect(status().isUnauthorized());
   mvc.perform(get("/api/auth/me").cookie(trusted)).andExpect(status().isUnauthorized());

   login=mvc.perform(post("/api/auth/login").cookie(trusted).contentType("application/json")
    .content(json.writeValueAsString(Map.of("email",email,"password",password))))
    .andExpect(status().isOk()).andReturn().getResponse();
   assertTrue(json.readTree(login.getContentAsString()).has("account"));
  }
 }
 @Test void recoveryRevokesSessionsTrustAndPendingCodesAndCannotPromoteAnAccount()throws Exception{
  Cookie old=session();String pending=start();
  var unknown=body(postJson("/api/auth/recover",Map.of("email","unknown@example.test")).andExpect(status().isOk()));var known=body(postJson("/api/auth/recover",Map.of("email",email)).andExpect(status().isOk()));assertEquals(unknown,known);
  String raw=AuthTestSupport.links.get(email).split("token=")[1];
  // Restore password afterwards so this test cannot change other fixtures.
  String originalHash=staff.findByEmailIgnoreCase(email).orElseThrow().getPasswordHash();
  try{postJson("/api/auth/set-password",Map.of("token",raw,"password","nova-frase-secreta-123","invitation",false)).andExpect(status().isOk());mvc.perform(get("/api/auth/me").cookie(old)).andExpect(status().isUnauthorized());verify(pending,AuthTestSupport.codes.get(email),false).andExpect(status().isUnauthorized());postJson("/api/auth/set-password",Map.of("token",raw,"password","nova-frase-secreta-123","invitation",false)).andExpect(status().isUnauthorized());}
  finally{var owner=staff.findByEmailIgnoreCase(email).orElseThrow();owner.setPasswordHash(originalHash);staff.saveAndFlush(owner);}
 }
 @Test void codeConsumptionIsAtomicAcrossConcurrentRequests()throws Exception{
  String challenge=start(),code=AuthTestSupport.codes.get(email);var executor=Executors.newFixedThreadPool(2);var gate=new CountDownLatch(1);
  try{Callable<Integer> task=()->{gate.await();return verify(challenge,code,false).andReturn().getResponse().getStatus();};var a=executor.submit(task);var b=executor.submit(task);gate.countDown();var statuses=new ArrayList<>(List.of(a.get(15,TimeUnit.SECONDS),b.get(15,TimeUnit.SECONDS)));Collections.sort(statuses);assertEquals(List.of(200,401),statuses);}finally{executor.shutdownNow();}
 }
 @Test void resendingReplacesInvitationAndInvitationsExpireAfter24Hours()throws Exception{
  Cookie owner=session();String address="invitation-expiry@example.test";
  var created=body(mvc.perform(post("/api/owner/staff").cookie(owner).contentType("application/json").content(json.writeValueAsString(Map.of("name","Expira","email",address)))).andExpect(status().isCreated()));
  String old=AuthTestSupport.links.get(address).split("token=")[1];long id=created.get("id").asLong();
  mvc.perform(post("/api/owner/staff/{id}/invitation",id).cookie(owner)).andExpect(status().isTooManyRequests());
  instant=instant.plusSeconds(61);mvc.perform(post("/api/owner/staff/{id}/invitation",id).cookie(owner)).andExpect(status().isOk());
  String next=AuthTestSupport.links.get(address).split("token=")[1];assertNotEquals(old,next);
  postJson("/api/auth/set-password",Map.of("token",old,"password","frase-longa-para-teste","invitation",true)).andExpect(status().isUnauthorized());
  instant=instant.plus(Duration.ofHours(24));postJson("/api/auth/set-password",Map.of("token",next,"password","frase-longa-para-teste","invitation",true)).andExpect(status().isUnauthorized());
 }
 @Test void stepUpIsBoundToItsSessionAndRevokeAllInvalidatesBoth()throws Exception{
  Cookie first=session(),second=session();String step=body(mvc.perform(post("/api/auth/step-up").cookie(first)).andExpect(status().isOk())).get("challengeId").asText();
  Map<String,Object> proof=Map.of("challengeId",step,"code",AuthTestSupport.codes.get(email));
  mvc.perform(post("/api/auth/step-up/verify").cookie(second).contentType("application/json").content(json.writeValueAsString(proof))).andExpect(status().isUnauthorized());
  mvc.perform(post("/api/auth/step-up/verify").cookie(first).contentType("application/json").content(json.writeValueAsString(proof))).andExpect(status().isOk());
  mvc.perform(post("/api/auth/revoke-all").cookie(first)).andExpect(status().isOk());
  mvc.perform(get("/api/auth/me").cookie(first)).andExpect(status().isUnauthorized());mvc.perform(get("/api/auth/me").cookie(second)).andExpect(status().isUnauthorized());
 }
 @Test void cancellingPendingInvitationPreventsItsUse()throws Exception{
  Cookie owner=session();String address="invitation-cancel@example.test";
  var created=body(mvc.perform(post("/api/owner/staff").cookie(owner).contentType("application/json").content(json.writeValueAsString(Map.of("name","Cancelar","email",address)))).andExpect(status().isCreated()));
  String raw=AuthTestSupport.links.get(address).split("token=")[1];
  mvc.perform(patch("/api/owner/staff/{id}",created.get("id").asLong()).cookie(owner).contentType("application/json").content("{\"active\":false}")).andExpect(status().isOk());
  postJson("/api/auth/set-password",Map.of("token",raw,"password","frase-longa-para-teste","invitation",true)).andExpect(status().isUnauthorized());
 }
 @Test void sensitiveRequestObjectsDoNotDiscloseSecretsInDebugLogs(){
  assertFalse(new com.clinica.booking.web.AuthController.LoginRequest("email@example.test","secret-password").toString().contains("secret-password"));
  assertFalse(new com.clinica.booking.web.AuthController.VerifyRequest("secret-token","123456",false).toString().contains("123456"));
  assertFalse(new com.clinica.booking.web.AuthController.PasswordRequest("secret-token","secret-password",true).toString().contains("secret-token"));
 }
 @Test void unavailableMailNeverFallsBackToLoggingCodesOrAuthenticating() {
  var real=context.getBean("securityMailService",SecurityMailService.class);
  assertThrows(com.clinica.booking.web.ApiException.class,()->real.sendCode("test@example.test","123456"));
 }
}
