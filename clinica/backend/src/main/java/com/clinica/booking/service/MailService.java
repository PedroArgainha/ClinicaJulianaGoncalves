package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.sms.BrevoSmsSender;
import java.time.format.DateTimeFormatter;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm", Locale.forLanguageTag("pt-PT"));
    private static final DateTimeFormatter SMS_WHEN = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;
    private final BrevoSmsSender sms;
    private final Clock clock;

    public MailService(ObjectProvider<JavaMailSender> sender, AppProperties props, BrevoSmsSender sms, Clock clock) {
        this.sender = sender;
        this.props = props;
        this.sms = sms;
        this.clock = clock;
    }

    @Async
    @TransactionalEventListener
    public void onConfirmed(BookingEvents.Confirmed event) {
        notifyCustomer(event.info(), "confirmada");
        if (!event.info().startsAt().atZone(props.zone()).toLocalDate()
                .equals(LocalDate.now(clock.withZone(props.zone())))) return;
        String clinicEmail = !props.notificationEmail().isBlank() ? props.notificationEmail().trim()
                : props.contactEmail().isBlank() ? props.ownerEmail() : props.contactEmail();
        if (!clinicEmail.isBlank() && !clinicEmail.equalsIgnoreCase(event.info().customerEmail())) {
            send(clinicEmail, "Nova marcação", "Foi confirmada uma nova marcação. Consulte a agenda no backoffice.");
        }
    }

    @Async
    @TransactionalEventListener
    public void onChanged(BookingEvents.Changed event) {
        notifyCustomer(event.info(), "alterada");
    }

    @Async
    @TransactionalEventListener
    public void onCancelled(BookingEvents.Cancelled event) {
        notifyCustomer(event.info(), "cancelada");
    }

    private void notifyCustomer(BookingEvents.Info info, String status) {
        var appointment = info.startsAt().atZone(props.zone());
        if (info.customerEmail() != null && !info.customerEmail().isBlank()) {
            send(info.customerEmail(), "Marcação " + status + " – " + props.clinicName(), """
                    A sua marcação foi %s.

                    Data e hora da marcação: %s
                    Para mais informações, contacte a clínica.

                    %s
                    """.formatted(status, WHEN.format(appointment), props.clinicName()));
        } else {
            sms.send(info.customerPhone(), "Marcacao %s: %s. Para mais informacoes, contacte a clinica."
                    .formatted(status, SMS_WHEN.format(appointment)));
        }
    }

    private void send(String to, String subject, String body) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null) {
            log.warn("Email de marcação não enviado: SMTP indisponível.");
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(props.mailFrom());
            message.setTo(to);
            if (!props.contactEmail().isBlank()) message.setReplyTo(props.contactEmail());
            message.setSubject(subject);
            message.setText(body);
            mail.send(message);
        } catch (MailException | IllegalArgumentException ex) {
            log.warn("Falha no envio de um email de marcação ({})", ex.getClass().getSimpleName());
        }
    }
}
