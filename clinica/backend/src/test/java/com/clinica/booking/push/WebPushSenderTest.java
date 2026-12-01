package com.clinica.booking.push;
import static org.junit.jupiter.api.Assertions.*;
import java.security.*;
import java.util.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.jce.interfaces.*;
import org.junit.jupiter.api.Test;
public class WebPushSenderTest {
 public static String[] keys()throws Exception{
  Security.addProvider(new BouncyCastleProvider());var generator=KeyPairGenerator.getInstance("EC","BC");generator.initialize(new java.security.spec.ECGenParameterSpec("secp256r1"));var pair=generator.generateKeyPair();
  byte[] scalar=new byte[32],raw=((ECPrivateKey)pair.getPrivate()).getD().toByteArray();System.arraycopy(raw,Math.max(0,raw.length-32),scalar,Math.max(0,32-raw.length),Math.min(raw.length,32));
  var base64=Base64.getUrlEncoder().withoutPadding();return new String[]{base64.encodeToString(((ECPublicKey)pair.getPublic()).getQ().getEncoded(false)),base64.encodeToString(scalar)};
 }
 @Test void encryptsPayloadAndAddsVapidWithModernCrypto()throws Exception{
  String[] vapid=keys(),browser=keys();var sender=new WebPushSender(new PushSettings(true,vapid[0],vapid[1],"mailto:notifications@example.test"));
  var request=sender.request("https://fcm.googleapis.com/fcm/send/test",browser[0],Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[16]),"private-test-content");
  assertEquals("POST",request.method());assertEquals("aes128gcm",request.headers().firstValue("Content-Encoding").orElseThrow());assertTrue(request.headers().firstValue("Authorization").orElseThrow().startsWith("vapid "));assertTrue(request.bodyPublisher().orElseThrow().contentLength()>100);
  assertThrows(RuntimeException.class,()->sender.request("https://127.0.0.1/private",browser[0],"", "test"));
 }
 @Test void disabledNeedsNoKeysButEnabledRejectsInvalidOrMismatchedKeys()throws Exception{
  assertFalse(new WebPushSender(new PushSettings(false,"","","")).enabled());
  assertThrows(IllegalStateException.class,()->new WebPushSender(new PushSettings(true,"","","mailto:test@example.test")));
  var a=keys();var b=keys();assertThrows(IllegalStateException.class,()->new WebPushSender(new PushSettings(true,a[0],b[1],"mailto:test@example.test")));
 }
}
