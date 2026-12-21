import { useEffect, useState } from 'react';
import { getBookingsRange, type StaffBooking } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function useBookingRange(from: Date, to: Date, reload = 0) {
  const {session, endExpiredSession} = useAuth();
  const [bookings, setBookings] = useState<StaffBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const start = from.toISOString();
  const end = to.toISOString();
  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true); setError('');
    getBookingsRange(session.token, start, end)
      .then((v: StaffBooking[]) => {if(active) setBookings(v);})
      .catch((e: Error & {status?:number}) => { if(!active)return; setError(e.message); if(e.status===401)endExpiredSession(); })
      .finally(() => {if(active)setLoading(false);});
    return () => { active = false; };
  }, [session, endExpiredSession, start, end, reload]);
  return {bookings, loading, error};
}
