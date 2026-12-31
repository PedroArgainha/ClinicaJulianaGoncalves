package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.service.*;
import tools.jackson.databind.*;
import jakarta.servlet.http.Cookie;
import java.sql.DriverManager;
import java.time.*;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.annotation.Transactional;

/** Horário da clínica, pausa de almoço, serviços sem equipa e serviços eliminados. */
@SpringBootTest @ActiveProfiles("test") @AutoConfigureMockMvc @Transactional
@Import(AuthTestSupport.Config.class)
class ClinicHoursRulesTest {
    // Semana sem feriados: segunda 14 a domingo 20 de junho de 2027.
    static final LocalDate MONDAY = LocalDate.of(2027, 6, 14), WEDNESDAY = MONDAY.plusDays(2), SATURDAY = MONDAY.plusDays(5), SUNDAY = MONDAY.plusDays(6);
    @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired AppProperties props;
    @Autowired StaffService staffService; @Autowired StaffRepository staff; @Autowired TreatmentRepository treatments;
    @Autowired AvailabilityRepository availability; @Autowired SlotService slots; @Autowired BookingService bookingService;
    @Autowired BookingRepository bookings; @Autowired ClinicScheduleService schedule; @Autowired jakarta.persistence.EntityManager em;

    Staff person(String name) { return staffService.create(name, UUID.randomUUID() + "@teste.local", "palavra-passe-teste", Role.STAFF); }
    Treatment service(int minutes, Staff... people) {
        var t = new Treatment(); t.setName("Serviço regras"); t.setStaff(people[0]); t.setQualifiedStaff(new HashSet<>(List.of(people)));
        t.setDurationMinutes(minutes); return treatments.saveAndFlush(t);
    }
    List<String> client(Treatment t, LocalDate d) { return slots.freeSlots(t, d).stream().map(SlotService.Slot::label).toList(); }
    List<String> team(Treatment t, LocalDate d) { return slots.teamSlots(t, d, null).stream().map(SlotService.Slot::label).toList(); }
    Instant at(LocalDate d, String time) { return d.atTime(LocalTime.parse(time)).atZone(props.zone()).toInstant(); }
    Cookie owner() throws Exception { return new Cookie("CLINICA_SESSION", AuthTestSupport.login(mvc, json, "dona@teste.local", "palavra-passe-teste")); }
    Cookie worker() throws Exception { return new Cookie("CLINICA_SESSION", AuthTestSupport.login(mvc, json, "ines@clinica.local", "demo12345")); }

    @Test void mondayIsClosedUnlessOpenedForTheDay() {
        var t = service(60, person("Colaboradora"));
        assertTrue(client(t, MONDAY).isEmpty()); assertTrue(team(t, MONDAY).isEmpty());
        schedule.saveOverrides(List.of(new ClinicScheduleService.DailyOverride(MONDAY, List.of(new ClinicScheduleService.TimeWindow("10:00", "18:00")))));
        assertTrue(client(t, MONDAY).contains("10:00"));
        assertFalse(client(t, MONDAY).contains("13:00"));
    }

    @Test void lunchIsOnlyForTheTeamExceptOnSunday() {
        var a = person("Colaboradora"); staffService.saveWeeklyHours(a.getId(), List.of(
                new StaffService.WeeklyWindow(3, "10:00", "20:00"), new StaffService.WeeklyWindow(6, "09:00", "18:00"), new StaffService.WeeklyWindow(7, "09:00", "16:00")));
        var t = service(60, staff.findById(a.getId()).orElseThrow());
        for (var day : List.of(WEDNESDAY, SATURDAY)) {
            var free = client(t, day);
            assertTrue(free.contains("12:00")); assertTrue(free.contains("14:30"));
            for (String lunch : List.of("12:15", "13:00", "14:00", "14:15")) assertFalse(free.contains(lunch), day + " " + lunch);
            for (String lunch : List.of("12:15", "13:00", "14:15")) assertTrue(team(t, day).contains(lunch), day + " " + lunch);
        }
        var sunday = client(t, SUNDAY);
        assertEquals("09:00", sunday.getFirst()); assertEquals("15:00", sunday.getLast()); assertTrue(sunday.contains("13:00"));

        assertThrows(com.clinica.booking.web.ApiException.class, () -> bookingService.book(t.getId(), at(WEDNESDAY, "13:00"), "Cliente", null, "912345678", false));
    }

