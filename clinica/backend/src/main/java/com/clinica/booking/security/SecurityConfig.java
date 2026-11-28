package com.clinica.booking.security;
import com.clinica.booking.repo.StaffRepository;
import org.springframework.context.annotation.*;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
@Configuration @EnableConfigurationProperties(AuthSettings.class)
public class SecurityConfig {
 @Bean SecurityFilterChain filterChain(HttpSecurity http,StaffRepository staff,EmailAuthService auth,AuthSettings settings,org.springframework.beans.factory.ObjectProvider<LocalDevelopmentAccess> local)throws Exception{
  var csrf=new CookieCsrfTokenRepository();csrf.setCookieName("CLINICA_CSRF");csrf.setCookieCustomizer(c->c.httpOnly(true).secure(settings.secureCookies()).sameSite("Strict").path("/"));
  http.cors(Customizer.withDefaults()).csrf(c->c.csrfTokenRepository(csrf))
   .sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
   .requestCache(c->c.disable())
   .headers(h->h.referrerPolicy(r->r.policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
   .authorizeHttpRequests(a->a
    .requestMatchers(HttpMethod.GET,"/api/auth/csrf").permitAll()
    .requestMatchers(HttpMethod.POST,"/api/auth/login","/api/auth/verify","/api/auth/resend","/api/auth/recover","/api/auth/set-password","/api/auth/logout").permitAll()
    .requestMatchers("/api/auth/**").authenticated()
    .requestMatchers(HttpMethod.GET,"/api/services","/api/services/**","/api/categories","/api/campaigns","/api/images/**").permitAll()
    .requestMatchers(HttpMethod.POST,"/api/bookings").permitAll()
    .requestMatchers("/api/owner/**").hasRole("OWNER")
    .requestMatchers("/api/staff/**").authenticated().anyRequest().denyAll())
   .exceptionHandling(e->e.accessDeniedHandler((req,res,cause)->{res.setStatus(403);res.setCharacterEncoding("UTF-8");res.setContentType("application/json");boolean csrfError=cause instanceof org.springframework.security.web.csrf.CsrfException;res.getWriter().write(csrfError?"{\"code\":\"CSRF_INVALID\",\"message\":\"Atualize a ligação segura e tente novamente.\"}":"{\"code\":\"ACCESS_DENIED\",\"message\":\"Não tem permissão para esta operação.\"}");}).authenticationEntryPoint((req,res,cause)->{res.setStatus(401);res.setCharacterEncoding("UTF-8");res.setContentType("application/json");res.getWriter().write("{\"message\":\"Inicie sessão para continuar.\"}");}))
   .addFilterBefore(new SessionAuthenticationFilter(auth,staff,local.getIfAvailable()),AnonymousAuthenticationFilter.class);
  return http.build();
 }
 @Bean PasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder();}
}
