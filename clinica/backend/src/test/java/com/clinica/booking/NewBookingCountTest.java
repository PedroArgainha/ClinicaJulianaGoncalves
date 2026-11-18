package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class NewBookingCountTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired BookingRepository bookings;
    @Autowired TreatmentRepository treatments;

    private String token(String email, String password) throws Exception {
        var response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.Map.of("email", email, "password", password))))
                .andExpect(status().isOk());
        return json.readTree(response.andReturn().getResponse().getContentAsString()).get("token").asText();
    }

    private JsonNode count(String token, Instant since) throws Exception {
        var request = get("/api/staff/me/bookings/new-count").header("Authorization", "Bearer " + token);
        if (since != null) request.param("since", since.toString());
        return json.readTree(mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private void booking(Instant created, Instant starts, BookingStatus status) {
        Booking b = new Booking();
        b.setTreatment(treatments.findAll().get(0));
        b.setCustomerName("Teste contador");
        b.setCustomerEmail("teste@example.test");
        b.setStartsAt(starts);
        b.setEndsAt(starts.plusSeconds(1800));
        b.setStatus(status);
        ReflectionTestUtils.setField(b, "createdAt", created);
        bookings.saveAndFlush(b);
    }

    @Test
    void countsCreationRatherThanAppointmentDateAndKeepsBoundaryBookings() throws Exception {
        String token = token("ines@clinica.local", "demo12345");
        Instant since = Instant.now().minusSeconds(60);
        long baseline = count(token, since).get("count").asLong();
        booking(since.plusSeconds(1), since.minusSeconds(86400), BookingStatus.CONFIRMED);
        booking(since.plusSeconds(2), since.plusSeconds(86400 * 400L), BookingStatus.CONFIRMED);
        booking(since.minusSeconds(1), since.plusSeconds(86400), BookingStatus.CONFIRMED);
        booking(since.plusSeconds(3), since.plusSeconds(86400), BookingStatus.CANCELLED);
        JsonNode result = count(token, since);
        assertEquals(baseline + 2, result.get("count").asLong());
        Instant asOf = Instant.parse(result.get("asOf").asText());
        booking(asOf, asOf.plusSeconds(86400), BookingStatus.CONFIRMED);
        assertEquals(1, count(token, asOf).get("count").asLong());
    }

    @Test
    void requiresAuthenticationAndAllowsBothRoles() throws Exception {
        mvc.perform(get("/api/staff/me/bookings/new-count")).andExpect(status().isUnauthorized());
        String staff = token("ines@clinica.local", "demo12345");
        String owner = token("dona@teste.local", "palavra-passe-teste");
        assertEquals(count(owner, null).get("count"), count(staff, null).get("count"));
        assertTrue(count(staff, null).hasNonNull("asOf"));
        mvc.perform(get("/api/staff/me/bookings/new-count").header("Authorization", "Bearer " + staff)
                .param("since", "invalid")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/staff/me/bookings/new-count").header("Authorization", "Bearer " + staff)
                .param("since", Instant.now().plusSeconds(3600).toString())).andExpect(status().isBadRequest());
    }
}
