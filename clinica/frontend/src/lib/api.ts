import {requestSecurityCheck} from './security-check';
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Category = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
};

export type Service = {
  navigationCategory?: string | null;
  subcategory?: string | null;
  requiresContact?: boolean;
  /** Não ocupa a equipa: basta a clínica estar aberta. */
  withoutStaff?: boolean;
  id: number;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  /** Só na área de gestão: o catálogo público não expõe a equipa. */
  staffIds?: number[];
  /** Só no catálogo público: o serviço aceita marcação online. */
  bookable?: boolean;
  active: boolean;
  categoryId: number | null;
  imageUrl: string | null;
};

export type Day = { date: string; free: number };
export type Slot = { startsAt: string; label: string };
export type SlotAvailability = Slot & {available: boolean; reason: 'BUSY' | 'UNAVAILABLE' | null};

export type BookingRequest = {
  treatmentId: number;
  startsAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  reminderRequested: boolean;
  campaignOfferId?: number;
  expectedPriceCents?: number;
  notes?: string;
};

export type BookingQuote = { originalPriceCents: number; priceCents: number; discountPercentage: number; campaignId: number | null; campaignOfferId: number | null; campaignTitle: string | null; promotionStartsOn: string | null; promotionEndsOn: string | null };

export type BookingConfirmation = {
  notes?: string | null;
  id: number;
  treatmentName: string;
  startsAt: string;
  customerEmail: string | null;
  customerPhone: string | null;
  priceCents: number | null;
  originalPriceCents: number | null;
  discountPercentage: number | null;
  campaignTitle: string | null;
};

export type Role = 'OWNER' | 'STAFF';
export type Account = { id:number; name:string; role:Role };
export type LoginResult = Account & {token:string};
export type LoginAttempt = {challengeId:string;account?:never}|{account:Account;challengeId?:never};

export type StaffBooking = {
  createdAt?: string;
  notes?: string | null;
  id: number;
  treatmentName: string;
  startsAt: string;
  endsAt: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
};

export type NewBookingCount = { count: number; asOf: string };

export type BookingStats = {
  today: number;
  thisWeek: number;
  createdToday: number;
  previousDay: number;
  previousWeek: number;
  createdPreviousDay: number;
};

export type Window = { dayOfWeek: number; start: string; end: string };
export type StaffMember = { id: number; name: string; email: string; role: Role; active: boolean; invitationPending:boolean; canProvideServices?: boolean };

export type ClinicTimeWindow = { start: string; end: string };
export type ClinicDayOverride = { date: string; windows: ClinicTimeWindow[] };
export type ClinicEffectiveDay = ClinicDayOverride & { overridden: boolean };

export type NewTreatment = {
  navigationCategory?: string | null;
  subcategory?: string | null;
  requiresContact?: boolean;
  /** Não ocupa a equipa: basta a clínica estar aberta. */
  withoutStaff?: boolean;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  staffIds: number[];
  categoryId: number | null;
  imageUrl: string;
};

type Options = { method?: string; body?: unknown; token?: string };

let csrfPromise:Promise<string>|null=null;
export function csrfToken(){return csrfPromise??=fetch('/api/auth/csrf',{credentials:'same-origin',cache:'no-store'}).then(async res=>{if(!res.ok)throw new ApiError(res.status,'Não foi possível iniciar a ligação segura.');return (await res.json()).token as string;}).catch(error=>{csrfPromise=null;throw error;});}
async function request<T>(path: string, options: Options = {}, retried=false, csrfRetried=false): Promise<T> {
  const {method='GET',body}=options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!['GET','HEAD','OPTIONS'].includes(method)) headers['X-XSRF-TOKEN']=await csrfToken();

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials:'same-origin',
      cache:'no-store',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Sem ligação ao servidor. Verifique a internet e tente de novo.');
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // resposta sem corpo (204 ou 200 vazio)
  }
  if(res.status===403&&(data as {code?:string}|null)?.code==='CSRF_INVALID'&&!csrfRetried){csrfPromise=null;return request<T>(path,options,retried,true);}
  if(res.ok&&path.startsWith('/auth/')&&method!=='GET')csrfPromise=null;
  if(res.status===428&&!retried){await requestSecurityCheck();return request<T>(path,options,true);}
  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message;
    throw new ApiError(res.status, message || 'Algo correu mal. Tente de novo daqui a pouco.');
  }
  return data as T;
}

