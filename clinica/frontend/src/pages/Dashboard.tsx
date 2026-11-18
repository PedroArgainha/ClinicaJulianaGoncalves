
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { BookingUpdatesProvider } from '@/lib/booking-updates';
import BackofficeSidebar from '@/components/backoffice/BackofficeSidebar';
import BackofficeShell from '@/components/backoffice/BackofficeShell';
import '@/components/backoffice/backoffice.css';
import '@/styles/backoffice.css';

export default function Dashboard() {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/entrada" replace />;
  }

  return (
    <BookingUpdatesProvider><BackofficeShell>
      <div className="backoffice-wrapper">
        <BackofficeSidebar />
        <section className="backoffice-content">
          <Outlet />
        </section>
      </div>
    </BackofficeShell></BookingUpdatesProvider>
  );
}
