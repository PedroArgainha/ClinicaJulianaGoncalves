import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { createStaffBooking, editBooking, getServices, getTeamSlots, type Service, type Slot, type StaffBooking } from '@/lib/api';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const isoDay = (value: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const time = (value: string) => new Date(value).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hour12: false });
const field = 'mt-2 w-full min-w-0 max-w-full border border-neutral-200 bg-white px-3 py-2.5 font-sans text-sm font-normal normal-case tracking-normal text-neutral-600 outline-none transition-colors focus:border-[#93714B] focus:ring-1 focus:ring-[#93714B] disabled:bg-neutral-50 disabled:text-neutral-500 read-only:text-neutral-500';
const label = 'block text-xs font-semibold uppercase tracking-widest text-neutral-400';
const baseButton = 'clinic-btn';

/** Formulário original da Agenda, partilhado com a listagem de Marcações. */
export default function BookingFormDialog({ mode: formMode, booking, initialDate, preferredTime = '', onClose, onSaved }: {
  mode: 'new' | 'edit';
  booking?: StaffBooking;
  initialDate: string;
  preferredTime?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { session, endExpiredSession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(formMode === 'new');
  const readOnly = !editing || busy;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const serviceInitialized = useRef(false);
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [serviceSearch, setServiceSearch] = useState(booking?.treatmentName ?? '');
  const [serviceListOpen, setServiceListOpen] = useState(false);
  const [dateInput, setDateInput] = useState(booking ? isoDay(booking.startsAt) : initialDate);
  const [slotValue, setSlotValue] = useState(booking?.startsAt ?? '');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotLoading, setSlotLoading] = useState(false);
  const [customerName, setCustomerName] = useState(booking?.customerName ?? '');
  const [customerEmail, setCustomerEmail] = useState(booking?.customerEmail ?? '');
  const [customerPhone, setCustomerPhone] = useState(booking?.customerPhone ?? '');
  const [contactError, setContactError] = useState('');
  const [reminder, setReminder] = useState(false);

  useEffect(() => {
    let active = true;
    if (formMode) getServices().then(v => { if (active) setServices(v.filter(s => s.active&&!s.requiresContact)); }).catch(e => toast.error((e as Error).message));
    return () => { active = false; };
  }, [formMode]);

  useEffect(() => {
    if (!formMode || !Number(serviceId) || !dateInput) { setSlots([]); return; }
    let active = true;
    setSlots([]);
    setSlotLoading(true);
    getTeamSlots(Number(serviceId), dateInput, booking?.id).then(v => { if (active) { setSlots(v); if (preferredTime && formMode === 'new') { const match = v.find(s => time(s.startsAt) === preferredTime); if (match) setSlotValue(match.startsAt); } } }).catch(e => { if (active) toast.error((e as Error).message); }).finally(() => { if (active) setSlotLoading(false); });
    return () => { active = false; };
  }, [formMode, serviceId, dateInput, preferredTime, booking?.id]);

  const saveForm = async (confirmed = false) => {
    if (busy || !editing) return;
    if (!session || !serviceId || !dateInput || !slotValue || !customerName.trim()) {
      toast.error('Preencha serviço, horário, data e nome do cliente.'); return;
    }
    if (!customerEmail.trim() && !customerPhone.trim()) {
      setContactError('Indique pelo menos um contacto: telemóvel ou email.');
      return;
    }
    setContactError('');
    if(formMode==='edit'&&!confirmed){setConfirmOpen(true);return;}
    setBusy(true);
    try {
      const payload = { treatmentId: Number(serviceId), startsAt: slotValue, customerName: formMode==='edit'&&booking?booking.customerName:customerName.trim(), customerEmail: customerEmail.trim(), customerPhone: customerPhone.trim(), reminderRequested: reminder };
      if (formMode === 'edit' && booking) await editBooking(session.token, booking.id, payload);
      else await createStaffBooking(session.token, payload);
      toast.success(formMode === 'edit' ? 'Reserva atualizada.' : 'Reserva criada.');
      window.dispatchEvent(new Event('clinica:bookings-changed'));
      onSaved();
    } catch (e) { setConfirmOpen(false); toast.error((e as Error).message); if ((e as {status?: number}).status === 401) endExpiredSession(); } finally { setBusy(false); }
  };


  const serviceForEdit = services.find(s => s.name === booking?.treatmentName);
  useEffect(() => {
    if (formMode === 'edit' && serviceForEdit && !serviceInitialized.current) {
      serviceInitialized.current = true;
      setServiceId(String(serviceForEdit.id));
      setServiceSearch(serviceForEdit.name);
    }
  }, [formMode, serviceForEdit, serviceId]);
  const filteredServices = services.filter(service => service.name.toLocaleLowerCase('pt-PT').includes(serviceSearch.trim().toLocaleLowerCase('pt-PT')));
  const originalSlot = booking && Number(serviceId) === serviceForEdit?.id && dateInput === isoDay(booking.startsAt)
    ? { startsAt: booking.startsAt, label: time(booking.startsAt) } : null;
  const choices = [...slots];
  if (originalSlot && !choices.some(s => s.startsAt === originalSlot.startsAt)) choices.push(originalSlot);

  const canSubmit = Boolean(serviceId && dateInput && slotValue && customerName.trim() && !slotLoading && choices.some(s=>s.startsAt===slotValue));

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white font-sans" onOpenAutoFocus={event=>{event.preventDefault();titleRef.current?.focus({preventScroll:true});}}><DialogHeader><DialogTitle ref={titleRef} tabIndex={-1} className="!font-sans !not-italic outline-none">{formMode === 'edit' ? 'Editar reserva' : 'Nova marcação'}</DialogTitle></DialogHeader>
        <form className="mt-6 space-y-5" onSubmit={e => { e.preventDefault(); void saveForm(); }}>
          <div>
            <label htmlFor="agenda-service" className={label}>Serviço</label>
            <div className="relative">
              <input
                id="agenda-service"
                className={`${field} ${readOnly ? '!bg-neutral-50' : ''}`}
                readOnly={readOnly}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={serviceListOpen}
                aria-controls="agenda-service-options"
                placeholder="Pesquisar serviço"
                value={serviceSearch}
                onClick={() => {if(!readOnly)setServiceListOpen(true);}}
                onKeyDown={event=>{if(readOnly)return;if(event.key==='ArrowDown'){event.preventDefault();setServiceListOpen(true);}else if(event.key==='Escape'){setServiceListOpen(false);}}}
                onBlur={event => {
                  if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setServiceListOpen(false);
                }}
                onChange={event => {
                  if(readOnly)return;
                  setServiceSearch(event.target.value);
                  setServiceId('');
                  setSlotValue('');
                  setServiceListOpen(true);
                }}
              />
              {!readOnly && serviceListOpen && <div id="agenda-service-options" role="listbox" className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto border border-[#D9C9B7] bg-white shadow-lg">
                {filteredServices.length
                  ? filteredServices.map(service => <button
                    key={service.id}
                    type="button"
                    role="option"
                    aria-selected={serviceId === String(service.id)}
                    className="block w-full px-3 py-2 text-left text-sm text-[#211D19] hover:bg-[#F7F3EE]"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => {
                      setServiceId(String(service.id));
                      setServiceSearch(service.name);
                      setSlotValue('');
                      setServiceListOpen(false);
                    }}
                  >{service.name} · {service.durationMinutes} min</button>)
                  : <p className="px-3 py-2 text-sm text-[#88776A]">Nenhum serviço encontrado.</p>}
              </div>}
            </div>
          </div>
          <label className={label}>Data<input className={field} type="date" disabled={readOnly} value={dateInput} onChange={e=>{setDateInput(e.target.value);setSlotValue('');}} required/></label>
          <fieldset className="space-y-2"><legend className={label}>Hora</legend>
            {!editing?<input aria-label="Hora" className={`${field} !bg-neutral-50`} readOnly value={booking ? time(booking.startsAt) : ''}/>:slotLoading?<p role="status" className="text-xs text-[#68615A]">A carregar horários…</p>:!serviceId?<p className="text-xs text-[#68615A]">Selecione um serviço para consultar os horários.</p>:choices.length===0?<p className="text-xs text-[#68615A]">Não existem horários disponíveis nesta data.</p>:<div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="group" aria-label="Horários disponíveis">
              {choices.sort((a,b)=>a.startsAt.localeCompare(b.startsAt)).map(s=><button key={s.startsAt} type="button" disabled={busy} aria-pressed={slotValue===s.startsAt} onClick={()=>setSlotValue(s.startsAt)} className={`border px-1 py-2 text-xs font-medium transition-colors ${slotValue===s.startsAt?'border-[#93714B] bg-[#93714B] text-white':'border-[#DDD5CB] bg-white text-[#4B4742] hover:border-[#93714B] hover:bg-[#F5EFE6]'}`}>{time(s.startsAt)}</button>)}
            </div>}
          </fieldset>
          <label className={label}>Nome do cliente<input className={`${field} ${formMode==='edit'?'!bg-neutral-50':''}`} readOnly={formMode==='edit'} maxLength={120} value={customerName} onChange={e => setCustomerName(e.target.value)} required /></label>
          <div className="space-y-5">
            <label className={label}>Email<input className={`${field} ${formMode === 'edit' ? 'cursor-not-allowed !bg-neutral-50 text-neutral-500' : ''}`} type="email" maxLength={200} value={customerEmail} onChange={e => { setCustomerEmail(e.target.value); if (e.target.value.trim() || customerPhone.trim()) setContactError(''); }} disabled={formMode === 'edit'} aria-invalid={Boolean(contactError)} /></label>
            <label className={label}>Telemóvel<input className={`${field} ${formMode === 'edit' ? 'cursor-not-allowed !bg-neutral-50 text-neutral-500' : ''}`} type="tel" maxLength={40} pattern="[+0-9 ()-]{7,40}" title="Introduza um número de telefone válido." value={customerPhone} onChange={e => { setCustomerPhone(e.target.value); if (e.target.value.trim() || customerEmail.trim()) setContactError(''); }} disabled={formMode === 'edit'} aria-invalid={Boolean(contactError)} /></label>
            {contactError && <p role="alert" className="text-xs text-destructive">{contactError}</p>}
          </div>
          {formMode === 'new' && <label className="flex items-center gap-2 text-sm text-neutral-600"><input type="checkbox" checked={reminder} onChange={e => setReminder(e.target.checked)} /> Pedir lembrete</label>}
          <DialogFooter><button type="button" className={baseButton} onClick={onClose} disabled={busy}>Voltar</button>
            {!editing?<button type="button" className="clinic-btn clinic-btn-primary" onClick={event=>{event.preventDefault();setEditing(true);}}>Editar</button>:<button type="submit" className="clinic-btn !bg-[#93714B] !text-white" disabled={busy || !canSubmit}>{busy ? 'A guardar…' : 'Guardar reserva'}</button>}
          </DialogFooter>
        </form>
      </DialogContent>
      <Dialog open={confirmOpen} onOpenChange={open=>{if(!busy)setConfirmOpen(open);}}>
        <DialogContent className="bg-white" onEscapeKeyDown={event=>{if(busy)event.preventDefault();}} onPointerDownOutside={event=>{if(busy)event.preventDefault();}}>
          <DialogHeader><DialogTitle className="!font-sans !not-italic">Confirmar alterações?</DialogTitle><DialogDescription className="text-[#4B4742]">Os dados da reserva serão alterados. Esta ação não pode ser revertida automaticamente. Pretende confirmar?</DialogDescription></DialogHeader>
          <DialogFooter><button type="button" className="clinic-btn" disabled={busy} onClick={()=>setConfirmOpen(false)}>Voltar à edição</button><button type="button" className="clinic-btn clinic-btn-primary" disabled={busy} onClick={()=>void saveForm(true)}>{busy?'A guardar…':'Confirmar alterações'}</button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>;
}