    @Test void teamBooksAndMovesIntoLunchThroughTheBackofficeOnly() throws Exception {
        var t = service(60, person("Colaboradora")); var session = worker();
        String body = json.writeValueAsString(Map.of("treatmentId", t.getId(), "startsAt", at(WEDNESDAY, "13:00").toString(), "customerName", "Cliente", "customerPhone", "912345678"));
        mvc.perform(get("/api/staff/me/services/{id}/slots", t.getId()).param("date", WEDNESDAY.toString())).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isConflict());
        mvc.perform(post("/api/staff/me/bookings").cookie(session).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated());
        var booking = bookings.findAll().stream().filter(b -> b.getTreatment().getId().equals(t.getId())).findFirst().orElseThrow();
        String free = mvc.perform(get("/api/staff/me/services/{id}/slots", t.getId()).param("date", WEDNESDAY.toString()).param("bookingId", "" + booking.getId()).cookie(session))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(free.contains("\"13:15\""), "A própria reserva não bloqueia uma pequena mudança de hora.");
        bookingService.edit(booking.getId(), t.getId(), at(WEDNESDAY, "13:15"), "Cliente", null, "912345678");
        assertEquals(at(WEDNESDAY, "13:15"), bookings.findById(booking.getId()).orElseThrow().getStartsAt());
    }

    @Test void serviceWithoutStaffOnlyNeedsTheClinicOpen() throws Exception {
        var session = owner(); var a = person("Colaboradora"); var massage = service(60, a);
        long category = json.readTree(mvc.perform(get("/api/categories")).andReturn().getResponse().getContentAsString()).get(0).get("id").asLong();
        var body = new HashMap<String, Object>(Map.of("name", "Hidro teste", "durationMinutes", 30, "priceCents", 3000, "staffIds", List.of(), "categoryId", category));
        mvc.perform(post("/api/owner/treatments").cookie(session).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andExpect(status().isBadRequest());
        body.put("withoutStaff", true);
        var created = json.readTree(mvc.perform(post("/api/owner/treatments").cookie(session).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertTrue(created.get("withoutStaff").asBoolean());
        em.flush(); em.clear();
        var hydro = treatments.findWithStaffById(created.get("id").asLong()).orElseThrow();
        assertTrue(mvc.perform(get("/api/services")).andReturn().getResponse().getContentAsString().contains("Hidro teste"));

        // Colaboradora ocupada: a hidromassagem continua livre, e não lhe tira vagas.
        bookingService.book(massage.getId(), at(WEDNESDAY, "10:00"), "Cliente", null, "912345678", false);
        assertTrue(client(hydro, WEDNESDAY).contains("10:00"));
        bookingService.book(hydro.getId(), at(WEDNESDAY, "11:00"), "Cliente", null, "912345678", false);
        assertTrue(client(massage, WEDNESDAY).contains("11:00"));
        // Uma de cada vez, sempre dentro do horário da clínica.
        for (String busy : List.of("10:45", "11:00", "11:15", "13:00")) assertFalse(client(hydro, WEDNESDAY).contains(busy), busy);
        assertTrue(client(hydro, WEDNESDAY).contains("11:30")); assertTrue(team(hydro, WEDNESDAY).contains("13:00"));
        assertEquals("19:30", client(hydro, WEDNESDAY).getLast()); assertEquals("15:30", client(hydro, SUNDAY).getLast());
        assertTrue(client(hydro, MONDAY).isEmpty()); assertTrue(slots.confirmedBookingsFit(WEDNESDAY));
    }

    @Test void weeklyHoursAreOwnerOnlyAndProtectBookings() throws Exception {
        var session = owner(); var a = person("Colaboradora"); var t = service(60, a);
        bookingService.book(t.getId(), at(WEDNESDAY, "10:00"), "Cliente", null, "912345678", false);
        String hours = "/api/owner/schedule/people/" + a.getId() + "/hours";
        mvc.perform(put(hours).cookie(worker()).contentType(MediaType.APPLICATION_JSON).content("[]")).andExpect(status().isForbidden());
        mvc.perform(put(hours).cookie(session).contentType(MediaType.APPLICATION_JSON).content("[{\"dayOfWeek\":3,\"start\":\"15:00\",\"end\":\"14:00\"}]")).andExpect(status().isBadRequest());
        mvc.perform(put(hours).cookie(session).contentType(MediaType.APPLICATION_JSON).content("[{\"dayOfWeek\":3,\"start\":\"10:00\",\"end\":\"12:00\"}]")).andExpect(status().isNoContent());
        mvc.perform(get(hours).cookie(session)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        assertEquals("11:00", client(treatments.findWithStaffById(t.getId()).orElseThrow(), WEDNESDAY).getLast());
        mvc.perform(put(hours).cookie(session).contentType(MediaType.APPLICATION_JSON).content("[{\"dayOfWeek\":4,\"start\":\"10:00\",\"end\":\"12:00\"}]")).andExpect(status().isConflict());
    }

    @Test void removedServiceDisappearsButKeepsItsBookings() throws Exception {
        var t = service(60, person("Colaboradora")); var session = owner();
        var booking = bookingService.book(t.getId(), at(WEDNESDAY, "10:00"), "Cliente", null, "912345678", false);
        mvc.perform(delete("/api/owner/treatments/{id}", t.getId()).cookie(worker())).andExpect(status().isForbidden());
        mvc.perform(delete("/api/owner/treatments/{id}", t.getId()).cookie(session)).andExpect(status().isNoContent());
        em.flush(); em.clear();
        for (String list : List.of("/api/owner/treatments", "/api/services")) {
            var all = json.readTree(mvc.perform(get(list).cookie(session)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
            for (JsonNode s : all) assertNotEquals(t.getId().longValue(), s.get("id").asLong());
        }
        mvc.perform(patch("/api/owner/treatments/{id}", t.getId()).cookie(session).contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}")).andExpect(status().isNotFound());
        mvc.perform(get("/api/staff/me/bookings").cookie(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id==" + booking.getId() + ")].treatmentName").value("Serviço regras"));
    }

    @Test void migrationOpensSundayOnlyForJuliana() throws Exception {
        String url = "jdbc:h2:mem:sunday_" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url, "sa", "").target("19").load().migrate();
        try (var c = DriverManager.getConnection(url, "sa", ""); var sql = c.createStatement()) {
            sql.executeUpdate("INSERT INTO staff(id,name,email,password_hash,role,active) VALUES(801,'Juliana Gonçalves','j@example.test','unused','STAFF',true),(802,'Ana Castro','a@example.test','unused','STAFF',true)");
            sql.executeUpdate("INSERT INTO availability(staff_id,day_of_week,start_time,end_time) VALUES(801,3,'10:00','20:00'),(802,3,'10:00','20:00'),(802,7,'10:00','20:00')");
            sql.executeUpdate("INSERT INTO treatments(id,name,duration_minutes,price_cents,staff_id) VALUES(901,'Ritual Hidromassagem',30,3000,801),(902,'Ritual Candle e hidromassagem',80,3000,801)");
        }
        Flyway.configure().dataSource(url, "sa", "").load().migrate();
        try (var c = DriverManager.getConnection(url, "sa", ""); var sql = c.createStatement();
                var r = sql.executeQuery("SELECT staff_id,start_time,end_time FROM availability WHERE day_of_week=7")) {
            assertTrue(r.next()); assertEquals(801, r.getInt(1)); assertEquals("09:00:00", r.getString(2)); assertEquals("16:00:00", r.getString(3)); assertFalse(r.next());
        }
        try (var c = DriverManager.getConnection(url, "sa", ""); var sql = c.createStatement(); var r = sql.executeQuery("SELECT id FROM treatments WHERE without_staff")) {
            assertTrue(r.next()); assertEquals(901, r.getInt(1)); assertFalse(r.next());
        }
    }
}
