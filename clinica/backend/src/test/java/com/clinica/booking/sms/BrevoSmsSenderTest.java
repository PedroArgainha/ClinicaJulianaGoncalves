package com.clinica.booking.sms;

import static org.junit.jupiter.api.Assertions.*;

import tools.jackson.databind.ObjectMapper;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.web.client.RestClient;

class BrevoSmsSenderTest {
    @Test
    void postsOneTransactionalMessageWithInternationalNumber() {
        var requests = new AtomicInteger();
        var client = RestClient.builder().requestInterceptor((request, body, execution) -> {
            requests.incrementAndGet();
            assertEquals("POST", request.getMethod().name());
            assertEquals("https://api.brevo.com/v3/transactionalSMS/send", request.getURI().toString());
            assertEquals("test-key", request.getHeaders().getFirst("api-key"));
            var payload = new ObjectMapper().readTree(body);
            assertEquals("ClinicaJG", payload.get("sender").asText());
            assertEquals("+351912345678", payload.get("recipient").asText());
            assertEquals("transactional", payload.get("type").asText());
            assertEquals("Marcacao confirmada.", payload.get("content").asText());
            assertFalse(payload.get("unicodeEnabled").asBoolean());
            return new MockClientHttpResponse(new byte[0], HttpStatus.TOO_MANY_REQUESTS);
        });
        var enabled = new BrevoSmsSender(client, true, "test-key", "ClinicaJG");
        enabled.send("912 345 678", "Marcacao confirmada.");
        enabled.send("1234567", "Marcacao confirmada.");
        enabled.send(null, "Marcacao confirmada.");
        var disabled = new BrevoSmsSender(client, false, "", "");
        disabled.send("912345678", "Marcacao confirmada.");
        assertEquals(1, requests.get());
        assertEquals("+33612345678", BrevoSmsSender.normalize("0033 6 12 34 56 78"));
        assertThrows(IllegalStateException.class, () -> new BrevoSmsSender(client, true, "", ""));
    }

    @Test
    void preservesUnicodeInTransactionalMessage() {
        var requests = new AtomicInteger();
        var client = RestClient.builder().requestInterceptor((request, body, execution) -> {
            requests.incrementAndGet();
            var payload = new ObjectMapper().readTree(body);
            assertTrue(payload.get("unicodeEnabled").asBoolean());
            assertEquals("Marcação confirmada às 18h00.", payload.get("content").asText());
            return new MockClientHttpResponse(new byte[0], HttpStatus.CREATED);
        });
        new BrevoSmsSender(client, true, "test-key", "ClinicaJG")
                .send("912345678", "Marcação confirmada às 18h00.", true);
        assertEquals(1, requests.get());
    }
}
