package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clinica.booking.service.BookingEvents;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@RecordApplicationEvents
class BookingFlowTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ApplicationEvents events;

    private JsonNode body(org.springframework.test.web.servlet.ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private String login(String email, String password) throws Exception {
        return AuthTestSupport.login(mvc,json,email,password);
    }

    @Test
    void customerBooksSlot_secondBookingConflicts_globalCalendarAndCancels() throws Exception {
        // serviço da Inês (colaboradora, não a dona)
        JsonNode services = body(mvc.perform(get("/api/services")).andExpect(status().isOk()));
        JsonNode shiatsu = null;
        for (JsonNode s : services) {
            if (s.get("name").asText().equals("Cavitação")) shiatsu = s;
        }
        assertTrue(shiatsu != null, "serviço de exemplo existe");
        long id = shiatsu.get("id").asLong();

        LocalDate monday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY)).plusWeeks(1);
        JsonNode slots = body(mvc.perform(get("/api/services/%d/slots".formatted(id)).param("date", monday.toString()))
                .andExpect(status().isOk()));
        assertTrue(slots.size() > 0, "há horários livres");
        String startsAt = slots.get(0).get("startsAt").asText();

        String req = "{\"treatmentId\":%d,\"startsAt\":\"%s\",\"customerName\":\"Ana Silva\",\"customerEmail\":\"ana@exemplo.pt\"}"
                .formatted(id, startsAt);
        var reservation = ((ObjectNode) json.readTree(req))
                .put("notes", "Prefiro uma sessão tranquila.")
                .put("customerPhone", "++-----");
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(reservation.toString()))
                .andExpect(status().isBadRequest());
        String phone = "+351 912 345 678";
        req = reservation.put("customerPhone", phone).toString();
        JsonNode confirmation=body(mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(req)).andExpect(status().isCreated()));
        long createdId=confirmation.get("id").asLong();
        assertEquals("Prefiro uma sessão tranquila.",confirmation.get("notes").asText());
        assertEquals(phone, confirmation.get("customerPhone").asText());
        String tooLong=((ObjectNode)json.readTree(req)).put("notes","x".repeat(2001)).toString();
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(tooLong)).andExpect(status().isBadRequest());
        JsonNode availability=body(mvc.perform(get("/api/services/%d/availability".formatted(id)).param("date",monday.toString())).andExpect(status().isOk()));
        JsonNode occupied=java.util.stream.StreamSupport.stream(availability.spliterator(),false).filter(slot->slot.get("startsAt").asText().equals(startsAt)).findFirst().orElseThrow();
        assertFalse(occupied.get("available").asBoolean());
        assertEquals("BUSY",occupied.get("reason").asText());
        assertFalse(availability.toString().contains("customerName"));
        assertFalse(availability.toString().contains("Ana Silva"));

        // o mesmo horário já não está disponível
        String conflicting = ((ObjectNode) json.readTree(req)).put("customerPhone", "07123 456789").toString();
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(conflicting))
                .andExpect(status().isConflict());
        JsonNode after = body(mvc.perform(get("/api/services/%d/slots".formatted(id)).param("date", monday.toString())));
        // A duração pode bloquear várias horas de início (a grelha tem passos de 15 min).
        java.time.Instant bookedStart = java.time.Instant.parse(startsAt);
        java.time.Instant bookedEnd = bookedStart.plusSeconds(shiatsu.get("durationMinutes").asLong() * 60);
        assertTrue(after.size() < slots.size());
        for (JsonNode slot : after) {
            java.time.Instant start = java.time.Instant.parse(slot.get("startsAt").asText());
            java.time.Instant end = start.plusSeconds(shiatsu.get("durationMinutes").asLong() * 60);
            assertFalse(start.isBefore(bookedEnd) && end.isAfter(bookedStart));
        }
        for (JsonNode s : after) assertFalse(s.get("startsAt").asText().equals(startsAt));

        // email inválido é rejeitado
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON)
                .content(req.replace("ana@exemplo.pt", "nao-e-email")))
                .andExpect(status().isBadRequest());

        // A agenda é geral: a Inês e a proprietária veem a mesma reserva.
        String ines = login("ines@clinica.local", "demo12345");
        String dona = login("dona@teste.local", "palavra-passe-teste");
        JsonNode inesBookings = body(mvc.perform(get("/api/staff/me/bookings").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ines)))
                .andExpect(status().isOk()));
        assertTrue(java.util.stream.StreamSupport.stream(inesBookings.spliterator(), false)
                .anyMatch(b -> b.get("id").asLong() == createdId));
        JsonNode ownerBookings = body(mvc.perform(get("/api/staff/me/bookings").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",dona)))
                .andExpect(status().isOk()));
        assertEquals(inesBookings, ownerBookings);
        assertEquals("Prefiro uma sessão tranquila.",java.util.stream.StreamSupport.stream(ownerBookings.spliterator(),false).filter(b->b.get("id").asLong()==createdId).findFirst().orElseThrow().get("notes").asText());
        long bookingId = createdId;
        var ownerCookie = new jakarta.servlet.http.Cookie("CLINICA_SESSION", dona);
        var edit = ((ObjectNode) json.readTree(req))
                .put("customerEmail", "ana.novo@exemplo.pt");
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(put("/api/staff/me/bookings/{id}", bookingId).cookie(ownerCookie)
                    .contentType(MediaType.APPLICATION_JSON).content(edit.toString()))
                    .andExpect(status().isNoContent());
        }
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(post("/api/staff/me/bookings/{id}/cancel", bookingId).cookie(ownerCookie))
                    .andExpect(status().isOk());
        }
        assertEquals(1, events.stream(BookingEvents.Confirmed.class).count());
        assertEquals("Ana Silva", events.stream(BookingEvents.Confirmed.class).findFirst().orElseThrow().info().customerName());
        assertEquals(1, events.stream(BookingEvents.Changed.class).count());
        assertEquals("Ana Silva", events.stream(BookingEvents.Changed.class).findFirst().orElseThrow().info().customerName());
        assertEquals("ana.novo@exemplo.pt", events.stream(BookingEvents.Changed.class).findFirst().orElseThrow().info().customerEmail());
        assertEquals(1, events.stream(BookingEvents.Cancelled.class).count());
        assertEquals("Ana Silva", events.stream(BookingEvents.Cancelled.class).findFirst().orElseThrow().info().customerName());
        JsonNode freed = body(mvc.perform(get("/api/services/%d/slots".formatted(id)).param("date", monday.toString())));
        assertEquals(slots.size(), freed.size());
    }

    @Test
    void sharedTreatmentAllowsTwoSimultaneousBookingsButNotThree() throws Exception {
        String ownerToken = login("dona@teste.local", "palavra-passe-teste");
        JsonNode employees = body(mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ownerToken)))
                .andExpect(status().isOk()));
        long ownerId = 0, inesId = 0;
        for (JsonNode person : employees) {
            if (person.get("role").asText().equals("OWNER")) ownerId=person.get("id").asLong();
            if (person.get("email").asText().equals("ines@clinica.local")) inesId=person.get("id").asLong();
        }
        assertTrue(ownerId>0 && inesId>0);
        JsonNode categories=body(mvc.perform(get("/api/categories")).andExpect(status().isOk()));
        long categoryId=categories.get(0).get("id").asLong();
        String create = "{\"name\":\"Teste partilhado\",\"description\":\"\",\"durationMinutes\":60,\"priceCents\":0,\"staffIds\":[%d,%d],\"categoryId\":%d,\"imageUrl\":\"\"}".formatted(ownerId,inesId,categoryId);
        JsonNode service=body(mvc.perform(post("/api/owner/treatments")
          .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ownerToken)).contentType(MediaType.APPLICATION_JSON).content(create))
          .andExpect(status().isCreated()));
        long id=service.get("id").asLong();
        LocalDate date=LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY)).plusWeeks(4);
        JsonNode slots=body(mvc.perform(get("/api/services/%d/slots".formatted(id)).param("date",date.toString()))
          .andExpect(status().isOk()));
        assertTrue(slots.size()>0);
        String starts=slots.get(0).get("startsAt").asText();
        String template="{\"treatmentId\":%d,\"startsAt\":\"%s\",\"customerName\":\"Cliente teste\",\"customerPhone\":\"912345678\"}";
        String req=template.formatted(id,starts);
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(req)).andExpect(status().isCreated());
        assertTrue(availableAt(id,date,starts));
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(req)).andExpect(status().isCreated());
        assertFalse(availableAt(id,date,starts));
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(req)).andExpect(status().isConflict());
    }

    @Test
    void twoExclusiveTreatmentsBlockAdditionalSharedService() throws Exception {
        String ownerToken=login("dona@teste.local","palavra-passe-teste");
        JsonNode staff=body(mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ownerToken))).andExpect(status().isOk()));
        long ownerId=0,employeeId=0;
        for(JsonNode p:staff){if(p.get("role").asText().equals("OWNER"))ownerId=p.get("id").asLong();
            if(p.get("email").asText().equals("ines@clinica.local"))employeeId=p.get("id").asLong();}
        JsonNode category=body(mvc.perform(get("/api/categories")).andExpect(status().isOk()));
        long categoryId=category.get(0).get("id").asLong();
        long[] ids=new long[3];
        long[][] sets={{ownerId},{employeeId},{ownerId,employeeId}};
        for(int i=0;i<3;i++){
          String staffIds=java.util.Arrays.toString(sets[i]);
          String req="{\"name\":\"Capacidade exclusiva %d\",\"description\":\"\",\"durationMinutes\":60,\"priceCents\":0,\"staffIds\":%s,\"categoryId\":%d,\"imageUrl\":\"\"}".formatted(i,staffIds,categoryId);
          JsonNode created=body(mvc.perform(post("/api/owner/treatments").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ownerToken)).contentType(MediaType.APPLICATION_JSON).content(req)).andExpect(status().isCreated()));
          ids[i]=created.get("id").asLong();
        }
        LocalDate day=LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY)).plusWeeks(8);
        JsonNode slots=body(mvc.perform(get("/api/services/%d/slots".formatted(ids[0])).param("date",day.toString())).andExpect(status().isOk()));
        assertTrue(slots.size()>0);
        String time=slots.get(0).get("startsAt").asText();
        String template="{\"treatmentId\":%d,\"startsAt\":\"%s\",\"customerName\":\"Teste\",\"customerEmail\":\"teste@exemplo.pt\"}";
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(template.formatted(ids[0],time))).andExpect(status().isCreated());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(template.formatted(ids[1],time))).andExpect(status().isCreated());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(template.formatted(ids[2],time))).andExpect(status().isConflict());
    }

    private boolean availableAt(long id,LocalDate date,String starts) throws Exception {
        JsonNode result=body(mvc.perform(get("/api/services/%d/availability".formatted(id)).param("date",date.toString())).andExpect(status().isOk()));
        return java.util.stream.StreamSupport.stream(result.spliterator(),false).filter(s->s.get("startsAt").asText().equals(starts)).findFirst().orElseThrow().get("available").asBoolean();
    }

    @Test
    void protectedRoutesNeedLogin_andOwnerRoutesNeedOwner() throws Exception {
        mvc.perform(get("/api/staff/me/bookings")).andExpect(status().isUnauthorized());
        String ines = login("ines@clinica.local", "demo12345");
        mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ines))).andExpect(status().isForbidden());
        String dona = login("dona@teste.local", "palavra-passe-teste");
        mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",dona))).andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"ines@clinica.local\",\"password\":\"errada\"}"))
                .andExpect(status().isUnauthorized());
    }
}
