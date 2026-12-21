package com.clinica.booking.web;
import com.clinica.booking.security.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/auth")
public class AuthController {
 public record LoginRequest(@NotBlank @Email @Size(max=255) String email,@NotBlank @Size(max=200) String password){@Override public String toString(){return "LoginRequest[redacted]";}}
 public record VerifyRequest(@NotBlank @Size(max=64) String challengeId,@Pattern(regexp="[0-9]{6}") @NotNull String code,boolean rememberDevice){@Override public String toString(){return "VerifyRequest[redacted]";}}
 public record ChallengeRequest(@NotBlank @Size(max=64) String challengeId){@Override public String toString(){return "ChallengeRequest[redacted]";}}
 public record RecoveryRequest(@NotBlank @Email @Size(max=255) String email){}
 public record PasswordRequest(@NotBlank @Size(max=64) String token,@NotBlank @Size(min=12,max=72) String password,boolean invitation){@Override public String toString(){return "PasswordRequest[redacted]";}}
 private final com.clinica.booking.push.PushSubscriptions push;
 private final EmailAuthService auth;private final AuthSettings settings;
 public AuthController(EmailAuthService auth,AuthSettings settings,com.clinica.booking.push.PushSubscriptions push){this.auth=auth;this.settings=settings;this.push=push;}
 @GetMapping("/csrf") public Map<String,String> csrf(CsrfToken token,HttpServletResponse res){res.setHeader("Cache-Control","no-store");return Map.of("token",token.getToken());}
 private EmailAuthService.Identity identity(Authentication a){return (EmailAuthService.Identity)a.getPrincipal();}
 private String ip(HttpServletRequest req){return req.getRemoteAddr();}
 private void cookie(HttpServletResponse res,String name,String value,Duration lifetime){res.addHeader("Set-Cookie",ResponseCookie.from(name,value).httpOnly(true).secure(settings.secureCookies()).sameSite("Strict").path("/").maxAge(lifetime).build().toString());}
 private Object result(EmailAuthService.Login result,HttpServletResponse res){res.setHeader("Cache-Control","no-store");if(result.account()==null)return Map.of("challengeId",result.challengeId());cookie(res,"CLINICA_SESSION",result.sessionToken(),Duration.ofHours(12));if(result.trustedToken()!=null)cookie(res,"CLINICA_TRUST",result.trustedToken(),Duration.ofDays(60));return Map.of("account",result.account());}
 @PostMapping("/login") public Object login(@Valid @RequestBody LoginRequest body,HttpServletRequest req,HttpServletResponse res){return result(auth.login(body.email(),body.password(),SessionAuthenticationFilter.cookie(req,"CLINICA_TRUST"),ip(req)),res);}
 @PostMapping("/verify") public Object verify(@Valid @RequestBody VerifyRequest body,HttpServletRequest req,HttpServletResponse res){var login=auth.verify(body.challengeId(),body.code(),body.rememberDevice(),ip(req));if(!body.rememberDevice())cookie(res,"CLINICA_TRUST","",Duration.ZERO);return result(login,res);}
 @PostMapping("/resend") public void resend(@Valid @RequestBody ChallengeRequest body,HttpServletRequest req){auth.resend(body.challengeId(),ip(req));}
 @GetMapping("/me") public EmailAuthService.Account me(Authentication a,HttpServletResponse res){res.setHeader("Cache-Control","no-store");return auth.me(identity(a));}
 @PostMapping("/logout")
 public void logout(@RequestParam(defaultValue="false") boolean keepTrustedDevice,HttpServletRequest req,HttpServletResponse res){
  push.logoutDevice(SessionAuthenticationFilter.cookie(req,com.clinica.booking.push.PushSubscriptions.COOKIE));
  cookie(res,com.clinica.booking.push.PushSubscriptions.COOKIE,"",Duration.ZERO);
  String trusted=keepTrustedDevice?null:SessionAuthenticationFilter.cookie(req,"CLINICA_TRUST");
  auth.logout(SessionAuthenticationFilter.cookie(req,"CLINICA_SESSION"),trusted);
  cookie(res,"CLINICA_SESSION","",Duration.ZERO);
  if(!keepTrustedDevice)cookie(res,"CLINICA_TRUST","",Duration.ZERO);
 }
 @PostMapping("/step-up") public Map<String,String> stepUp(Authentication a,HttpServletRequest req){return Map.of("challengeId",auth.stepUp(identity(a),ip(req)));}
 @PostMapping("/step-up/verify") public void verifyStep(Authentication a,@Valid @RequestBody VerifyRequest body){auth.verifyStepUp(identity(a),body.challengeId(),body.code());}
 @PostMapping("/recover") public Map<String,String> recover(@Valid @RequestBody RecoveryRequest body,HttpServletRequest req){auth.requestRecovery(body.email(),ip(req));return Map.of("message","Se existir uma conta ativa com esse email, receberá instruções para recuperar o acesso.");}
 @PostMapping("/set-password") public void password(@Valid @RequestBody PasswordRequest body,HttpServletRequest req,HttpServletResponse res){auth.setPassword(body.token(),body.password(),body.invitation(),ip(req));cookie(res,"CLINICA_SESSION","",Duration.ZERO);cookie(res,"CLINICA_TRUST","",Duration.ZERO);}
 @PostMapping("/revoke-all") public void revokeAll(Authentication a,HttpServletResponse res){auth.requireFresh(identity(a));auth.revoke(identity(a).id());cookie(res,"CLINICA_SESSION","",Duration.ZERO);cookie(res,"CLINICA_TRUST","",Duration.ZERO);}
}
