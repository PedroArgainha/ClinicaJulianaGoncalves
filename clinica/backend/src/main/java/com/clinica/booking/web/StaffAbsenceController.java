package com.clinica.booking.web;
import com.clinica.booking.service.StaffAbsenceService;
import com.clinica.booking.service.StaffAbsenceService.*;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
@RestController @RequestMapping("/api/owner/schedule")
public class StaffAbsenceController {
 private final StaffAbsenceService service;
 public StaffAbsenceController(StaffAbsenceService service){this.service=service;}
 @GetMapping("/people") public List<Person> people(){return service.people();}
 @GetMapping("/absences") public List<Entry> list(@RequestParam LocalDate from,@RequestParam LocalDate to){return service.list(from,to);}
 @PostMapping("/absences") @ResponseStatus(HttpStatus.CREATED) public Entry create(@RequestBody Change change){return service.create(change);}
 @DeleteMapping("/absences/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id){service.delete(id);}
}
