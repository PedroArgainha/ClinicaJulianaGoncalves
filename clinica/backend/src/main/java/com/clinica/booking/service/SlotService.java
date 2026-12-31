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
    public record SlotAvailability(Instant startsAt, String label, boolean available, String reason) {}
    public record Day(LocalDate date, int free) {}
    private record Task(Instant from, Instant to, Set<Long> qualified) {}
    private record StaffDay(Long id, int day) {}

    private final StaffAbsenceRepository absences;
    private final AvailabilityRepository availability;
    private final BookingRepository bookings;
    private final AppProperties props;
    private final ClinicScheduleService clinicSchedule;

    public SlotService(AvailabilityRepository availability, BookingRepository bookings, AppProperties props, ClinicScheduleService clinicSchedule, StaffAbsenceRepository absences) {
        this.absences=absences;
        this.availability=availability;this.bookings=bookings;this.props=props;this.clinicSchedule=clinicSchedule;
    }

    public List<Slot> freeSlots(Treatment treatment, LocalDate date) {
        return free(slotAvailability(treatment,date));
    }

    /** Vagas para a equipa: inclui a pausa de almoço. Ao editar, a própria reserva não ocupa a sua vaga. */
    public List<Slot> teamSlots(Treatment treatment, LocalDate date, Long excludeBookingId) {
        return free(slotAvailability(treatment,date,excludeBookingId,true,new HashMap<>()));
    }

    private static List<Slot> free(List<SlotAvailability> slots) {
        return slots.stream().filter(SlotAvailability::available).map(s->new Slot(s.startsAt(),s.label())).toList();
    }

    public List<SlotAvailability> slotAvailability(Treatment treatment, LocalDate date) {
        return slotAvailability(treatment,date,null,false,new HashMap<>());
    }

    /** Cache local ao cálculo: nunca reutiliza disponibilidade entre pedidos. */
    private List<Availability> staffWindows(Map<StaffDay,List<Availability>> cache,Long id,LocalDate date) {
        StaffDay key=new StaffDay(id,date.getDayOfWeek().getValue());
        return cache.computeIfAbsent(key,k->availability.findByStaffIdAndDayOfWeek(k.id(),k.day()));
    }

    private List<SlotAvailability> slotAvailability(Treatment treatment, LocalDate date, Long excludeBookingId, boolean team,
            Map<StaffDay,List<Availability>> staffWindows) {
        if(!treatment.isOnlineBookable())return List.of();
        List<ClinicScheduleService.TimeWindow> clinicWindows = team ? clinicSchedule.effectiveWindows(date) : clinicSchedule.customerWindows(date);
        if (clinicWindows.isEmpty()) return List.of();
        List<StaffAbsence> absent=absences.findByDate(date);
        ZoneId zone=props.zone();
        Instant startDay=date.atStartOfDay(zone).toInstant();
        Instant endDay=date.plusDays(1).atStartOfDay(zone).toInstant();
        List<Booking> busy=bookings.findGlobalOverlapping(BookingStatus.CONFIRMED,startDay,endDay);
        List<Task> occupied=new ArrayList<>();
        for(Booking b:busy) {
            if (excludeBookingId != null && excludeBookingId.equals(b.getId())) continue;
            // Um serviço sem equipa só colide com ele próprio e não tira vagas aos restantes.
            if (treatment.isWithoutStaff() ? !b.getTreatment().getId().equals(treatment.getId()) : b.getTreatment().isWithoutStaff()) continue;
            occupied.add(new Task(b.getStartsAt(),b.getEndsAt(),ids(b.getTreatment())));
        }
        int duration=treatment.getDurationMinutes();
        int step=Math.max(5,props.slotStepMinutes());
        Instant earliest=Instant.now().plus(Duration.ofHours(props.minNoticeHours()));
        TreeMap<Instant,SlotAvailability> slots=new TreeMap<>();
        Set<Long> qualified=ids(treatment);
        List<List<Availability>> schedules=new ArrayList<>();
        if(treatment.isWithoutStaff())schedules.add(List.of(new Availability(null,date.getDayOfWeek().getValue(),LocalTime.MIN,LocalTime.of(23,59))));
        else for(Staff person:treatment.getQualifiedStaff())if(person.isActive())schedules.add(staffWindows(staffWindows,person.getId(),date));
        for(List<Availability> schedule:schedules){
            for(Availability w:schedule){
                for (ClinicScheduleService.TimeWindow clinicWindow : clinicWindows) {
                    int from=Math.max(minutes(w.getStartTime()), minutes(LocalTime.parse(clinicWindow.start())));
                    int to=Math.min(minutes(w.getEndTime()), minutes(LocalTime.parse(clinicWindow.end())));
                    for(int m=from;m+duration<=to;m+=step){
                        ZonedDateTime local=date.atStartOfDay(zone).plusMinutes(m);
                        Instant begins=local.toInstant();Instant ends=begins.plus(Duration.ofMinutes(duration));
                        if(slots.containsKey(begins))continue;
                        boolean tooEarly=begins.isBefore(earliest);
                        Task candidate=new Task(begins,ends,qualified);
                        boolean available=!tooEarly && (treatment.isWithoutStaff()
                                ? occupied.stream().noneMatch(x->x.from.isBefore(ends)&&x.to.isAfter(begins))
                                : canSchedule(date,occupied,candidate,staffWindows,absent));
                        slots.put(begins,new SlotAvailability(begins,local.toLocalTime().toString(),available,
                                available?null:tooEarly?"UNAVAILABLE":"BUSY"));
                    }
                }
            }
        }
        return new ArrayList<>(slots.values());
    }

    private boolean canSchedule(LocalDate date,List<Task> occupied,Task candidate,Map<StaffDay,List<Availability>> staffWindows,List<StaffAbsence> absent){
        // Só o grupo ligado por sobreposições afeta a vaga pedida. Uma reserva antiga
        // sem capacidade após remover um acesso não deve bloquear outras horas do dia.
        List<Task> tasks=new ArrayList<>();tasks.add(candidate);
        List<Task> remaining=new ArrayList<>(occupied);
        boolean changed;
        do {
            changed=false;
            for(var iterator=remaining.iterator();iterator.hasNext();) {
                Task task=iterator.next();
                if(tasks.stream().anyMatch(x->x.from.isBefore(task.to)&&x.to.isAfter(task.from))) {
                    tasks.add(task);iterator.remove();changed=true;
                }
            }
        } while(changed);
        List<Task> feasible=new ArrayList<>();
        List<List<Long>> options=new ArrayList<>();
        for(Task task:tasks){
            LocalDate local=task.from.atZone(props.zone()).toLocalDate();
            if(!local.equals(date))continue;
            List<Long> members=new ArrayList<>();
            for(Long id:task.qualified){
                if(absent.stream().anyMatch(a->a.getStaff().getId().equals(id) && task.from.isBefore(date.atTime(a.getEnd()).atZone(props.zone()).toInstant()) && task.to.isAfter(date.atTime(a.getStart()).atZone(props.zone()).toInstant())))continue;
                for(Availability w:staffWindows(staffWindows,id,date)){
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

    /** Verifica a capacidade de todas as reservas existentes, sem lhes atribuir profissionais. */
    public boolean confirmedBookingsFit(LocalDate date) {
        var busy=bookings.findGlobalOverlapping(BookingStatus.CONFIRMED,date.atStartOfDay(props.zone()).toInstant(),date.plusDays(1).atStartOfDay(props.zone()).toInstant());
        var tasks=busy.stream().filter(b->!b.getTreatment().isWithoutStaff()).map(b->new Task(b.getStartsAt(),b.getEndsAt(),ids(b.getTreatment()))).toList();
        var absent=absences.findByDate(date);
        Map<StaffDay,List<Availability>> cache=new HashMap<>();
        for(Task task:tasks) {
            var others=new ArrayList<>(tasks);others.remove(task);
            if(!canSchedule(date,others,task,cache,absent))return false;
        }
        return true;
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
        Map<StaffDay,List<Availability>> staffWindows=new HashMap<>();
        for(int i=0;i<n;i++){
            LocalDate d=from.plusDays(i);
            int count=(int)slotAvailability(treatment,d,null,false,staffWindows).stream().filter(SlotAvailability::available).count();
            result.add(new Day(d,count));
        }
        return result;
    }
    private static Set<Long> ids(Treatment t){Set<Long> ids=new HashSet<>();for(Staff s:t.getQualifiedStaff())if(s.isActive())ids.add(s.getId());return ids;}
    private static int minutes(LocalTime time){return time.getHour()*60+time.getMinute();}
}
