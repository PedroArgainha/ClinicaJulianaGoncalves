package com.clinica.booking.push;

import java.net.URI;
import java.net.http.*;
import java.security.Security;
import java.time.Duration;
import java.util.Base64;
import nl.martijndwars.webpush.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/** Payload encryption and VAPID from webpush-java; bounded HTTP transport without redirects. */
@Component @EnableConfigurationProperties(PushSettings.class)
public class WebPushSender {
 private static class Encoder extends AbstractPushService<Encoder> {
  Encoder(PushSettings settings)throws Exception{super(settings.publicKey(),settings.privateKey(),settings.subject());}
  nl.martijndwars.webpush.HttpRequest encode(Notification notification)throws Exception{return prepareRequest(notification,Encoding.AES128GCM);}
 }
 private final Encoder encoder;
 private final HttpClient client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();
 public WebPushSender(PushSettings settings){
  Security.addProvider(new BouncyCastleProvider());
  if(!settings.enabled()){encoder=null;return;}
  try {
   URI subject=URI.create(settings.subject());
   if(!("mailto".equals(subject.getScheme())||"https".equals(subject.getScheme())))throw new IllegalArgumentException();
   if(Base64.getUrlDecoder().decode(settings.publicKey()).length!=65||Base64.getUrlDecoder().decode(settings.privateKey()).length!=32)throw new IllegalArgumentException();
   encoder=new Encoder(settings);
   // Validate the key pair at startup; do not log any keys on failure.
   var publicKey=(org.bouncycastle.jce.interfaces.ECPublicKey)Utils.loadPublicKey(settings.publicKey());
   var privateKey=(org.bouncycastle.jce.interfaces.ECPrivateKey)Utils.loadPrivateKey(settings.privateKey());
   if(!publicKey.getParameters().getG().multiply(privateKey.getD()).normalize().equals(publicKey.getQ().normalize()))throw new IllegalArgumentException();
  }catch(Exception ignored){throw new IllegalStateException("Configure as chaves VAPID e o contacto de notificações corretamente.");}
 }
 public boolean enabled(){return encoder!=null;}
 java.net.http.HttpRequest request(String endpoint,String key,String auth,String payload)throws Exception{
  if(encoder==null)throw new IllegalStateException("Notificações indisponíveis.");
  PushSubscriptions.validateEndpoint(endpoint);
  var encoded=encoder.encode(new Notification(endpoint,key,auth,payload.getBytes(java.nio.charset.StandardCharsets.UTF_8),86400));
  var request=java.net.http.HttpRequest.newBuilder(URI.create(endpoint)).timeout(Duration.ofSeconds(8)).POST(java.net.http.HttpRequest.BodyPublishers.ofByteArray(encoded.getBody()));
  encoded.getHeaders().forEach(request::header);
  return request.build();
 }
 public int send(String endpoint,String key,String auth,String payload)throws Exception{
  return client.send(request(endpoint,key,auth,payload),HttpResponse.BodyHandlers.discarding()).statusCode();
 }
}
