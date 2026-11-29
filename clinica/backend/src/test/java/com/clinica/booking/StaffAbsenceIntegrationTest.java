package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.service.*;
import com.clinica.booking.service.StaffAbsenceService.Change;
import com.clinica.booking.config.AppProperties;
import com.clinica.booking.web.ApiException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
@SpringBootTest @ActiveProfiles("test") @AutoConfigureMockMvc
@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
class StaffAbsenceIntegrationTest {
 @Autowired StaffService staffService; @Autowired StaffRepository staff; @Autowired AvailabilityRepository availability;
 @Autowired TreatmentRepository treatments; @Autowired BookingRepository bookings;
 @Autowired BookingService bookingService; @Autowired StaffAbsenceService service; @Autowired SlotService slots; @Autowired ClinicScheduleService clinic;
 @Autowired AppProperties props; @Autowired MockMvc mvc; @Autowired ObjectMapper json;
 LocalDate date(){return LocalDate.now(props.zone()).plusMonths(4).with(TemporalAdjusters.next(DayOfWeek.MONDAY));}
 Staff person(){var s=new Staff();s.setName("Ausência teste");s.setEmail(UUID.randomUUID()+"@teste.local");s.setPasswordHash("unused");s.setRole(Role.STAFF);s=staff.save(s);availability.save(new Availability(s,1,LocalTime.of(10,0),LocalTime.of(20,0)));return s;}
 Treatment treatment(Staff... people){var t=new Treatment();t.setName("Serviço ausência");t.setStaff(people[0]);t.setQualifiedStaff(new HashSet<>(List.of(people)));t.setDurationMinutes(60);return treatments.save(t);}
 Change absent(Staff p,String from,String to){return new Change(p.getId(),date(),LocalTime.parse(from),LocalTime.parse(to));}
 Booking book(Treatment t,String time){var b=new Booking();b.setTreatment(t);b.setCustomerName("Teste");b.setStartsAt(date().atTime(LocalTime.parse(time)).atZone(props.zone()).toInstant());b.setEndsAt(b.getStartsAt().plusSeconds(3600));return bookings.saveAndFlush(b);}
 boolean has(Treatment t,String time){return slots.freeSlots(t,date()).stream().anyMatch(s->s.label().equals(time));}
 @Test @Transactional void defaultWeekdayHoursAllowTreatmentsToFinishAtTwenty(){
  var a=staffService.create("Horário base",UUID.randomUUID()+"@teste.local","palavra-passe-teste",Role.STAFF);
  var t=treatment(a);
  assertTrue(has(t,"13:00"));assertTrue(has(t,"18:00"));assertTrue(has(t,"19:00"));assertFalse(has(t,"19:15"));
  t.setDurationMinutes(30);treatments.saveAndFlush(t);
  assertTrue(has(t,"19:30"));assertFalse(has(t,"19:45"));
  service.create(absent(a,"19:00","20:00"));assertFalse(has(t,"19:30"));
 }
 @Test @Transactional void exclusiveAndSharedServicesRespectPartialAbsenceAndRestore(){
  var a=person();var b=person();var exclusive=treatment(a);var shared=treatment(a,b);
  assertTrue(has(exclusive,"11:00"));var saved=service.create(absent(a,"11:00","13:00"));
  assertFalse(has(exclusive,"11:00"));assertFalse(has(exclusive,"10:15"));
  assertThrows(ApiException.class,()->bookingService.book(exclusive.getId(),date().atTime(11,0).atZone(props.zone()).toInstant(),"Teste",null,"912345678",false));
  assertTrue(has(exclusive,"10:00"));assertTrue(has(exclusive,"13:00"));assertTrue(has(shared,"11:00"));
  book(shared,"11:00");assertFalse(has(shared,"11:00"));
  assertEquals(1,service.list(date(),date()).size());service.delete(saved.id());assertTrue(has(exclusive,"11:00"));
 }
 @Test @Transactional void fullDayAndClinicClosureBothApply(){
  var a=person();var t=treatment(a);var saved=service.create(absent(a,"00:00","23:59"));
  assertTrue(slots.freeSlots(t,date()).isEmpty());service.delete(saved.id());assertFalse(slots.freeSlots(t,date()).isEmpty());
  clinic.saveOverrides(List.of(new ClinicScheduleService.DailyOverride(date(),List.of())));assertTrue(slots.freeSlots(t,date()).isEmpty());
 }
 @Test @Transactional void absenceCannotRemoveCapacityFromExistingExclusiveBooking(){
  var a=person();var t=treatment(a);book(t,"11:00");
  assertThrows(ApiException.class,()->service.create(absent(a,"11:30","12:30")));
 }
 @Test @Transactional void inactivePersonDoesNotReplaceAbsentPerson(){
  var a=person();var b=person();var t=treatment(a,b);b.setActive(false);staff.saveAndFlush(b);
  service.create(absent(a,"11:00","13:00"));assertFalse(has(t,"11:00"));
 }
 @Test void conflictRollsBackThePersistedAbsence(){
  var a=person();var t=treatment(a);var b=book(t,"11:00");
  long before=service.list(date(),date()).size();
  try {
   assertThrows(ApiException.class,()->service.create(absent(a,"11:00","13:00")));
   assertEquals(before,service.list(date(),date()).size());
  }finally{bookings.deleteById(b.getId());treatments.deleteById(t.getId());availability.deleteAll(availability.findByStaffIdAndDayOfWeek(a.getId(),1));staff.deleteById(a.getId());}
 }
 @Test void routesRequireOwner()throws Exception{
  mvc.perform(get("/api/owner/schedule/people")).andExpect(status().isUnauthorized());
  String colleague=AuthTestSupport.login(mvc,json,"ines@clinica.local","demo12345");
  var cookie=new jakarta.servlet.http.Cookie("CLINICA_SESSION",colleague);
  mvc.perform(get("/api/owner/schedule/people").cookie(cookie)).andExpect(status().isForbidden());
  mvc.perform(post("/api/owner/schedule/absences").cookie(cookie).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
  mvc.perform(delete("/api/owner/schedule/absences/1").cookie(cookie)).andExpect(status().isForbidden());
  String owner=AuthTestSupport.login(mvc,json,"dona@teste.local","palavra-passe-teste");
  mvc.perform(get("/api/owner/schedule/people").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isOk());
 }
}
