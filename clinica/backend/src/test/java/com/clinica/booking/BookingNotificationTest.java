package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.service.BookingEmailTemplates;
import com.clinica.booking.service.BookingEvents;
import com.clinica.booking.service.MailService;
import com.clinica.booking.sms.BrevoSmsSender;
import java.time.Instant;
import java.time.Clock;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Properties;
import jakarta.mail.Part;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.boot.mail.autoconfigure.MailProperties;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class BookingNotificationTest {
    private static final Instant APPOINTMENT = Instant.parse("2027-07-02T10:00:00Z");
    private final JavaMailSender mail = mock(JavaMailSender.class);
    private final BrevoSmsSender sms = mock(BrevoSmsSender.class);
    private final AppProperties props = new AppProperties("Europe/Lisbon", "", "sender@example.test", "clinic@example.test",
            "Clínica", false, "", "", "Administração", 2, 15, "");

    @BeforeEach
    void prepareMimeSender() {
        when(mail.createMimeMessage()).thenAnswer(invocation -> new MimeMessage(Session.getInstance(new Properties())));
    }

    private BookingEmailTemplates templates(AppProperties configuration) throws Exception {
        return new BookingEmailTemplates(configuration, "https://centroclinicojulianagoncalves.pt",
                "https://www.instagram.com/centroclinicojulianagoncalves/", "");
    }

    private static String body(Part part, String contentType) throws Exception {
        if (part.isMimeType(contentType)) return (String) part.getContent();
        if (part.isMimeType("multipart/*")) {
            Multipart multipart = (Multipart) part.getContent();
            for (int i = 0; i < multipart.getCount(); i++) {
                String found = body(multipart.getBodyPart(i), contentType);
                if (found != null) return found;
            }
        }
        return null;
    }

    private MailService notifications() throws Exception {
        return notifications(props);
    }

    private MailService notifications(AppProperties configuration) throws Exception {
        var factory = new StaticListableBeanFactory();
        factory.addBean("sender", mail);
        return new MailService(factory.getBeanProvider(JavaMailSender.class), configuration, sms,
                Clock.fixed(APPOINTMENT, ZoneOffset.UTC), templates(configuration));
    }

    @Test
    void clinicOnlyReceivesAppointmentsTodayInLisbonAndCustomerAlwaysReceivesConfirmation() throws Exception {
        var factory = new StaticListableBeanFactory();
        factory.addBean("sender", mail);
        // In summer, 23:30 UTC is already the following calendar day in Lisbon.
        var notifications = new MailService(factory.getBeanProvider(JavaMailSender.class), props, sms,
                Clock.fixed(Instant.parse("2027-07-01T23:30:00Z"), ZoneOffset.UTC), templates(props));
        notifications.onConfirmed(new BookingEvents.Confirmed(1L,
                new BookingEvents.Info("patient@example.test", null, "Cliente", APPOINTMENT)));
        verify(mail).send(any(SimpleMailMessage.class));
        verify(mail).send(any(MimeMessage.class));
        clearInvocations(mail);
        for (String date : new String[]{"2027-07-01T22:30:00Z", "2027-07-02T23:00:00Z", "2027-07-05T10:00:00Z"}) {
            notifications.onConfirmed(new BookingEvents.Confirmed(2L,
                    new BookingEvents.Info("patient@example.test", null, "Cliente", Instant.parse(date))));
        }
        var messages = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mail, times(3)).send(messages.capture());
        verify(mail, never()).send(any(SimpleMailMessage.class));
        for (var message : messages.getAllValues()) {
            assertEquals("patient@example.test", message.getAllRecipients()[0].toString());
        }
    }

    @Test
    void configuredNotificationEmailIsTheOnlyClinicRecipientAndSenderRemainsSeparate() throws Exception {
        var configuration = spy(props);
        when(configuration.notificationEmail()).thenReturn("centroclinicojuliana@gmail.com");
        var notice = new BookingEvents.Confirmed(1L, new BookingEvents.Info("patient@example.test", null, "Cliente", APPOINTMENT));
        notifications(configuration).onConfirmed(notice);
        var messages = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(messages.capture());
        verify(mail).send(any(MimeMessage.class));
        assertArrayEquals(new String[]{"centroclinicojuliana@gmail.com"}, messages.getValue().getTo());
        assertEquals("sender@example.test", messages.getValue().getFrom());
        assertFalse(messages.getValue().getText().contains("patient@example.test"));
        clearInvocations(mail);
        when(configuration.notificationEmail()).thenReturn("CLINIC@example.test");
        notifications(configuration).onConfirmed(notice);
        verify(mail).send(any(SimpleMailMessage.class));
        verify(mail).send(any(MimeMessage.class));
    }

    @Test
    void composeSmtpEnvironmentBindsToJavaMailProperties() {
        var env = new StandardEnvironment();
        env.getPropertySources().replace("systemEnvironment", new SystemEnvironmentPropertySource("systemEnvironment", Map.of(
                "SPRING_MAIL_HOST", "smtp-relay.brevo.com",
                "SPRING_MAIL_PORT", "587",
                "SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH", "true",
                "SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE", "true",
                "SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_REQUIRED", "true",
                "SPRING_MAIL_PROPERTIES_MAIL_SMTP_SSL_ENABLE", "false",
                "SPRING_MAIL_PROPERTIES_MAIL_SMTP_SSL_CHECKSERVERIDENTITY", "true")));
        var smtp = Binder.get(env).bind("spring.mail", MailProperties.class).get();
        assertEquals("smtp-relay.brevo.com", smtp.getHost());
        assertEquals(587, smtp.getPort());
        assertEquals("true", smtp.getProperties().get("mail.smtp.auth"));
        assertEquals("true", smtp.getProperties().get("mail.smtp.starttls.enable"));
        assertEquals("true", smtp.getProperties().get("mail.smtp.starttls.required"));
        assertEquals("false", smtp.getProperties().get("mail.smtp.ssl.enable"));
        assertEquals("true", smtp.getProperties().get("mail.smtp.ssl.checkserveridentity"));
    }

    @Test
    void sendsBookingEmailsAndPrefersEmailWhenBothContactsAreAvailable() throws Exception {
        var info = new BookingEvents.Info("patient@example.test", "912345678", "João & <Silva>", APPOINTMENT);
        var notifications = notifications();
        notifications.onConfirmed(new BookingEvents.Confirmed(1L, info));
        notifications.onChanged(new BookingEvents.Changed(info));
        notifications.onCancelled(new BookingEvents.Cancelled(info));

        var messages = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mail, times(3)).send(messages.capture());
        verify(mail).send(any(SimpleMailMessage.class));
        verifyNoInteractions(sms);
        var sent = messages.getAllValues();
        assertEquals("A sua marcação está confirmada | Clínica", sent.get(0).getSubject());
        assertEquals("A sua marcação foi alterada | Clínica", sent.get(1).getSubject());
        assertEquals("A sua marcação foi cancelada | Clínica", sent.get(2).getSubject());
        for (var message : sent) {
            message.saveChanges();
            assertEquals("patient@example.test", message.getAllRecipients()[0].toString());
            assertEquals("sender@example.test", message.getFrom()[0].toString());
            assertEquals("clinic@example.test", message.getReplyTo()[0].toString());
            String plain = body(message, "text/plain");
            String html = body(message, "text/html");
            assertNotNull(plain);
            assertNotNull(html);
            assertTrue(plain.contains("2 de julho de 2027"));
            assertTrue(html.contains("11h00"));
            assertTrue(html.contains("João &amp; &lt;Silva&gt;"));
            assertTrue(plain.contains("João & <Silva>"));
            assertFalse(html.contains("<Silva>"));
            assertFalse(html.contains("912345678"));
            assertFalse(plain.contains("912345678"));
            assertFalse(html.contains("{{"));
            assertTrue(html.contains("https://www.instagram.com/centroclinicojulianagoncalves/"));
            assertFalse(html.contains("Facebook"));
        }
        assertTrue(body(sent.get(0), "text/html").contains("https://www.google.com/maps/search/"));
        assertTrue(body(sent.get(1), "text/html").contains("Nova data"));
        assertTrue(body(sent.get(2), "text/html").contains("https://centroclinicojulianagoncalves.pt/reservar"));
        assertTrue(body(sent.get(2), "text/plain").contains("Fazer nova marcação"));

        clearInvocations(mail, sms);
        doThrow(new MailSendException("provider error")).when(mail).send(any(MimeMessage.class));
        assertDoesNotThrow(() -> notifications.onChanged(new BookingEvents.Changed(info)));
        verify(mail).send(any(MimeMessage.class));
        verifyNoInteractions(sms);
    }

    @Test
    void sendsPhoneOnlyUpdatesAndHandlesMailFailureWithoutRetrying() throws Exception {
        var info = new BookingEvents.Info(null, "912345678", "Cliente", APPOINTMENT);
        doThrow(new MailSendException("provider error")).when(mail).send(any(SimpleMailMessage.class));
        var notifications = notifications();
        assertDoesNotThrow(() -> notifications.onConfirmed(new BookingEvents.Confirmed(1L, info)));
        notifications.onChanged(new BookingEvents.Changed(info));
        notifications.onCancelled(new BookingEvents.Cancelled(info));

        verify(mail).send(any(SimpleMailMessage.class));
        verify(mail, never()).send(any(MimeMessage.class));
        verify(sms).send("912345678", "Centro Clínico Juliana Gonçalves: A sua marcação está confirmada para 2 de jul de 2027 às 11h00. Obrigado pela preferência!", true);
        verify(sms).send("912345678", "Centro Clínico Juliana Gonçalves: A sua marcação foi alterada para 2 de jul de 2027 às 11h00. Para esclarecimentos, contacte-nos.", true);
        verify(sms).send("912345678", "Centro Clínico Juliana Gonçalves: A sua marcação de 2 de jul de 2027 às 11h00 foi cancelada. Para uma nova marcação, contacte-nos.", true);
        verifyNoMoreInteractions(sms);
    }

    @Test
    void reminderTemplateUsesLisbonWinterTimeAndOmitsInvalidSocialLinks() throws Exception {
        var renderer = new BookingEmailTemplates(props, "http://localhost:5173", "javascript:alert(1)", "");
        var info = new BookingEvents.Info("patient@example.test", null, "Maria", Instant.parse("2026-12-11T18:00:00Z"));
        var reminder = renderer.render(BookingEmailTemplates.Type.REMINDER, info);
        assertEquals("Lembrete da sua marcação | Clínica", reminder.subject());
        assertTrue(reminder.html().contains("11 de dezembro de 2026"));
        assertTrue(reminder.html().contains("18h00"));
        assertTrue(reminder.html().contains("Olá, Maria!"));
        assertTrue(reminder.html().contains("Como chegar"));
        assertFalse(reminder.html().contains("javascript:"));
        assertFalse(reminder.plainText().contains("Instagram"));
        assertTrue(renderer.render(BookingEmailTemplates.Type.CANCELLATION, info).html()
                .contains("https://centroclinicojulianagoncalves.pt/reservar"));
    }
}
