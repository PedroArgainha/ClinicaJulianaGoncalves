package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.sms.BrevoSmsSender;
import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;
    private final BrevoSmsSender sms;
    private final Clock clock;
    private final BookingEmailTemplates templates;

    public MailService(ObjectProvider<JavaMailSender> sender, AppProperties props, BrevoSmsSender sms, Clock clock,
            BookingEmailTemplates templates) {
        this.sender = sender;
        this.props = props;
        this.sms = sms;
        this.clock = clock;
        this.templates = templates;
    }

    @Async
    @TransactionalEventListener
    public void onConfirmed(BookingEvents.Confirmed event) {
        notifyCustomer(event.info(), BookingEmailTemplates.Type.CONFIRMATION);
        if (!event.info().startsAt().atZone(props.zone()).toLocalDate()
                .equals(LocalDate.now(clock.withZone(props.zone())))) return;
        String clinicEmail = !props.notificationEmail().isBlank() ? props.notificationEmail().trim()
                : props.contactEmail().isBlank() ? props.ownerEmail() : props.contactEmail();
        if (!clinicEmail.isBlank() && !clinicEmail.equalsIgnoreCase(event.info().customerEmail())) {
            send(clinicEmail, "Nova marcação", "Foi confirmada uma nova marcação. Consulte a agenda no backoffice.", null);
        }
    }

    @Async
    @TransactionalEventListener
    public void onChanged(BookingEvents.Changed event) {
        notifyCustomer(event.info(), BookingEmailTemplates.Type.CHANGE);
    }

    @Async
    @TransactionalEventListener
    public void onCancelled(BookingEvents.Cancelled event) {
        notifyCustomer(event.info(), BookingEmailTemplates.Type.CANCELLATION);
    }

    @Async
    @TransactionalEventListener
    public void onReminder(BookingEvents.Reminder event) {
        notifyCustomer(event.info(), BookingEmailTemplates.Type.REMINDER);
    }

    private void notifyCustomer(BookingEvents.Info info, BookingEmailTemplates.Type type) {
        if (info.customerEmail() != null && !info.customerEmail().isBlank()) {
            var email = templates.render(type, info);
            send(info.customerEmail(), email.subject(), email.plainText(), email.html());
        } else {
            sms.send(info.customerPhone(), BookingSmsTemplates.render(type, info.startsAt()), true);
        }
    }

    private void send(String to, String subject, String body, String html) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null) {
            log.warn("Email de marcação não enviado: SMTP indisponível.");
            return;
        }
        try {
            if (html == null) {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(props.mailFrom());
                message.setTo(to);
                if (!props.contactEmail().isBlank()) message.setReplyTo(props.contactEmail());
                message.setSubject(subject);
                message.setText(body);
                mail.send(message);
            } else {
                var message = mail.createMimeMessage();
                var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
                helper.setFrom(props.mailFrom());
                helper.setTo(to);
                if (!props.contactEmail().isBlank()) helper.setReplyTo(props.contactEmail());
                helper.setSubject(subject);
                helper.setText(body, html);
                mail.send(message);
            }
        } catch (MailException | MessagingException | IllegalArgumentException ex) {
            log.warn("Falha no envio de um email de marcação ({})", ex.getClass().getSimpleName());
        }
    }
}
