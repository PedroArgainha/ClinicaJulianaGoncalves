import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { createBooking, editBooking, getServices, getSlots, type Service, type Slot, type StaffBooking } from '@/lib/api';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const isoDay = (value: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const time = (value: string) => new Date(value).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hour12: false });
const field = 'clinic-control w-full';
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
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const serviceInitialized = useRef(false);
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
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
    if (formMode) getServices().then(v => { if (active) setServices(v.filter(s => s.active)); }).catch(e => toast.error((e as Error).message));
    return () => { active = false; };
  }, [formMode]);

  useEffect(() => {
    if (!formMode || !Number(serviceId) || !dateInput) { setSlots([]); return; }
    let active = true;
    setSlotLoading(true);
    getSlots(Number(serviceId), dateInput).then(v => { if (active) { setSlots(v); if (preferredTime && formMode === 'new') { const match = v.find(s => time(s.startsAt) === preferredTime); if (match) setSlotValue(match.startsAt); } } }).catch(e => { if (active) toast.error((e as Error).message); }).finally(() => { if (active) setSlotLoading(false); });
    return () => { active = false; };
  }, [formMode, serviceId, dateInput, preferredTime]);

  const saveForm = async () => {
    if (!session || !serviceId || !dateInput || !slotValue || !customerName.trim()) {
      toast.error('Preencha serviço, horário, data e nome do cliente.'); return;
    }
    if (!customerEmail.trim() && !customerPhone.trim()) {
      setContactError('Indique pelo menos um contacto: telemóvel ou email.');
      return;
    }
    setContactError('');
    setBusy(true);
    try {
      const payload = { treatmentId: Number(serviceId), startsAt: slotValue, customerName: customerName.trim(), customerEmail: customerEmail.trim(), customerPhone: customerPhone.trim(), reminderRequested: reminder };
      if (formMode === 'edit' && booking) await editBooking(session.token, booking.id, payload);
      else await createBooking(payload);
      toast.success(formMode === 'edit' ? 'Reserva atualizada.' : 'Reserva criada.');
      window.dispatchEvent(new Event('clinica:bookings-changed'));
      onSaved();
    } catch (e) { toast.error((e as Error).message); if ((e as {status?: number}).status === 401) signOut(); } finally { setBusy(false); }
  };

  const canSubmit = Boolean(serviceId && slotValue && customerName.trim());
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

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white"><DialogHeader><DialogTitle className="!font-sans !not-italic">{formMode === 'edit' ? 'Editar reserva' : 'Nova marcação'}</DialogTitle></DialogHeader>
        <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); void saveForm(); }}>
          <div className="space-y-1">
            <label htmlFor="agenda-service" className="block text-xs text-[#795a37]">Serviço</label>
            <div className="relative">
              <input
                id="agenda-service"
                className={field}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={serviceListOpen}
                aria-controls="agenda-service-options"
                placeholder="Pesquisar serviço"
                value={serviceSearch}
                onFocus={() => setServiceListOpen(true)}
                onBlur={event => {
                  if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setServiceListOpen(false);
                }}
                onChange={event => {
                  setServiceSearch(event.target.value);
                  setServiceId('');
                  setSlotValue('');
                  setServiceListOpen(true);
                }}
              />
              {serviceListOpen && <div id="agenda-service-options" role="listbox" className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto border border-[#D9C9B7] bg-white shadow-lg">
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
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-[#795a37]">Data<input className={field} type="date" value={dateInput} onChange={e => { setDateInput(e.target.value); setSlotValue(''); }} required /></label>
            <label className="block text-xs text-[#795a37]">Hora<select className={field} value={slotValue} onChange={e => setSlotValue(e.target.value)} required disabled={!serviceId || slotLoading}>
              <option value="">{slotLoading ? 'A carregar…' : 'Escolher hora'}</option>
              {choices.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map(s => <option key={s.startsAt} value={s.startsAt}>{time(s.startsAt)}</option>)}
            </select></label>
          </div>
          <label className="block text-xs text-[#795a37]">Nome do cliente<input className={field} maxLength={120} value={customerName} onChange={e => setCustomerName(e.target.value)} required /></label>
          <fieldset className="space-y-2" aria-describedby="agenda-contact-requirement">
            <legend className="text-xs text-[#795a37]">Contacto do cliente <span aria-hidden="true">*</span></legend>
            <p id="agenda-contact-requirement" className="text-xs text-[#88776A]">Preencha pelo menos um: telemóvel ou email.</p>
            <label className="block text-xs text-[#795a37]">Email<input className={`${field} ${formMode === 'edit' ? 'cursor-not-allowed bg-neutral-100 text-neutral-500' : ''}`} type="email" maxLength={200} value={customerEmail} onChange={e => { setCustomerEmail(e.target.value); if (e.target.value.trim() || customerPhone.trim()) setContactError(''); }} disabled={formMode === 'edit'} aria-invalid={Boolean(contactError)} /></label>
            <label className="block text-xs text-[#795a37]">Telemóvel<input className={`${field} ${formMode === 'edit' ? 'cursor-not-allowed bg-neutral-100 text-neutral-500' : ''}`} type="tel" maxLength={40} pattern="[+0-9 ()-]{7,40}" title="Introduza um número de telefone válido." value={customerPhone} onChange={e => { setCustomerPhone(e.target.value); if (e.target.value.trim() || customerEmail.trim()) setContactError(''); }} disabled={formMode === 'edit'} aria-invalid={Boolean(contactError)} /></label>
            {contactError && <p role="alert" className="text-xs text-red-700">{contactError}</p>}
          </fieldset>
          {formMode === 'new' && <label className="flex items-center gap-2 text-sm text-[#795a37]"><input type="checkbox" checked={reminder} onChange={e => setReminder(e.target.checked)} /> Pedir lembrete</label>}
          <DialogFooter><button type="button" className={baseButton} onClick={onClose} disabled={busy}>Voltar</button>
            <button type="submit" className="clinic-btn !bg-[#93714B] !text-white" disabled={busy || !canSubmit}>{busy ? 'A guardar…' : 'Guardar reserva'}</button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>;
}
