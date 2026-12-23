package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
public class BookingEmailTemplates {
    private static final Locale PORTUGUESE = Locale.forLanguageTag("pt-PT");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d 'de' MMMM 'de' uuuu", PORTUGUESE);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH'h'mm", PORTUGUESE);
    private static final String WEBSITE = "https://centroclinicojulianagoncalves.pt";
    private static final String DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=Rua%20S.%20Jo%C3%A3o%20Batista%20737%2C%204805-319%20Ponte-Guimar%C3%A3es%2C%20Portugal";
    private static final String ADDRESS = "Rua S. João Batista, n.º 737";
    private static final String CITY = "4805-319 Ponte, Guimarães";
    private static final String PHONE = "916 216 014";
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{([a-zA-Z]+)\\}\\}");

    public enum Type {
        CONFIRMATION("&#10003;",
                "A sua marcação está confirmada", "Data da marcação", "Hora",
                "A sua marcação no %s está confirmada. Agradecemos a sua preferência e esperamos por si na data e horário indicados abaixo.",
                "Caso necessite de alterar ou cancelar a sua marcação, ou tenha alguma questão, entre em contacto connosco através dos contactos oficiais da clínica.",
                "Agradecemos a sua preferência e esperamos por si!"),
        CHANGE("&#8635;",
                "A sua marcação foi alterada", "Nova data", "Novo horário",
                "Informamos que a sua marcação no %s foi alterada.",
                "As informações apresentadas correspondem à sua marcação atualizada. Caso necessite de algum esclarecimento, entre em contacto connosco.",
                "Agradecemos a sua compreensão."),
        CANCELLATION("&#10005;",
                "A sua marcação foi cancelada", "Marcação cancelada", "Hora",
                "Informamos que a sua marcação no %s foi cancelada.",
                "Se pretender efetuar uma nova marcação, poderá fazê-lo através do nosso website ou contactar diretamente a clínica.",
                "Agradecemos a sua compreensão."),
        REMINDER("!",
                "Lembrete da sua marcação", "Data", "Hora",
                "Gostaríamos de recordar que tem uma marcação agendada no %s.",
                "Se não puder comparecer, agradecemos que entre em contacto connosco assim que possível.",
                "Esperamos por si!");

        private final String icon;
        private final String title;
        private final String dateLabel;
        private final String timeLabel;
        private final String introduction;
        private final String instructions;
        private final String closing;

        Type(String icon, String title, String dateLabel, String timeLabel, String introduction, String instructions, String closing) {
            this.icon = icon;
            this.title = title;
            this.dateLabel = dateLabel;
            this.timeLabel = timeLabel;
            this.introduction = introduction;
            this.instructions = instructions;
            this.closing = closing;
        }
    }

    public record Email(String subject, String plainText, String html) {}

    private final AppProperties props;
    private final String layout;
    private final String bookingUrl;
    private final String instagramUrl;
    private final String facebookUrl;

    public BookingEmailTemplates(AppProperties props,
            @Value("${app.booking-email.public-url:https://centroclinicojulianagoncalves.pt}") String publicUrl,
            @Value("${app.booking-email.instagram-url:https://www.instagram.com/centroclinicojulianagoncalves/}") String instagramUrl,
            @Value("${app.booking-email.facebook-url:}") String facebookUrl) throws IOException {
        this.props = props;
        this.layout = new ClassPathResource("templates/emails/booking.html").getContentAsString(StandardCharsets.UTF_8);
        String website = httpsUrl(publicUrl);
        this.bookingUrl = URI.create(website.isEmpty() ? WEBSITE : website).resolve("/reservar").toString();
        this.instagramUrl = httpsUrl(instagramUrl);
        this.facebookUrl = httpsUrl(facebookUrl);
    }

    public Email render(Type type, BookingEvents.Info info) {
        var appointment = info.startsAt().atZone(props.zone());
        String clinic = props.clinicName();
        String greeting = info.customerName() == null || info.customerName().isBlank()
                ? "Olá!" : "Olá, " + info.customerName() + "!";
        String date = DATE.format(appointment);
        String time = TIME.format(appointment);
        String introduction = type.introduction.formatted(clinic);
        boolean cancelled = type == Type.CANCELLATION;

        List<String> contacts = new ArrayList<>();
        contacts.add(PHONE);
        if (!props.contactEmail().isBlank()) {
            contacts.add(props.contactEmail());
        }

        List<String> socialLinks = new ArrayList<>();
        List<String> plainSocial = new ArrayList<>();
        addSocial(socialLinks, plainSocial, "Instagram", instagramUrl);
        addSocial(socialLinks, plainSocial, "Facebook", facebookUrl);

        String location = cancelled ? "" : """
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="margin-top:16px;background-color:#FFFFFF;border:1px solid #E5E5E5;">
                  <tr><td style="padding:16px;">
                    <p style="margin:0 0 6px;font-size:11px;line-height:16px;text-transform:uppercase;letter-spacing:2px;color:#A3A3A3;">Onde nos encontrar</p>
                    <p style="margin:0 0 14px;font-size:15px;line-height:23px;font-weight:500;color:#262626;">%s<br><span style="font-weight:400;color:#525252;">%s</span></p>
                    %s
                  </td></tr>
                </table>
                """.formatted(escape(ADDRESS), escape(CITY), button("Como chegar", DIRECTIONS));
        String action = cancelled ? """
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td>%s</td></tr></table>
                """.formatted(button("Fazer nova marcação", bookingUrl)) : "";
        String social = socialLinks.isEmpty() ? "" : """
                <p style="margin:0 0 12px;font-size:13px;line-height:20px;">%s</p>
                """.formatted(String.join(" &nbsp;·&nbsp; ", socialLinks));

        var values = Map.ofEntries(
                Map.entry("title", escape(type.title)),
                Map.entry("icon", type.icon),
                Map.entry("clinicName", escape(clinic)),
                Map.entry("greeting", escape(greeting)),
                Map.entry("introduction", escape(introduction)),
                Map.entry("dateLabel", escape(type.dateLabel)),
                Map.entry("timeLabel", escape(type.timeLabel)),
                Map.entry("date", escape(date)),
                Map.entry("time", escape(time)),
                Map.entry("location", location),
                Map.entry("instructions", escape(type.instructions)),
                Map.entry("action", action),
                Map.entry("closing", escape(type.closing)),
                Map.entry("contacts", String.join("<br>", contacts.stream().map(BookingEmailTemplates::escape).toList())),
                Map.entry("social", social));
        String html = PLACEHOLDER.matcher(layout).replaceAll(match -> Matcher.quoteReplacement(values.get(match.group(1))));

        List<String> plain = new ArrayList<>(List.of(clinic, type.title, greeting, introduction,
                type.dateLabel + "\n" + date + "\n" + type.timeLabel + "\n" + time));
        if (!cancelled) {
            plain.add("Onde nos encontrar\n" + ADDRESS + "\n" + CITY + "\nComo chegar: " + DIRECTIONS);
        }
        plain.add(type.instructions);
        if (cancelled) {
            plain.add("Fazer nova marcação: " + bookingUrl);
        }
        plain.add(type.closing + "\n" + clinic);
        plain.add("Contactos da clínica\n" + String.join("\n", contacts));
        if (!plainSocial.isEmpty()) {
            plain.add(String.join("\n", plainSocial));
        }
        plain.add("Esta é uma mensagem automática relacionada com a sua marcação.");

        return new Email(type.title + " | " + clinic, String.join("\n\n", plain), html);
    }

    private static String button(String label, String url) {
        return """
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0"><tr>
                  <td align="center" bgcolor="#93714B" style="background-color:#93714B;">
                    <a class="btn" href="%s" style="display:block;padding:14px 20px;border:1px solid #93714B;background-color:#93714B;color:#FFFFFF;font-family:'Poppins',Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;font-weight:700;letter-spacing:2px;text-transform:uppercase;text-align:center;text-decoration:none;">%s</a>
                  </td>
                </tr></table>
                """.formatted(escape(url), escape(label));
    }

    private static void addSocial(List<String> html, List<String> plain, String name, String url) {
        if (url.isEmpty()) return;
        html.add("<a href=\"%s\" style=\"color:#93714B;text-decoration:none;font-weight:600;\">%s</a>"
                .formatted(escape(url), name));
        plain.add(name + ": " + url);
    }

    private static String httpsUrl(String value) {
        try {
            URI uri = URI.create(value.trim());
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null
                    && uri.getUserInfo() == null && uri.getFragment() == null) {
                return uri.toASCIIString();
            }
        } catch (IllegalArgumentException ignored) {
            // Ligações opcionais com formato inválido são omitidas.
        }
        return "";
    }

    private static String escape(String text) {
        return HtmlUtils.htmlEscape(text, StandardCharsets.UTF_8.name());
    }
}
