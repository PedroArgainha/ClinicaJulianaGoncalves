package com.clinica.booking;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Reservas públicas em massa são travadas por IP, email e telemóvel. */
@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.auth.rate-multiplier=1")
class BookingRateLimitTest {

    @Autowired MockMvc mvc;

    /** Serviço inexistente: o pedido passa pelo limite e depois falha com 404, sem criar reservas. */
    private ResultActions book(String ip, String email, String phone) throws Exception {
        String body = "{\"treatmentId\":999999,\"startsAt\":\"2030-01-07T10:00:00Z\",\"customerName\":\"Teste\""
                + (email == null ? "" : ",\"customerEmail\":\"" + email + "\"")
                + (phone == null ? "" : ",\"customerPhone\":\"" + phone + "\"") + "}";
        return mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(body)
                .with(request -> { request.setRemoteAddr(ip); return request; }));
    }

    @Test
    void limitsBookingsPerIp() throws Exception {
        for (int i = 0; i < 6; i++) book("10.0.0.1", "ip" + i + "@exemplo.pt", null).andExpect(status().isNotFound());
        book("10.0.0.1", "ip9@exemplo.pt", null).andExpect(status().isTooManyRequests());
        book("10.0.0.2", "outro@exemplo.pt", null).andExpect(status().isNotFound());
    }

    @Test
    void limitsBookingsPerEmailAcrossIps() throws Exception {
        for (int i = 0; i < 4; i++) book("10.0.1." + i, "Mesmo@Exemplo.pt", null).andExpect(status().isNotFound());
        book("10.0.1.9", "mesmo@exemplo.pt", null).andExpect(status().isTooManyRequests());
    }

    @Test
    void limitsBookingsPerPhoneWhateverTheFormat() throws Exception {
        String[] formats = {"912345670", "+351 912 345 670", "912-345-670", "00351912345670"};
        for (int i = 0; i < 4; i++) book("10.0.2." + i, null, formats[i]).andExpect(status().isNotFound());
        book("10.0.2.9", null, "912 345 670").andExpect(status().isTooManyRequests());
    }
}
