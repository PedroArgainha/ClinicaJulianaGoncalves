package com.clinica.booking.domain;
import jakarta.persistence.*;
import java.time.*;
@Entity @Table(name="staff_absences")
public class StaffAbsence {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="staff_id") private Staff staff;
 @Column(name="absence_date",nullable=false) private LocalDate date;
 @Column(name="start_time",nullable=false) private LocalTime start;
 @Column(name="end_time",nullable=false) private LocalTime end;
 public StaffAbsence(){}
 public StaffAbsence(Staff staff,LocalDate date,LocalTime start,LocalTime end){this.staff=staff;this.date=date;this.start=start;this.end=end;}
 public Long getId(){return id;} public Staff getStaff(){return staff;}
 public LocalDate getDate(){return date;} public LocalTime getStart(){return start;} public LocalTime getEnd(){return end;}
}
