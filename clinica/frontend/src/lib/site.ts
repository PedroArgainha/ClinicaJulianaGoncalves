// Dados da clínica num só sítio (retirados da folha de divulgação).
// As fotografias são ficheiros em  frontend/public/images/ : enquanto não existirem, o site mostra um bloco bege com a legenda.

export type Location = {
  id: string;
  city: string;
  line1: string;
  line2: string;
  mapQuery: string;
};

export const site = {
  name: 'Centro Clínico Juliana Gonçalves',
  tagline: 'A saúde, beleza e bem-estar começam aqui…',
  phone: '916 216 014',
  phoneHref: 'tel:+351916216014',
  email: '',
  instagramName: 'Centro Clínico Juliana Gonçalves',
  instagramUrl: 'https://www.instagram.com/centroclinicojulianagoncalves/',
  homeVisits: 'Fazemos domicílios.',
  locations: [
    {
      id: 'guimaraes',
      city: 'Guimarães',
      line1: 'Rua S. João Batista, nº 761',
      line2: '4805-319 Ponte-Guimarães',
      // Coordenadas: pela morada, o Google leva para ruas com o mesmo nome em Sande e Brito.
      mapQuery: '41.479833,-8.339278',
    },
  ] satisfies Location[],
  images: {
    logo: '/images/logo.png',
    // Banners do projeto Sofia, reutilizados como referência visual da abertura.
    // O primeiro é pré-carregado no index.html: ao mudar os ficheiros, atualizar também lá.
    homeBanners: [
      {src:'/images/banners/banner1-desktop.webp',mobileSrc:'/images/banners/banner1-mobile.webp',alt:'Centro Clínico Juliana Gonçalves — saúde, beleza e bem-estar'},
      {
        src: '/images/banners/banner2.webp',
        alt: 'Sala de massagens com iluminação dourada e teto tropical',
        title: 'Um momento só para si',
        subtitle: 'Descubra os nossos rituais de relaxamento e bem-estar.',
      },
    ],
    owner: '/images/juliana.jpg',
    space: [
      { src: '/images/espaco-1.jpg', label: 'Vestiário' },
      { src: '/images/espaco-2.jpg', label: 'Sala de pedicure' },
      { src: '/images/espaco-3.jpg', label: 'Zona de hidromassagem' },
      { src: '/images/espaco-4.jpg', label: 'Sala de massagem' },
      { src: '/images/espaco-5.jpg', label: 'Receção' },
    ],
  },
};
