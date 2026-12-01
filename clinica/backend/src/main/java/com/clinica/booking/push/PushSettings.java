package com.clinica.booking.push;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
@ConfigurationProperties("app.push")
public record PushSettings(@DefaultValue("false") boolean enabled,
 @DefaultValue("") String publicKey,@DefaultValue("") String privateKey,@DefaultValue("") String subject) {
 @Override public String toString(){return "PushSettings[redacted]";}
}