// Público
export const getCategories = () => request<Category[]>('/categories');
export const getServices = () => request<Service[]>('/services');
export const getPopularServices = () => request<Service[]>('/services/popular');
export const getDays = (id: number, from: string, days = 21) =>
  request<Day[]>(`/services/${id}/days?from=${from}&days=${days}`);
export const getSlots = (id: number, date: string) => request<Slot[]>(`/services/${id}/slots?date=${date}`);
export const getSlotAvailability = (id: number, date: string) => request<SlotAvailability[]>(`/services/${id}/availability?date=${date}`);
export const getBookingQuote = (id: number, offerId?: number | null, date?: string | null) => {
  const query = new URLSearchParams();
  if (offerId) query.set('campaignOfferId', String(offerId));
  if (date) query.set('date', date);
  return request<BookingQuote>(`/services/${id}/quote?${query}`);
};
export const createBooking = (payload: BookingRequest) =>
  request<BookingConfirmation>('/bookings', { method: 'POST', body: payload });

// Colaboradoras
export const login = (email: string, password: string) =>
  request<LoginAttempt>('/auth/login', { method: 'POST', body: { email, password } });
export const currentAccount=()=>request<Account>('/auth/me');
export const logout=(keepTrustedDevice:boolean)=>request<void>(
  keepTrustedDevice?'/auth/logout?keepTrustedDevice=true':'/auth/logout',{method:'POST'});
