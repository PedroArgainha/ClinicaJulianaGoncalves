package com.clinica.booking.service;
import com.clinica.booking.config.AppProperties;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.SimpleMailMessage;
import com.clinica.booking.web.ApiException;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
@Service
public class SecurityMailService {
 private static final Logger log=LoggerFactory.getLogger(SecurityMailService.class);
 private final ObjectProvider<JavaMailSender> sender;private final AppProperties props;
 public SecurityMailService(ObjectProvider<JavaMailSender> sender,AppProperties props){this.sender=sender;this.props=props;}
 @org.springframework.scheduling.annotation.Async
 public void queueRecovery(String email,String url){
  try{sendLink(email,url,false);}catch(ApiException e){/* O envio já registou a falha sem dados pessoais. */}
 }
 public void sendCode(String email,String code){send(email,"Código de acesso — "+props.clinicName(),"O seu código é: "+code+"\nÉ válido durante 5 minutos e só pode ser usado uma vez. Não o partilhe. Se não tentou entrar, altere a sua palavra-passe.");}
 public void sendLink(String email,String url,boolean invitation){send(email,invitation?"Convite para o backoffice":"Recuperar acesso ao backoffice",(invitation?"Foi convidada para o backoffice. Defina a sua palavra-passe através deste endereço (válido durante 24 horas):\n":"Para definir uma nova palavra-passe, use este endereço (válido durante 30 minutos):\n")+url+"\nSe não reconhece este pedido, ignore esta mensagem.");}
 private void send(String email,String subject,String body){var mail=sender.getIfAvailable();if(mail==null)throw unavailable();try{var message=new SimpleMailMessage();message.setFrom(props.mailFrom());message.setTo(email);message.setSubject(subject);message.setText(body);mail.send(message);}catch(Exception e){throw unavailable();}}
 private ApiException unavailable(){
  log.warn("Não foi possível enviar um email de segurança. Verifique o serviço SMTP.");
  return new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Não foi possível enviar o email de segurança. Tente novamente mais tarde.");
 }
}
