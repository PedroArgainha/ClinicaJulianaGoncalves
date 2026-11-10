package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private static final DateTimeFormatter WHEN =
            DateTimeFormatter.ofPattern("EEEE, d 'de' MMMM 'de' yyyy 'às' HH:mm", Locale.forLanguageTag("pt-PT"));

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;

    public MailService(ObjectProvider<JavaMailSender> sender, AppProperties props) {
        this.sender = sender;
        this.props = props;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onConfirmed(BookingEvents.Confirmed event) {
        BookingEvents.Info i = event.info();
        String when = when(i);

        if(i.customerEmail()!=null && !i.customerEmail().isBlank())send(i.customerEmail(),
                "Marcação confirmada – " + props.clinicName(),
                """
                Olá %s,

                A sua marcação está confirmada.

                Serviço: %s
                Quando: %s

                Para alterar ou cancelar, responda a este email ou contacte-nos.

                Até breve,
                %s
                """.formatted(i.customerName(), i.treatmentName(), when, props.clinicName()));

        String ownerEmail = !props.contactEmail().isBlank() ? props.contactEmail() : props.ownerEmail();
        if(!ownerEmail.isBlank())send(ownerEmail,
                "Nova marcação: " + i.treatmentName() + ", " + when,
                """
                Olá %s,

                Foi registada uma nova marcação.

                Serviço: %s
                Quando: %s
                Cliente: %s (%s)
                """.formatted("Equipa", i.treatmentName(), when, i.customerName(), i.customerEmail()==null?i.customerPhone():i.customerEmail()));
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCancelled(BookingEvents.Cancelled event) {
        BookingEvents.Info i = event.info();
        if(i.customerEmail()!=null && !i.customerEmail().isBlank())send(i.customerEmail(),
                "Marcação cancelada – " + props.clinicName(),
                """
                Olá %s,

                A sua marcação foi cancelada.

                Serviço: %s
                Quando: %s

                Se quiser marcar outro horário, visite o nosso site ou responda a este email.

                %s
                """.formatted(i.customerName(), i.treatmentName(), when(i), props.clinicName()));
    }

    private String when(BookingEvents.Info i) {
        return WHEN.format(i.startsAt().atZone(props.zone()));
    }

    private void send(String to, String subject, String body) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null) {
            log.info("[email não configurado] Para: {} | Assunto: {}\n{}", to, subject, body);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(props.mailFrom());
            message.setTo(to);
            if (!props.contactEmail().isBlank()) {
                message.setReplyTo(props.contactEmail());
            }
            message.setSubject(subject);
            message.setText(body);
            mail.send(message);
        } catch (Exception ex) {
            log.error("Falha ao enviar email para {}: {}", to, ex.getMessage());
        }
    }
}
