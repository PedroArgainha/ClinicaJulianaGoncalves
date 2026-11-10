package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;

/** Calcula disponibilidade global sem persistir uma atribuição de profissional. */
@Service
public class SlotService {
    public record Slot(Instant startsAt, String label) {}
    public record Day(LocalDate date, int free) {}
    private record Task(Instant from, Instant to, Set<Long> qualified) {}

    private final AvailabilityRepository availability;
    private final BookingRepository bookings;
    private final AppProperties props;

    public SlotService(AvailabilityRepository availability, BookingRepository bookings, AppProperties props) {
        this.availability=availability;this.bookings=bookings;this.props=props;
    }

    public List<Slot> freeSlots(Treatment treatment, LocalDate date) {
        if(date.getDayOfWeek()==DayOfWeek.SUNDAY)return List.of();
        ZoneId zone=props.zone();
        Instant startDay=date.atStartOfDay(zone).toInstant();
        Instant endDay=date.plusDays(1).atStartOfDay(zone).toInstant();
        List<Booking> busy=bookings.findGlobalOverlapping(BookingStatus.CONFIRMED,startDay,endDay);
        List<Task> occupied=new ArrayList<>();
        for(Booking b:busy)occupied.add(new Task(b.getStartsAt(),b.getEndsAt(),ids(b.getTreatment())));
        int duration=treatment.getDurationMinutes();
        int step=Math.max(5,props.slotStepMinutes());
        Instant earliest=Instant.now().plus(Duration.ofHours(props.minNoticeHours()));
        TreeMap<Instant,Slot> slots=new TreeMap<>();
        for(Staff person:treatment.getQualifiedStaff()){
            if(!person.isActive())continue;
            for(Availability w:availability.findByStaffIdAndDayOfWeek(person.getId(),date.getDayOfWeek().getValue())){
                int from=minutes(w.getStartTime());int to=minutes(w.getEndTime());
                for(int m=from;m+duration<=to;m+=step){
                    ZonedDateTime local=date.atStartOfDay(zone).plusMinutes(m);
                    Instant begins=local.toInstant();Instant ends=begins.plus(Duration.ofMinutes(duration));
                    if(begins.isBefore(earliest))continue;
                    Task candidate=new Task(begins,ends,ids(treatment));
                    if(canSchedule(date,occupied,candidate))slots.put(begins,new Slot(begins,local.toLocalTime().toString()));
                }
            }
        }
        return new ArrayList<>(slots.values());
    }

    private boolean canSchedule(LocalDate date,List<Task> occupied,Task candidate){
        List<Task> tasks=new ArrayList<>(occupied);tasks.add(candidate);
        List<Task> feasible=new ArrayList<>();
        List<List<Long>> options=new ArrayList<>();
        for(Task task:tasks){
            LocalDate local=task.from.atZone(props.zone()).toLocalDate();
            if(!local.equals(date))continue;
            List<Long> members=new ArrayList<>();
            for(Long id:task.qualified){
                for(Availability w:availability.findByStaffIdAndDayOfWeek(id,date.getDayOfWeek().getValue())){
                    Instant wStart=ZonedDateTime.of(date,w.getStartTime(),props.zone()).toInstant();
                    Instant wEnd=ZonedDateTime.of(date,w.getEndTime(),props.zone()).toInstant();
                    if(!task.from.isBefore(wStart) && !task.to.isAfter(wEnd)) {members.add(id);break;}
                }
            }
            if(members.isEmpty())return false;
            feasible.add(task);options.add(members);
        }
        List<Integer> order=new ArrayList<>();for(int i=0;i<feasible.size();i++)order.add(i);
        order.sort(Comparator.comparingInt(i->options.get(i).size()));
        return assign(0,order,feasible,options,new HashMap<>());
    }

    /** Backtracking de emparelhamento de tarefas por intervalos completos, sem gravar responsáveis. */
    private static boolean assign(int index,List<Integer> order,List<Task> tasks,List<List<Long>> options,Map<Long,List<Task>> taken){
        if(index==order.size())return true;
        int i=order.get(index);Task task=tasks.get(i);
        for(Long id:options.get(i)){
            List<Task> existing=taken.computeIfAbsent(id,k->new ArrayList<>());
            boolean collision=existing.stream().anyMatch(x->x.from.isBefore(task.to)&&x.to.isAfter(task.from));
            if(collision)continue;
            existing.add(task);
            if(assign(index+1,order,tasks,options,taken))return true;
            existing.remove(existing.size()-1);
        }
        return false;
    }

    public List<Day> freeDays(Treatment treatment,LocalDate from,int days){
        int n=Math.min(Math.max(days,1),60);List<Day> result=new ArrayList<>();
        for(int i=0;i<n;i++){LocalDate d=from.plusDays(i);result.add(new Day(d,freeSlots(treatment,d).size()));}
        return result;
    }
    private static Set<Long> ids(Treatment t){Set<Long> ids=new HashSet<>();for(Staff s:t.getQualifiedStaff())if(s.isActive())ids.add(s.getId());return ids;}
    private static int minutes(LocalTime time){return time.getHour()*60+time.getMinute();}
}
