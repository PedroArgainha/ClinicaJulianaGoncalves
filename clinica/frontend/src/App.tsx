import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useMatch } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import Book from '@/pages/Book';
import Dashboard from '@/pages/Dashboard';
import Services from '@/pages/Services';
import Campaigns from '@/pages/Campaigns';
import CampaignsAdmin from '@/pages/CampaignsAdmin';
import ServicesSofiaAdmin from '@/components/backoffice/ServicesSofiaAdmin';
import { OwnerOnly, Overview, Agenda, Reservations } from '@/pages/AdminPages';
import StaffAdmin from '@/pages/StaffAdmin';
import ClinicHours from '@/pages/ClinicHours';
import Home from '@/pages/Home';
import Login from '@/pages/Login';
import ActivateAccess from '@/pages/ActivateAccess';
import { ComplaintsPage, PrivacyPage, TermsPage } from '@/pages/LegalPages';
import SecurityCheck from '@/components/SecurityCheck';
import PageMetadata from '@/components/PageMetadata';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-20">
      <h1 className="mb-4 text-3xl font-semibold uppercase tracking-wide">Página não encontrada</h1>
      <p className="mb-6">O endereço que abriu não existe. Volte à página inicial para ver os serviços.</p>
      <Button asChild variant="outline">
        <Link to="/">Ir para o início</Link>
      </Button>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const isLoginPage = useMatch('/entrada');
  return (
    <>
      <ScrollManager /><PageMetadata /><SecurityCheck/>
      {!location.pathname.startsWith('/painel') && <Header />}
      <main id="conteudo" className={isLoginPage ? 'bg-white' : undefined}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/servicos" element={<Services />} />
          <Route path="/servicos/area/:area" element={<Services/>}/>
          <Route path="/servicos/categoria/:id" element={<Services categoryOnly />} />
          <Route path="/campanhas" element={<Campaigns />} />
          <Route path="/reservar" element={<Book />} />
          <Route path="/entrada" element={<Login />} />
          <Route path="/ativar-acesso" element={<ActivateAccess/>}/>
          <Route path="/termos-e-condicoes" element={<TermsPage />} />
          <Route path="/politica-de-privacidade" element={<PrivacyPage />} />
          <Route path="/livro-de-reclamacoes" element={<ComplaintsPage />} />
          <Route path="/painel" element={<Dashboard />}>
            <Route index element={<Overview/>}/>
            <Route path="agenda" element={<Agenda/>}/>
            <Route path="reservas" element={<Reservations/>}/>
            <Route path="horarios" element={<OwnerOnly><ClinicHours /></OwnerOnly>}/>
            <Route path="servicos" element={<OwnerOnly><ServicesSofiaAdmin/></OwnerOnly>}/>
            <Route path="equipa" element={<OwnerOnly><StaffAdmin/></OwnerOnly>}/>
            <Route path="packs" element={<OwnerOnly><Navigate to="/painel/servicos" replace/></OwnerOnly>}/>
            <Route path="campanhas" element={<OwnerOnly><CampaignsAdmin/></OwnerOnly>}/>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!location.pathname.startsWith('/painel') && <Footer />}
      <Toaster position="bottom-right" />
    </>
  );
}
