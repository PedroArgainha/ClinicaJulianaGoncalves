package com.clinica.booking.service;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.web.ApiException;
import java.time.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class StaffAbsenceService {
 public record Person(Long id,String name){}
 public record Entry(Long id,Long staffId,String staffName,LocalDate date,LocalTime start,LocalTime end){}
 public record Change(Long staffId,LocalDate date,LocalTime start,LocalTime end){}
 private final StaffRepository staff; private final StaffAbsenceRepository absences; private final SlotService slots;
 public StaffAbsenceService(StaffRepository staff,StaffAbsenceRepository absences,SlotService slots){this.staff=staff;this.absences=absences;this.slots=slots;}
 @Transactional(readOnly=true) public List<Person> people(){return staff.findAllByOrderByNameAsc().stream().filter(Staff::isActive).map(s->new Person(s.getId(),s.getName())).toList();}
 @Transactional(readOnly=true) public List<Entry> list(LocalDate from,LocalDate to){
  if(from==null||to==null||from.isAfter(to)||from.plusDays(365).isBefore(to))throw new ApiException(HttpStatus.BAD_REQUEST,"Intervalo de datas inválido.");
  return absences.findByDateBetweenOrderByDateAscStartAsc(from,to).stream().map(this::entry).toList();
 }
 @Transactional public Entry create(Change change){
  if(change==null||change.staffId()==null||change.date()==null||change.start()==null||change.end()==null||!change.start().isBefore(change.end())||change.start().getSecond()!=0||change.end().getSecond()!=0)
   throw new ApiException(HttpStatus.BAD_REQUEST,"Indique colaboradora, data e horas válidas.");
  staff.lockAllForBooking();
  var person=staff.findById(change.staffId()).filter(Staff::isActive).orElseThrow(()->new ApiException(HttpStatus.BAD_REQUEST,"Colaboradora indisponível."));
  boolean overlaps=absences.findByDate(change.date()).stream().anyMatch(a->a.getStaff().getId().equals(person.getId())&&a.getStart().isBefore(change.end())&&a.getEnd().isAfter(change.start()));
  if(overlaps)throw new ApiException(HttpStatus.CONFLICT,"Já existe uma ausência desta colaboradora nesse horário.");
  var saved=absences.saveAndFlush(new StaffAbsence(person,change.date(),change.start(),change.end()));
  if(!slots.confirmedBookingsFit(change.date()))throw new ApiException(HttpStatus.CONFLICT,"Esta ausência deixa marcações confirmadas sem capacidade. Altere essas marcações antes de guardar.");
  return entry(saved);
 }
 @Transactional public void delete(Long id){staff.lockAllForBooking();if(!absences.existsById(id))throw new ApiException(HttpStatus.NOT_FOUND,"Ausência não encontrada.");absences.deleteById(id);}
 private Entry entry(StaffAbsence a){return new Entry(a.getId(),a.getStaff().getId(),a.getStaff().getName(),a.getDate(),a.getStart(),a.getEnd());}
}
