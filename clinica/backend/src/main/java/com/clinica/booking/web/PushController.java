package com.clinica.booking.web;
import com.clinica.booking.push.PushSubscriptions;
import com.clinica.booking.security.*;
import jakarta.servlet.http.*;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/staff/me/push")
public class PushController {
 private final PushSubscriptions service;private final AuthSettings settings;
 public PushController(PushSubscriptions service,AuthSettings settings){this.service=service;this.settings=settings;}
 private Long id(Authentication auth){return ((EmailAuthService.Identity)auth.getPrincipal()).id();}
 private String device(HttpServletRequest request){return SessionAuthenticationFilter.cookie(request,PushSubscriptions.COOKIE);}
 private void cookie(HttpServletResponse response,String value,Duration duration){response.addHeader("Set-Cookie",ResponseCookie.from(PushSubscriptions.COOKIE,value).httpOnly(true).secure(settings.secureCookies()).sameSite("Strict").path("/").maxAge(duration).build().toString());}
 @GetMapping public Map<String,Object> status(Authentication auth,HttpServletRequest request,HttpServletResponse response){response.setHeader("Cache-Control","no-store");return service.status(id(auth),device(request));}
 @PutMapping public void subscribe(Authentication auth,@RequestBody PushSubscriptions.Subscription body,HttpServletResponse response){String device=service.subscribe(id(auth),body);cookie(response,device,Duration.ofDays(60));}
 @DeleteMapping public void unsubscribe(Authentication auth,HttpServletRequest request,HttpServletResponse response){service.unsubscribe(id(auth),device(request));cookie(response,"",Duration.ZERO);}
}
