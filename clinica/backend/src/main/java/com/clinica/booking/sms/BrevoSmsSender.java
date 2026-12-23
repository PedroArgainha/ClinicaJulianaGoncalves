package com.clinica.booking.sms;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class BrevoSmsSender {
    private static final Logger log = LoggerFactory.getLogger(BrevoSmsSender.class);
    private static final URI ENDPOINT = URI.create("https://api.brevo.com/v3/transactionalSMS/send");

    private final RestClient client;
    private final boolean enabled;
    private final String sender;

    public BrevoSmsSender(RestClient.Builder builder,
            @Value("${app.sms.enabled:false}") boolean enabled,
            @Value("${app.sms.brevo-api-key:}") String apiKey,
            @Value("${app.sms.brevo-sender:}") String sender) {
        this.enabled = enabled;
        this.sender = sender;
        if (enabled && (apiKey.isBlank() || !sender.matches("[A-Za-z0-9]{1,11}|[0-9]{12,15}"))) {
            throw new IllegalStateException("Configure BREVO_API_KEY e um BREVO_SMS_SENDER válido antes de ativar SMS.");
        }
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build());
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.client = builder.requestFactory(factory).defaultHeader("api-key", apiKey).build();
    }

    public void send(String phone, String content) {
        send(phone, content, false);
    }

    public void send(String phone, String content, boolean unicodeEnabled) {
        if (!enabled || phone == null || phone.isBlank()) return;
        String recipient = normalize(phone);
        if (recipient == null) {
            log.warn("SMS de marcação ignorado por formato de telefone inválido.");
            return;
        }
        try {
            int status = client.post().uri(ENDPOINT)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("sender", sender, "recipient", recipient, "content", content,
                            "type", "transactional", "unicodeEnabled", unicodeEnabled))
                    .exchange((request, response) -> response.getStatusCode().value());
            if (status < 200 || status >= 300) {
                log.warn("O Brevo rejeitou um SMS de marcação (HTTP {}).", status);
            }
        } catch (RestClientException ex) {
            log.warn("Falha na comunicação com o Brevo durante o envio de um SMS de marcação.");
        }
    }

    static String normalize(String phone) {
        String compact = phone.replaceAll("[ ()-]", "");
        if (compact.startsWith("00")) compact = "+" + compact.substring(2);
        if (compact.matches("9[0-9]{8}")) compact = "+351" + compact;
        return compact.matches("\\+[1-9][0-9]{5,14}") ? compact : null;
    }
}
