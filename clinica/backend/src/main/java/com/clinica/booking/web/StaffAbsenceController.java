package com.clinica.booking.web;
import com.clinica.booking.service.StaffAbsenceService;
import com.clinica.booking.service.StaffAbsenceService.*;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
@RestController @RequestMapping("/api/owner/schedule")
public class StaffAbsenceController {
 private final StaffAbsenceService service; private final com.clinica.booking.service.StaffService staff;
 public StaffAbsenceController(StaffAbsenceService service,com.clinica.booking.service.StaffService staff){this.service=service;this.staff=staff;}
 @GetMapping("/people") public List<Person> people(){return service.people();}
 @GetMapping("/people/{id}/hours") public List<com.clinica.booking.service.StaffService.WeeklyWindow> hours(@PathVariable Long id){return staff.weeklyHours(id);}
 @PutMapping("/people/{id}/hours") @ResponseStatus(HttpStatus.NO_CONTENT) public void saveHours(@PathVariable Long id,@RequestBody List<com.clinica.booking.service.StaffService.WeeklyWindow> windows){staff.saveWeeklyHours(id,windows);}
 @GetMapping("/absences") public List<Entry> list(@RequestParam LocalDate from,@RequestParam LocalDate to){return service.list(from,to);}
 @PostMapping("/absences") @ResponseStatus(HttpStatus.CREATED) public Entry create(@RequestBody Change change){return service.create(change);}
 @DeleteMapping("/absences/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id){service.delete(id);}
}
