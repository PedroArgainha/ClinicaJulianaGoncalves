package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ClinicScheduleIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private JsonNode body(org.springframework.test.web.servlet.ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private String ownerToken() throws Exception { return AuthTestSupport.login(mvc,json,"dona@teste.local","palavra-passe-teste"); }

    private String staffToken() throws Exception { return AuthTestSupport.login(mvc,json,"ines@clinica.local","demo12345"); }

    @Test
    void staffCanReadEffectiveScheduleButCannotManageIt() throws Exception {
        String from = "2026-12-25";
        String to = "2026-12-27";
        mvc.perform(get("/api/staff/me/schedule/effective").param("from", from).param("to", to))
                .andExpect(status().isUnauthorized());
        String token = staffToken();
        JsonNode actual = body(mvc.perform(get("/api/staff/me/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).param("from", from).param("to", to))
                .andExpect(status().isOk()));
        JsonNode expected = body(mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",ownerToken())).param("from", from).param("to", to))
                .andExpect(status().isOk()));
        assertEquals(expected, actual);
        assertTrue(actual.get(0).get("windows").isEmpty());
        mvc.perform(get("/api/staff/me/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).param("from", to).param("to", from))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/owner/schedule/overrides")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).contentType(MediaType.APPLICATION_JSON)
                .content("[{\"date\":\"2026-12-25\",\"windows\":[]}]"))
                .andExpect(status().isForbidden());
    }

    @Test
    void specialHoursPersistLimitSlotsAndConflictsDoNotPartiallySave() throws Exception {
        String token = ownerToken();
        mvc.perform(get("/api/owner/schedule/effective")
                .param("from", "2026-12-25").param("to", "2026-12-25"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",staffToken()))
                .param("from", "2026-12-25").param("to", "2026-12-25"))
                .andExpect(status().isForbidden());

        JsonNode defaults = body(mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .param("from", "2026-12-25").param("to", "2026-12-27"))
                .andExpect(status().isOk()));
        assertEquals(3, defaults.size());
        assertTrue(defaults.get(0).get("windows").isEmpty());
        assertEquals("09:00", defaults.get(1).get("windows").get(0).get("start").asText());
        assertEquals("16:00", defaults.get(2).get("windows").get(0).get("end").asText());

        String sunday = "[{\"date\":\"2027-01-17\",\"windows\":[{\"start\":\"10:00\",\"end\":\"12:00\"}]}]";
        mvc.perform(put("/api/owner/schedule/overrides").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON).content(sunday)).andExpect(status().isNoContent());
        JsonNode openedSunday = body(mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .param("from", "2027-01-17").param("to", "2027-01-17"))
                .andExpect(status().isOk()));
        assertTrue(openedSunday.get(0).get("overridden").asBoolean());
        assertEquals("10:00", openedSunday.get(0).get("windows").get(0).get("start").asText());
        mvc.perform(delete("/api/owner/schedule/overrides/{date}", "2027-01-17")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))).andExpect(status().isNoContent());

        String overlapping = "[{\"date\":\"2027-01-18\",\"windows\":[{\"start\":\"10:00\",\"end\":\"13:00\"},{\"start\":\"12:00\",\"end\":\"14:00\"}]}]";
        mvc.perform(put("/api/owner/schedule/overrides").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON).content(overlapping)).andExpect(status().isBadRequest());

        JsonNode staff = body(mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)))
                .andExpect(status().isOk()));
        JsonNode categories = body(mvc.perform(get("/api/categories")).andExpect(status().isOk()));
        assertTrue(staff.size() > 0);
        assertTrue(categories.size() > 0);

        long staffId = staff.get(0).get("id").asLong();
        long categoryId = categories.get(0).get("id").asLong();
        String treatmentBody = """
                {"name":"Teste horário clínico","description":"","durationMinutes":60,
                 "priceCents":0,"staffIds":[%d],"categoryId":%d,"imageUrl":""}
                """.formatted(staffId, categoryId);
        long treatmentId = body(mvc.perform(post("/api/owner/treatments")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(treatmentBody))
                .andExpect(status().isCreated())).get("id").asLong();

        LocalDate date = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY)).plusWeeks(8);
        LocalDate nextDate = date.plusDays(1);
        String exception = "[{\"date\":\"%s\",\"windows\":[{\"start\":\"11:00\",\"end\":\"13:00\"}]}]".formatted(date);
        mvc.perform(put("/api/owner/schedule/overrides")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(exception)).andExpect(status().isNoContent());

        JsonNode effective = body(mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .param("from", date.toString()).param("to", date.toString()))
                .andExpect(status().isOk()));
        assertTrue(effective.get(0).get("overridden").asBoolean());
        assertEquals("11:00", effective.get(0).get("windows").get(0).get("start").asText());

        JsonNode slots = body(mvc.perform(get("/api/services/{id}/slots", treatmentId).param("date", date.toString()))
                .andExpect(status().isOk()));
        assertTrue(slots.size() > 0);
        for (JsonNode slot : slots) {
            LocalTime time = LocalTime.parse(slot.get("label").asText());
            assertFalse(time.isBefore(LocalTime.of(11, 0)));
            assertFalse(time.plusMinutes(60).isAfter(LocalTime.of(13, 0)));
        }
        assertTrue(java.util.stream.StreamSupport.stream(slots.spliterator(), false)
                .map(slot -> LocalTime.parse(slot.get("label").asText()))
                .anyMatch(time -> time.getMinute() % 30 != 0),
                "deve haver horários disponíveis nos quartos de hora");

        String booking = "{\"treatmentId\":%d,\"startsAt\":\"%s\",\"customerName\":\"Teste\",\"customerPhone\":\"912345678\"}"
                .formatted(treatmentId, slots.get(0).get("startsAt").asText());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(booking))
                .andExpect(status().isCreated());

        String batchClose = "[{\"date\":\"%s\",\"windows\":[]},{\"date\":\"%s\",\"windows\":[]}]"
                .formatted(nextDate, date);
        mvc.perform(put("/api/owner/schedule/overrides")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(batchClose)).andExpect(status().isConflict());

        JsonNode afterFailedBatch = body(mvc.perform(get("/api/owner/schedule/effective")
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .param("from", date.toString()).param("to", nextDate.toString()))
                .andExpect(status().isOk()));
        assertTrue(afterFailedBatch.get(0).get("overridden").asBoolean());
        assertFalse(afterFailedBatch.get(1).get("overridden").asBoolean());

        mvc.perform(delete("/api/owner/schedule/overrides/{date}", date)
                .cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))).andExpect(status().isNoContent());
    }
}