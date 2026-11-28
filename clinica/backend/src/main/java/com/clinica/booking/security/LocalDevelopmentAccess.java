package com.clinica.booking.security;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Role;
import com.clinica.booking.repo.StaffRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.time.Clock;
import java.util.Set;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Apenas para testes manuais na máquina local. Nunca é registado em produção. */
@Component
@Profile("dev & !prod & !production")
@ConditionalOnProperty(name="app.auth.local-access",havingValue="true")
public class LocalDevelopmentAccess {
 private final StaffRepository staff;
 private final AppProperties properties;
 private final Clock clock;
 private static final Set<String> HOSTS=Set.of("localhost","127.0.0.1","::1","[::1]");
 public LocalDevelopmentAccess(StaffRepository staff,AppProperties properties,Clock clock,Environment environment,AuthSettings settings){
  this.staff=staff;this.properties=properties;this.clock=clock;
  if(!"127.0.0.1".equals(environment.getProperty("server.address"))||settings.secureCookies())
   throw new IllegalStateException("O acesso local sem login exige o perfil dev, server.address=127.0.0.1 e cookies locais.");
 }
 public EmailAuthService.Identity identity(HttpServletRequest request){
  if(!HOSTS.contains(request.getRemoteAddr())||!HOSTS.contains(request.getServerName()))return null;
  String origin=request.getHeader("Origin");
  if(origin!=null){try{if(!HOSTS.contains(URI.create(origin).getHost()))return null;}catch(IllegalArgumentException e){return null;}}
  var configured=staff.findByEmailIgnoreCase(properties.ownerEmail())
   .filter(s->s.getRole()==Role.OWNER&&s.isActive()&&!s.isInvitationPending());
  if(configured.isPresent())return new EmailAuthService.Identity(configured.get().getId(),"local-development",clock.instant());
  // Uma base dev já existente pode ter um email diferente do seed atual.
  // Só escolher automaticamente quando há exatamente uma proprietária ativa.
  var owners=staff.findAllByOrderByNameAsc().stream()
   .filter(s->s.getRole()==Role.OWNER&&s.isActive()&&!s.isInvitationPending()).toList();
  return owners.size()==1?new EmailAuthService.Identity(owners.get(0).getId(),"local-development",clock.instant()):null;
 }
}