export const verifyLogin=(challengeId:string,code:string,rememberDevice:boolean)=>request<{account:Account}>('/auth/verify',{method:'POST',body:{challengeId,code,rememberDevice}});
export const resendCode=(challengeId:string)=>request<void>('/auth/resend',{method:'POST',body:{challengeId}});
export const recoverAccess=(email:string)=>request<{message:string}>('/auth/recover',{method:'POST',body:{email}});
export const setAccessPassword=(token:string,password:string,invitation:boolean)=>request<void>('/auth/set-password',{method:'POST',body:{token,password,invitation}});
export const startSecurityCheck=()=>request<{challengeId:string}>('/auth/step-up',{method:'POST'});
export const verifySecurityCheck=(challengeId:string,code:string)=>request<void>('/auth/step-up/verify',{method:'POST',body:{challengeId,code}});
export const revokeAllSessions=()=>request<void>('/auth/revoke-all',{method:'POST'});
export const resendInvitation=(id:number)=>request<void>(`/owner/staff/${id}/invitation`,{method:'POST'});
export const revokeStaffSessions=(id:number)=>request<void>(`/owner/staff/${id}/revoke`,{method:'POST'});
export const getMyBookings = (token: string) => request<StaffBooking[]>('/staff/me/bookings', { token });
export const getBookingsRange = (token: string, from: string, to: string) =>
  request<StaffBooking[]>(`/staff/me/bookings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
export type BookingPage = {items: StaffBooking[];page:number;size:number;hasNext:boolean;hasPrevious:boolean;asOf:string};
export const getReservationsPage = (token:string, options:{from:string;to:string;page:number;order:'asc'|'desc';search:string;asOf?:string}) => {
  const query=new URLSearchParams({from:options.from,to:options.to,page:String(options.page),size:'20',order:options.order,search:options.search});
  if(options.asOf)query.set('asOf',options.asOf);
  return request<BookingPage>(`/staff/me/bookings/page?${query}`,{token});
};
export const getNewBookingCount = (token: string, since?: string) =>
  request<NewBookingCount>(`/staff/me/bookings/new-count${since ? `?since=${encodeURIComponent(since)}` : ''}`, { token });
export const getBookingStats = (token: string) => request<BookingStats>('/staff/me/bookings/stats', { token });
export type BookingOverview={stats:BookingStats;upcoming:StaffBooking[];recent:StaffBooking[]};
export const getBookingOverview=(token:string)=>request<BookingOverview>('/staff/me/bookings/overview',{token});
export const cancelBooking = (token: string, id: number) =>
  request<void>(`/staff/me/bookings/${id}/cancel`, { method: 'POST', token });
export const getAvailability = (token: string) => request<Window[]>('/staff/me/availability', { token });
export const saveAvailability = (token: string, windows: Window[]) =>
  request<void>('/staff/me/availability', { method: 'PUT', body: windows, token });
export const getClinicOverrides = (token: string, from: string, to: string) =>
  request<ClinicDayOverride[]>(`/owner/schedule/overrides?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
export const getClinicEffective = (token: string, from: string, to: string) =>
  request<ClinicEffectiveDay[]>(`/owner/schedule/effective?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
// Consulta dos horários efetivos para a agenda geral (OWNER e STAFF).
export const getAgendaEffective = (token: string, from: string, to: string) =>
  request<ClinicEffectiveDay[]>(`/staff/me/schedule/effective?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
export const saveClinicOverrides = (token: string, changes: ClinicDayOverride[]) =>
  request<void>('/owner/schedule/overrides', { method: 'PUT', body: changes, token });
export const resetClinicOverride = (token: string, date: string) =>
  request<void>(`/owner/schedule/overrides/${encodeURIComponent(date)}`, { method: 'DELETE', token });

// Dona
export const getStaff = (token: string) => request<StaffMember[]>('/owner/staff', { token });
export const addStaff = (token: string, body: { name: string; email: string }) =>
  request<StaffMember>('/owner/staff', { method: 'POST', body, token });
export const getWeeklyHours = (id: number) => request<Window[]>(`/owner/schedule/people/${id}/hours`);
export const saveWeeklyHours = (id: number, windows: Window[]) =>
  request<void>(`/owner/schedule/people/${id}/hours`, { method: 'PUT', body: windows });
export type StaffUpdate = { name?: string; email?: string; active?: boolean };
export const updateStaff = (token: string, id: number, body: StaffUpdate) =>
  request<StaffMember>(`/owner/staff/${id}`, { method: 'PATCH', body, token });
export const getAllTreatments = (token: string) => request<Service[]>('/owner/treatments', { token });
export const addTreatment = (token: string, body: NewTreatment) =>
  request<Service>('/owner/treatments', { method: 'POST', body, token });
export const updateTreatment = (token: string, id: number, body: NewTreatment) =>
  request<Service>(`/owner/treatments/${id}`, {method:'PUT', body, token});
export const setTreatmentActive = (token: string, id: number, active: boolean) =>
  request<Service>(`/owner/treatments/${id}`, { method: 'PATCH', body: { active }, token });
export const removeTreatment = (token: string, id: number) =>
  request<void>(`/owner/treatments/${id}`, { method: 'DELETE', token });

// Campanhas referenciam os serviços existentes, sem alterar preços ou disponibilidade.
export type CampaignOffer = Pick<Service, 'name' | 'description' | 'imageUrl' | 'priceCents' | 'durationMinutes' | 'active'> & {
  id: number; treatmentId: number; available: boolean; discountPercentage: number; promotionalPriceCents: number; displayOrder: number;
};
export type CampaignOfferInput = { treatmentId: number; discountPercentage: number; displayOrder: number };
export type PublicCampaign = { id: number; title: string; description: string | null; imageUrl: string; startsOn: string; endsOn: string; ctaText: string; displayOrder: number; offers: CampaignOffer[] };
export type Campaign = { id: number; internalName: string; title: string; description: string | null; imageUrl: string | null; startsOn: string | null; endsOn: string | null; active: boolean; ctaText: string; displayOrder: number; offerIds: number[]; offers: CampaignOffer[] };
export type CampaignInput = Omit<Campaign, 'id' | 'offerIds' | 'offers'> & { offers: CampaignOfferInput[] };
export const getCampaigns = () => request<PublicCampaign[]>('/campaigns');
export const getOwnerCampaigns = (token: string) => request<Campaign[]>('/owner/campaigns', {token});
export const createCampaign = (token: string, payload: CampaignInput) => request<Campaign>('/owner/campaigns', {token, method:'POST', body:payload});
export const updateCampaign = (token: string, id: number, payload: CampaignInput) => request<Campaign>(`/owner/campaigns/${id}`, {token, method:'PUT', body:payload});
export const setCampaignActive = (token: string, id: number, active: boolean) => request<Campaign>(`/owner/campaigns/${id}`, {token, method:'PATCH', body:{active}});
export const deleteCampaign = (token: string, id: number) => request<void>(`/owner/campaigns/${id}`, {token, method:'DELETE'});
export async function uploadImage(token: string, file: File, csrfRetried = false): Promise<string> {
  const form = new FormData(); form.append('file', file);
  let response: Response;
  try { response = await fetch('/api/owner/images', {method:'POST', credentials:'same-origin',headers:{'X-XSRF-TOKEN':await csrfToken()}, body:form}); }
  catch { throw new ApiError(0, 'Não foi possível carregar a imagem. Verifique a ligação e tente novamente.'); }
  const data = await response.json().catch(() => null);
  if (response.status === 403 && data?.code === 'CSRF_INVALID' && !csrfRetried) { csrfPromise = null; return uploadImage(token, file, true); }
  if (response.status === 413) throw new ApiError(413, 'A imagem não pode ultrapassar 8 MB.');
  if (!response.ok) throw new ApiError(response.status, data?.message || 'Não foi possível guardar a imagem.');
  if (!data?.url) throw new ApiError(0, 'Não foi possível confirmar o carregamento da imagem.');
  return data.url;
}

// Reserva criada pela equipa: não passa pelo limite de reservas do site público.
export const createStaffBooking = (token: string, payload: BookingRequest) =>
  request<void>('/staff/me/bookings', { method: 'POST', token, body: payload });

// Vagas para a equipa: inclui a pausa de almoço, que o site não oferece aos clientes.
export const getTeamSlots = (id: number, date: string, bookingId?: number) =>
  request<Slot[]>(`/staff/me/services/${id}/slots?date=${date}${bookingId ? `&bookingId=${bookingId}` : ''}`);

// Editar reserva: a API valida disponibilidade e preserva o ID da marcação.
export const editBooking = (token: string, id: number, payload: BookingRequest) =>
  request<void>(`/staff/me/bookings/${id}`, { method: 'PUT', token, body: payload });

export type SchedulePerson={id:number;name:string};
export type StaffAbsence={id:number;staffId:number;staffName:string;date:string;start:string;end:string};
export const getSchedulePeople=()=>request<SchedulePerson[]>('/owner/schedule/people');
export const getStaffAbsences=(from:string,to:string)=>request<StaffAbsence[]>(`/owner/schedule/absences?from=${from}&to=${to}`);
export const createStaffAbsence=(body:{staffId:number;date:string;start:string;end:string})=>request<StaffAbsence>('/owner/schedule/absences',{method:'POST',body});
export const deleteStaffAbsence=(id:number)=>request<void>(`/owner/schedule/absences/${id}`,{method:'DELETE'});

export type PushStatus={enabled:boolean;publicKey:string;subscribed:boolean};
export const getPushStatus=()=>request<PushStatus>('/staff/me/push');
export const subscribePush=(body:PushSubscriptionJSON)=>request<void>('/staff/me/push',{method:'PUT',body});
export const unsubscribePush=()=>request<void>('/staff/me/push',{method:'DELETE'});
