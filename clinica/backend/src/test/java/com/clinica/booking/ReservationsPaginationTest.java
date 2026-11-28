package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.config.AppProperties;
import com.fasterxml.jackson.databind.*;
import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Transactional
class ReservationsPaginationTest {
 @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired BookingRepository bookings;
 @Autowired TreatmentRepository treatments; @Autowired AppProperties props; @Autowired JdbcTemplate jdbc; @Autowired EntityManager em;
 private JsonNode body(org.springframework.test.web.servlet.ResultActions r)throws Exception{return json.readTree(r.andReturn().getResponse().getContentAsString());}
 private String login()throws Exception{return AuthTestSupport.login(mvc,json,"dona@teste.local","palavra-passe-teste");}
 private Booking booking(String name, LocalDate day, BookingStatus status,int age){
  Booking b=new Booking();b.setTreatment(treatments.findAll().get(0));b.setCustomerName(name);b.setCustomerPhone("912345678");b.setStartsAt(day.atTime(10,0).atZone(props.zone()).toInstant());b.setEndsAt(b.getStartsAt().plusSeconds(1800));b.setStatus(status);b=bookings.saveAndFlush(b);
  jdbc.update("update bookings set created_at=? where id=?",java.sql.Timestamp.from(Instant.now().minusSeconds(3600+age)),b.getId());return b;
 }
 @Test void pagesTwentyLatestAndFreezesSnapshotWithNoDuplicates()throws Exception{
  bookings.deleteAll();LocalDate today=LocalDate.now(props.zone());List<Long> ids=new ArrayList<>();
  for(int i=0;i<25;i++)ids.add(booking("Página "+i,today.plusDays(3),BookingStatus.CONFIRMED,25-i).getId());
  booking("Cancelada",today.plusDays(3),BookingStatus.CANCELLED,0);booking("Passado",today.minusDays(1),BookingStatus.CONFIRMED,0);booking("Fora do mês",today.plusMonths(1).plusDays(1),BookingStatus.CONFIRMED,0);em.clear();String token=login();
  var first=body(mvc.perform(get("/api/staff/me/bookings/page").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))).andExpect(status().isOk()));
  assertEquals(20,first.get("items").size());assertTrue(first.get("hasNext").asBoolean());assertFalse(first.get("hasPrevious").asBoolean());assertEquals(ids.get(24).longValue(),first.get("items").get(0).get("id").asLong());
  Booking newArrival=booking("Chegou depois da primeira página",today.plusDays(3),BookingStatus.CONFIRMED,0);
  jdbc.update("update bookings set created_at=? where id=?",java.sql.Timestamp.from(Instant.now()),newArrival.getId());em.clear();
  var second=body(mvc.perform(get("/api/staff/me/bookings/page").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).param("page","1").param("asOf",first.get("asOf").asText())).andExpect(status().isOk()));
  assertEquals(5,second.get("items").size());assertFalse(second.get("hasNext").asBoolean());assertTrue(second.get("hasPrevious").asBoolean());assertEquals(first.get("asOf"),second.get("asOf"));
  Set<Long> seen=new HashSet<>();for(JsonNode b:first.get("items"))seen.add(b.get("id").asLong());for(JsonNode b:second.get("items"))assertTrue(seen.add(b.get("id").asLong()));assertEquals(25,seen.size());assertFalse(seen.contains(newArrival.getId()));
 }
 @Test void serverSearchBoundsAndAuthenticationAreEnforced()throws Exception{
  bookings.deleteAll();LocalDate today=LocalDate.now(props.zone());Booking b=booking("Cliente 100%",today,BookingStatus.CONFIRMED,0);booking("Outro cliente",today,BookingStatus.CONFIRMED,0);em.clear();String token=login();
  var result=body(mvc.perform(get("/api/staff/me/bookings/page").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).param("search","%")).andExpect(status().isOk()));assertEquals(1,result.get("items").size());assertEquals(b.getId().longValue(),result.get("items").get(0).get("id").asLong());
  mvc.perform(get("/api/staff/me/bookings/page")).andExpect(status().isUnauthorized());
  for(var parameter:List.of(Map.entry("size","21"),Map.entry("page","-1"),Map.entry("order","name"),Map.entry("from",today.minusDays(1).atStartOfDay(props.zone()).toInstant().toString()),Map.entry("to",today.plusMonths(2).atStartOfDay(props.zone()).toInstant().toString()),Map.entry("asOf",Instant.now().plusSeconds(60).toString())))mvc.perform(get("/api/staff/me/bookings/page").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).param(parameter.getKey(),parameter.getValue())).andExpect(status().isBadRequest());
 }
}
