import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { site } from '@/lib/site';
import { areaPath, treatmentAreas } from '@/lib/treatment-navigation';

const origin = 'https://centroclinicojulianagoncalves.pt';
const homeTitle = 'Centro Clínico Juliana Gonçalves | Guimarães';
const homeDescription =
  'Medicina tradicional chinesa, estética avançada, depilação a laser, bronzeamento natural, terapias integrativas e SPA em Ponte, Guimarães. Marque online.';

const publicPages: Record<string, { title: string; description: string }> = {
  '/': { title: homeTitle, description: homeDescription },
  '/servicos': {
    title: `Serviços e tratamentos | ${site.name}`,
    description: 'Consulte os serviços, preços e durações dos tratamentos do Centro Clínico Juliana Gonçalves, em Guimarães.',
  },
  '/campanhas': {
    title: `Campanhas | ${site.name}`,
    description: 'Conheça as campanhas e ofertas disponíveis no Centro Clínico Juliana Gonçalves, em Guimarães.',
  },
  '/reservar': {
    title: `Marcação online | ${site.name}`,
    description: 'Escolha o seu tratamento, consulte a disponibilidade e marque online no Centro Clínico Juliana Gonçalves.',
  },
  '/termos-e-condicoes': {
    title: `Termos e condições | ${site.name}`,
    description: 'Consulte os termos e condições do Centro Clínico Juliana Gonçalves.',
  },
  '/politica-de-privacidade': {
    title: `Política de privacidade | ${site.name}`,
    description: 'Consulte a política de privacidade do Centro Clínico Juliana Gonçalves.',
  },
  '/livro-de-reclamacoes': {
    title: `Livro de reclamações | ${site.name}`,
    description: 'Informações sobre o Livro de Reclamações do Centro Clínico Juliana Gonçalves.',
  },
};

for (const area of treatmentAreas) {
  publicPages[areaPath(area.key)] = {
    title: `${area.name} em Guimarães | ${site.name}`,
    description: `Conheça os serviços de ${area.name.toLocaleLowerCase('pt-PT')} no Centro Clínico Juliana Gonçalves, em Ponte, Guimarães. Consulte os tratamentos disponíveis.`,
  };
}

export default function PageMetadata() {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/';
    const page = Object.hasOwn(publicPages, path) ? publicPages[path] : undefined;
    document.title = page?.title ?? site.name;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page?.description ?? homeDescription);

    // O backoffice instalado no telemóvel mantém o ícone JG.
    // /icons/backoffice-180.png mostra a gota de propósito: o Google guardou esse endereço como ícone do site.
    const backoffice = /^\/(painel|entrada|ativar-acesso)(\/|$)/.test(path);
    document
      .querySelector('link[rel="apple-touch-icon"]')
      ?.setAttribute('href', backoffice ? '/icons/jg-180.png' : '/icons/favicon-180.png');

    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.append(robots);
    }
    robots.content = page ? 'index, follow' : 'noindex, follow';

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (page) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.append(canonical);
      }
      canonical.href = origin + path;
    } else {
      canonical?.remove();
    }
  }, [pathname]);

  return null;
}
