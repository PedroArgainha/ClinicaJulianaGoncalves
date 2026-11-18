import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import Book from '@/pages/Book';
import Dashboard from '@/pages/Dashboard';
import Services from '@/pages/Services';
import Campaigns from '@/pages/Campaigns';
import Space from '@/pages/Space';
import Contacts from '@/pages/Contacts';
import CampaignsAdmin from '@/pages/CampaignsAdmin';
import ServicesSofiaAdmin from '@/components/backoffice/ServicesSofiaAdmin';
import { OwnerOnly, Overview, Agenda, Reservations, Hours, ServicesAdmin, FeaturePending } from '@/pages/AdminPages';
import Home from '@/pages/Home';
import Login from '@/pages/Login';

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
  return (
    <>
      <ScrollManager />
      {!location.pathname.startsWith('/painel') && <Header />}
      <main id="conteudo">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/servicos" element={<Services />} />
          <Route path="/servicos/categoria/:id" element={<Services categoryOnly />} />
          <Route path="/campanhas" element={<Campaigns />} />
          <Route path="/espaco" element={<Space/>} />
          <Route path="/contactos" element={<Contacts/>} />
          <Route path="/reservar" element={<Book />} />
          <Route path="/entrada" element={<Login />} />
          <Route path="/painel" element={<Dashboard />}>
            <Route index element={<Overview/>}/>
            <Route path="agenda" element={<Agenda/>}/>
            <Route path="reservas" element={<Reservations/>}/>
            <Route path="horarios" element={<Hours/>}/>
            <Route path="servicos" element={<OwnerOnly><ServicesSofiaAdmin/></OwnerOnly>}/>
            <Route path="equipa" element={<OwnerOnly><ServicesAdmin/></OwnerOnly>}/>
            <Route path="packs" element={<OwnerOnly><FeaturePending title="Packs" text="Configuração de packs compostos por vários tratamentos e validação da disponibilidade de cada componente."/></OwnerOnly>}/>
            <Route path="campanhas" element={<OwnerOnly><CampaignsAdmin/></OwnerOnly>}/>
            <Route path="notificacoes" element={<OwnerOnly><FeaturePending title="Notificações" text="Preferências e histórico de avisos; as notificações push dependem da implementação PWA."/></OwnerOnly>}/>
            <Route path="definicoes" element={<OwnerOnly><FeaturePending title="Definições" text="Dados gerais da clínica e preferências de funcionamento."/></OwnerOnly>}/>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!location.pathname.startsWith('/painel') && <Footer />}
      <Toaster position="bottom-right" />
    </>
  );
}
