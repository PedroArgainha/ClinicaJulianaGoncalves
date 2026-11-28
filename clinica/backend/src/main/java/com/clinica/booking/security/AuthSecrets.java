package com.clinica.booking.security;
import com.clinica.booking.config.AppProperties;
import java.security.*;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Component;
@Component
public class AuthSecrets {
 private final SecureRandom random=new SecureRandom();
 private final byte[] key;
 public AuthSecrets(AppProperties props){key=props.jwtSecret().getBytes(StandardCharsets.UTF_8);if(key.length<32)throw new IllegalStateException("JWT_SECRET deve ter pelo menos 32 caracteres aleatórios.");}
 public String token(){byte[] b=new byte[32];random.nextBytes(b);return Base64.getUrlEncoder().withoutPadding().encodeToString(b);}
 public String code(){return "%06d".formatted(random.nextInt(1_000_000));}
 public String hash(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(GeneralSecurityException e){throw new IllegalStateException(e);}}
 public String codeHash(String token,String code){try{Mac m=Mac.getInstance("HmacSHA256");m.init(new SecretKeySpec(key,"HmacSHA256"));return HexFormat.of().formatHex(m.doFinal((token+":"+code).getBytes(StandardCharsets.UTF_8)));}catch(GeneralSecurityException e){throw new IllegalStateException(e);}}
 public boolean matches(String a,String b){return a!=null&&b!=null&&MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8),b.getBytes(StandardCharsets.UTF_8));}
}
