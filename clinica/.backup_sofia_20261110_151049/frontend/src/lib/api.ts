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
  id: number;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  staffIds: number[];
  active: boolean;
  categoryId: number | null;
  imageUrl: string | null;
};

export type Day = { date: string; free: number };
export type Slot = { startsAt: string; label: string };

export type BookingRequest = {
  treatmentId: number;
  startsAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  reminderRequested: boolean;
};

export type BookingConfirmation = {
  id: number;
  treatmentName: string;
  startsAt: string;
  customerEmail: string | null;
  customerPhone: string | null;
};

export type Role = 'OWNER' | 'STAFF';
export type LoginResult = { token: string; name: string; role: Role };

export type StaffBooking = {
  id: number;
  treatmentName: string;
  startsAt: string;
  endsAt: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
};

export type BookingStats = {
  today: number;
  thisWeek: number;
  createdToday: number;
};

export type Window = { dayOfWeek: number; start: string; end: string };
export type StaffMember = { id: number; name: string; email: string; role: Role; active: boolean };

export type NewTreatment = {
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  staffIds: number[];
  categoryId: number;
  imageUrl: string;
};

type Options = { method?: string; body?: unknown; token?: string };

async function request<T>(path: string, { method = 'GET', body, token }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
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
  if (!res.ok) {
    const message = (data as { message?: string } | null)?.message;
    throw new ApiError(res.status, message || 'Algo correu mal. Tente de novo daqui a pouco.');
  }
  return data as T;
}

// Público
export const getCategories = () => request<Category[]>('/categories');
export const getServices = () => request<Service[]>('/services');
export const getDays = (id: number, from: string, days = 21) =>
  request<Day[]>(`/services/${id}/days?from=${from}&days=${days}`);
export const getSlots = (id: number, date: string) => request<Slot[]>(`/services/${id}/slots?date=${date}`);
export const createBooking = (payload: BookingRequest) =>
  request<BookingConfirmation>('/bookings', { method: 'POST', body: payload });

// Colaboradoras
export const login = (email: string, password: string) =>
  request<LoginResult>('/auth/login', { method: 'POST', body: { email, password } });
export const getMyBookings = (token: string) => request<StaffBooking[]>('/staff/me/bookings', { token });
export const getBookingsRange = (token: string, from: string, to: string) =>
  request<StaffBooking[]>(`/staff/me/bookings?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token });
export const getBookingStats = (token: string) => request<BookingStats>('/staff/me/bookings/stats', { token });
export const cancelBooking = (token: string, id: number) =>
  request<void>(`/staff/me/bookings/${id}/cancel`, { method: 'POST', token });
export const getAvailability = (token: string) => request<Window[]>('/staff/me/availability', { token });
export const saveAvailability = (token: string, windows: Window[]) =>
  request<void>('/staff/me/availability', { method: 'PUT', body: windows, token });

// Dona
export const getStaff = (token: string) => request<StaffMember[]>('/owner/staff', { token });
export const addStaff = (token: string, body: { name: string; email: string; password: string }) =>
  request<StaffMember>('/owner/staff', { method: 'POST', body, token });
export const getAllTreatments = (token: string) => request<Service[]>('/owner/treatments', { token });
export const addTreatment = (token: string, body: NewTreatment) =>
  request<Service>('/owner/treatments', { method: 'POST', body, token });
export const updateTreatment = (token: string, id: number, body: NewTreatment) =>
  request<Service>(`/owner/treatments/${id}`, {method:'PUT', body, token});
export const setTreatmentActive = (token: string, id: number, active: boolean) =>
  request<Service>(`/owner/treatments/${id}`, { method: 'PATCH', body: { active }, token });

// Campanhas publicitárias (descontos comerciais exigem motor de preços separado).
export type Campaign = {
  id: number; title: string; description: string | null; imageUrl: string | null;
  imageAlt: string | null; ctaLabel: string | null; ctaTarget: string | null;
  campaignType: 'INSTITUTIONAL' | 'THEMATIC' | 'PROMOTION';
  startsOn: string | null; endsOn: string | null; active: boolean; sortOrder: number;
};
export type CampaignInput = Omit<Campaign, 'id'>;
export const getCampaigns = () => request<Campaign[]>('/campaigns');
export const getOwnerCampaigns = (token: string) => request<Campaign[]>('/owner/campaigns', {token});
export const createCampaign = (token: string, payload: CampaignInput) => request<Campaign>('/owner/campaigns', {token, method:'POST', body:payload});
export const updateCampaign = (token: string, id: number, payload: CampaignInput) => request<Campaign>(`/owner/campaigns/${id}`, {token, method:'PUT', body:payload});
export const deleteCampaign = (token: string, id: number) => request<void>(`/owner/campaigns/${id}`, {token, method:'DELETE'});
