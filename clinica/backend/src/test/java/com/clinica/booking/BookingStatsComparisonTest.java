package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.config.AppProperties;
import com.fasterxml.jackson.databind.*;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties="spring.datasource.url=jdbc:h2:mem:overview_tests;MODE=PostgreSQL;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc @ActiveProfiles("test") @org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@Transactional
class BookingStatsComparisonTest {
 @Autowired MockMvc mvc;@Autowired ObjectMapper json;@Autowired BookingRepository bookings;@Autowired TreatmentRepository treatments;@Autowired AppProperties props;
 @MockitoBean Clock clock;
 @BeforeEach void setup(){when(clock.instant()).thenReturn(Instant.parse("2026-12-01T10:00:00Z"));bookings.deleteAll();}
 Booking add(Instant start,Instant created,BookingStatus status){var b=new Booking();b.setTreatment(treatments.findAll().get(0));b.setCustomerName("Indicador teste");b.setStartsAt(start);b.setEndsAt(start.plusSeconds(1800));b.setStatus(status);ReflectionTestUtils.setField(b,"createdAt",created);return bookings.saveAndFlush(b);}
 JsonNode stats(String email,String password)throws Exception{String token=AuthTestSupport.login(mvc,json,email,password);return json.readTree(mvc.perform(get("/api/staff/me/bookings/stats").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());}
 @Test void comparesConfirmedBookingsAcrossExactDayAndWeekBoundaries()throws Exception{
  var day=LocalDate.of(2026,12,1);var from=day.atStartOfDay(props.zone()).toInstant();var to=day.plusDays(1).atStartOfDay(props.zone()).toInstant();var yesterday=day.minusDays(1).atStartOfDay(props.zone()).toInstant();var monday=day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));var week=monday.atStartOfDay(props.zone()).toInstant();var nextWeek=monday.plusWeeks(1).atStartOfDay(props.zone()).toInstant();var previousWeek=monday.minusWeeks(1).atStartOfDay(props.zone()).toInstant();
  add(from,yesterday.plusSeconds(3600),BookingStatus.CONFIRMED);
  add(to.minusSeconds(1),from.plusSeconds(3600),BookingStatus.CONFIRMED);
  add(yesterday,from.plusSeconds(3600),BookingStatus.CONFIRMED);
  add(from.minusSeconds(1),yesterday.plusSeconds(3600),BookingStatus.CONFIRMED);
  add(previousWeek,Instant.EPOCH,BookingStatus.CONFIRMED);
  add(week.minusSeconds(1),Instant.EPOCH,BookingStatus.CONFIRMED);
  add(nextWeek.minusSeconds(1),Instant.EPOCH,BookingStatus.CONFIRMED);
  add(nextWeek,Instant.EPOCH,BookingStatus.CONFIRMED);
  add(previousWeek.minusSeconds(1),Instant.EPOCH,BookingStatus.CONFIRMED);
  add(from,from.plusSeconds(3600),BookingStatus.CANCELLED);
  var result=stats("dona@teste.local","palavra-passe-teste");
  assertEquals(2,result.get("today").asLong());assertEquals(5,result.get("thisWeek").asLong());assertEquals(2,result.get("createdToday").asLong());assertEquals(2,result.get("previousDay").asLong());assertEquals(2,result.get("previousWeek").asLong());assertEquals(2,result.get("createdPreviousDay").asLong());
 }
 @Test void lisbonDayBoundariesRespectBothDaylightSavingTransitions()throws Exception{
  for(String value:new String[]{"2026-03-29T12:00:00Z","2026-10-25T12:00:00Z"}){
   when(clock.instant()).thenReturn(Instant.parse(value));bookings.deleteAll();var day=LocalDate.ofInstant(Instant.parse(value),props.zone());var from=day.atStartOfDay(props.zone()).toInstant();var to=day.plusDays(1).atStartOfDay(props.zone()).toInstant();
   add(from.minusSeconds(1),Instant.EPOCH,BookingStatus.CONFIRMED);add(from,Instant.EPOCH,BookingStatus.CONFIRMED);add(to.minusSeconds(1),Instant.EPOCH,BookingStatus.CONFIRMED);add(to,Instant.EPOCH,BookingStatus.CONFIRMED);
   var result=stats("ines@clinica.local","demo12345");assertEquals(2,result.get("today").asLong());assertEquals(1,result.get("previousDay").asLong());
  }
 }
 @Test void overviewReturnsFiveUpcomingAndFiveLatestConfirmedBookingsInTheirOwnOrder()throws Exception{
  Instant now=Instant.parse("2026-12-01T10:00:00Z");var future=new java.util.ArrayList<Booking>();
  for(int i=0;i<8;i++)future.add(add(now.plusSeconds(86400L*(8-i)),now.minusSeconds(i*60L),BookingStatus.CONFIRMED));
  var past=add(now.minusSeconds(86400),now,BookingStatus.CONFIRMED);
  var tie=add(now.plusSeconds(86400),Instant.EPOCH,BookingStatus.CONFIRMED);
  add(now.plusSeconds(3600),now.plusSeconds(1),BookingStatus.CANCELLED);
  String token=AuthTestSupport.login(mvc,json,"dona@teste.local","palavra-passe-teste");
  var result=json.readTree(mvc.perform(get("/api/staff/me/bookings/overview").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
  assertEquals(5,result.get("upcoming").size());assertEquals(5,result.get("recent").size());assertTrue(result.has("stats"));
  assertEquals(future.get(7).getId().longValue(),result.get("upcoming").get(0).get("id").asLong());assertEquals(tie.getId().longValue(),result.get("upcoming").get(1).get("id").asLong());
  assertEquals(past.getId().longValue(),result.get("recent").get(0).get("id").asLong());assertEquals(future.get(0).getId().longValue(),result.get("recent").get(1).get("id").asLong());
  for(var item:result.get("upcoming"))assertFalse(Instant.parse(item.get("startsAt").asText()).isBefore(now));
 }
 @Test void requiresLoginAndBothRolesReceiveTheSameGlobalComparison()throws Exception{
  mvc.perform(get("/api/staff/me/bookings/stats")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/staff/me/bookings/overview")).andExpect(status().isUnauthorized());
  var owner=stats("dona@teste.local","palavra-passe-teste");var colleague=stats("ines@clinica.local","demo12345");assertEquals(owner,colleague);assertEquals(0,owner.get("previousWeek").asLong());
 }
}
