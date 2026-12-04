package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.service.BookingEvents;
import com.clinica.booking.service.MailService;
import com.clinica.booking.sms.BrevoSmsSender;
import java.time.Instant;
import java.time.Clock;
import java.time.ZoneOffset;
import java.util.Map;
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

    private MailService notifications() {
        return notifications(props);
    }

    private MailService notifications(AppProperties configuration) {
        var factory = new StaticListableBeanFactory();
        factory.addBean("sender", mail);
        return new MailService(factory.getBeanProvider(JavaMailSender.class), configuration, sms,
                Clock.fixed(APPOINTMENT, ZoneOffset.UTC));
    }

    @Test
    void clinicOnlyReceivesAppointmentsTodayInLisbonAndCustomerAlwaysReceivesConfirmation() {
        var factory = new StaticListableBeanFactory();
        factory.addBean("sender", mail);
        // In summer, 23:30 UTC is already the following calendar day in Lisbon.
        var notifications = new MailService(factory.getBeanProvider(JavaMailSender.class), props, sms,
                Clock.fixed(Instant.parse("2027-07-01T23:30:00Z"), ZoneOffset.UTC));
        notifications.onConfirmed(new BookingEvents.Confirmed(1L,
                new BookingEvents.Info("patient@example.test", null, APPOINTMENT)));
        verify(mail, times(2)).send(any(SimpleMailMessage.class));
        clearInvocations(mail);
        for (String date : new String[]{"2027-07-01T22:30:00Z", "2027-07-02T23:00:00Z", "2027-07-05T10:00:00Z"}) {
            notifications.onConfirmed(new BookingEvents.Confirmed(2L,
                    new BookingEvents.Info("patient@example.test", null, Instant.parse(date))));
        }
        var messages = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, times(3)).send(messages.capture());
        for (var message : messages.getAllValues()) {
            assertArrayEquals(new String[]{"patient@example.test"}, message.getTo());
        }
    }

    @Test
    void configuredNotificationEmailIsTheOnlyClinicRecipientAndSenderRemainsSeparate() {
        var configuration = spy(props);
        when(configuration.notificationEmail()).thenReturn("centroclinicojuliana@gmail.com");
        var notice = new BookingEvents.Confirmed(1L, new BookingEvents.Info("patient@example.test", null, APPOINTMENT));
        notifications(configuration).onConfirmed(notice);
        var messages = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, times(2)).send(messages.capture());
        assertArrayEquals(new String[]{"centroclinicojuliana@gmail.com"}, messages.getAllValues().get(1).getTo());
        assertEquals("sender@example.test", messages.getAllValues().get(1).getFrom());
        assertFalse(messages.getAllValues().get(1).getText().contains("patient@example.test"));
        clearInvocations(mail);
        when(configuration.notificationEmail()).thenReturn("CLINIC@example.test");
        notifications(configuration).onConfirmed(notice);
        verify(mail, times(2)).send(any(SimpleMailMessage.class));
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
    void sendsBookingEmailsAndPrefersEmailWhenBothContactsAreAvailable() {
        var info = new BookingEvents.Info("patient@example.test", "912345678", APPOINTMENT);
        var notifications = notifications();
        notifications.onConfirmed(new BookingEvents.Confirmed(1L, info));
        notifications.onChanged(new BookingEvents.Changed(info));
        notifications.onCancelled(new BookingEvents.Cancelled(info));

        var messages = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, times(4)).send(messages.capture());
        verifyNoInteractions(sms);
        var sent = messages.getAllValues();
        assertTrue(sent.get(0).getSubject().contains("confirmada"));
        assertArrayEquals(new String[]{"clinic@example.test"}, sent.get(1).getTo());
        assertFalse(sent.get(1).getText().contains("patient@example.test"));
        assertTrue(sent.get(2).getSubject().contains("alterada"));
        assertTrue(sent.get(3).getSubject().contains("cancelada"));
        assertTrue(sent.get(0).getText().contains("02/07/2027 às 11:00"));
        assertFalse(sent.get(0).getText().contains("912345678"));
    }

    @Test
    void sendsPhoneOnlyUpdatesAndHandlesMailFailureWithoutRetrying() {
        var info = new BookingEvents.Info(null, "912345678", APPOINTMENT);
        doThrow(new MailSendException("provider error")).when(mail).send(any(SimpleMailMessage.class));
        var notifications = notifications();
        assertDoesNotThrow(() -> notifications.onConfirmed(new BookingEvents.Confirmed(1L, info)));
        notifications.onChanged(new BookingEvents.Changed(info));
        notifications.onCancelled(new BookingEvents.Cancelled(info));

        verify(mail).send(any(SimpleMailMessage.class));
        verify(sms).send(eq("912345678"), contains("confirmada"));
        verify(sms).send(eq("912345678"), contains("alterada"));
        verify(sms).send(eq("912345678"), contains("cancelada"));
        verifyNoMoreInteractions(sms);
    }
}
