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
  instagramName: 'Centro Clínico Juliana Gonçalves',
  // Colar aqui o endereço do Instagram (ex.: https://www.instagram.com/...) para o nome passar a ser uma ligação.
  instagramUrl: '',
  homeVisits: 'Fazemos domicílios.',
  locations: [
    {
      id: 'guimaraes',
      city: 'Guimarães',
      line1: 'Rua S. João Batista, nº 737',
      line2: '4805-319 Ponte-Guimarães',
      mapQuery: 'Rua S. João Batista 737, 4805-319 Guimarães, Portugal',
    },
  ] satisfies Location[],
  images: {
    logo: '/images/logo.png',
    banner: '/images/banner.jpg',
    // Banners do projeto Sofia, reutilizados como referência visual da abertura.
    homeBanners: [
      {src:'/images/banners/sofia-banner-1.jpg',alt:'Beauty Bar by Sofia Dias — maquilhagem'},
      {src:'/images/banners/sofia-banner-2.jpg',alt:'Beauty Bar by Sofia Dias — cuidados de beleza'},
    ],
    owner: '/images/juliana.jpg',
    space: [
      { src: '/images/espaco-1.jpg', label: 'Sala de tratamento' },
      { src: '/images/espaco-2.jpg', label: 'Receção' },
      { src: '/images/espaco-3.jpg', label: 'Zona de spa' },
      { src: '/images/espaco-4.jpg', label: 'Sala de massagem' },
      { src: '/images/espaco-5.jpg', label: 'Zona de espera' },
    ],
  },
};
