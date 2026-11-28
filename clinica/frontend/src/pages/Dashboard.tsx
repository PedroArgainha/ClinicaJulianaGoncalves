
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import {mobileBackofficePaths,useMobileBackoffice} from '@/hooks/useMobileBackoffice';
import {BackofficeHeaderProvider} from '@/lib/backoffice-header';
import { BookingUpdatesProvider } from '@/lib/booking-updates';
import BackofficeSidebar from '@/components/backoffice/BackofficeSidebar';
import BackofficeShell from '@/components/backoffice/BackofficeShell';
import '@/components/backoffice/backoffice.css';
import '@/styles/backoffice.css';

export default function Dashboard() {
  const { session,loading } = useAuth();
  const mobile=useMobileBackoffice();
  const {pathname}=useLocation();

  if(loading)return <p role="status" className="p-6 text-sm text-neutral-500">A verificar sessão…</p>;
  if (!session) {
    return <Navigate to="/entrada" replace />;
  }

  if(mobile&&!mobileBackofficePaths.includes(pathname))return <Navigate to="/painel" replace/>;

  return (
    <BookingUpdatesProvider><BackofficeHeaderProvider><BackofficeShell>
      <div className="backoffice-wrapper backoffice-responsive">
        <BackofficeSidebar />
        <section className="backoffice-content">
          <Outlet />
        </section>
      </div>
    </BackofficeShell></BackofficeHeaderProvider></BookingUpdatesProvider>
  );
}
