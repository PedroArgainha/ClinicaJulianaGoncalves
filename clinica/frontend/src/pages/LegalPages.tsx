import { Link } from 'react-router-dom';
import { LegalPageContent, type LegalDocument } from '@/components/LegalPageContent';
import { Button } from '@/components/ui/button';
import { site } from '@/lib/site';

const complaintsPortal = 'https://www.livroreclamacoes.pt/';
const ersComplaints = 'https://www.ers.pt/pt/utentes/reclamacoes/';
const cnpd = 'https://www.cnpd.pt/';
const linkStyle = 'font-medium text-gold-deep underline underline-offset-4';
const address = 'Rua S. João Batista, n.º 737, 4805-319 Ponte, Guimarães';
const updated = '2026-12-01';

function ClinicContact() {
  return (
    <address className="not-italic">
      <strong>{site.name}</strong><br />
      {address}<br />
      <a href={site.phoneHref} className={linkStyle}>+351 {site.phone}</a>
      {site.email && <><br /><a href={`mailto:${site.email}`} className={linkStyle}>{site.email}</a></>}
    </address>
  );
}

const terms: LegalDocument = {
  title: 'Termos e Condições',
  intro: 'Consulte as condições de utilização do website, de realização de marcações e de acesso aos serviços disponibilizados pelo Centro Clínico Juliana Gonçalves.',
  updated,
  sections: [
    { id: 'identificacao', title: 'Identificação da entidade', content: <>
      <p>O presente website é disponibilizado pelo Centro Clínico Juliana Gonçalves, estabelecimento dedicado à prestação dos serviços e tratamentos apresentados no seu catálogo.</p>
      <ClinicContact />
      <p><strong>NIF:</strong> 513486100</p>
    </> },
    { id: 'ambito', title: 'Âmbito do website', content: <>
      <p>O website apresenta a clínica, os serviços, tratamentos, campanhas e contactos e disponibiliza um sistema de marcações online. A utilização do website deve respeitar as presentes condições e a legislação aplicável.</p>
      <p>A informação disponibilizada facilita o conhecimento dos serviços e a realização de marcações. Quando necessária, a avaliação individual é realizada por um profissional habilitado.</p>
    </> },
    { id: 'servicos-e-precos', title: 'Serviços e preços', content: <>
      <p>O catálogo apresenta os serviços e, quando aplicável, a sua descrição, duração estimada e preço em euros. O valor aplicável à marcação é apresentado antes de a confirmar. A duração poderá variar conforme as necessidades individuais e as características do serviço.</p>
      <p>Determinados tratamentos podem estar sujeitos a avaliação prévia. A clínica procura manter as informações atualizadas e corrigirá eventuais erros identificados.</p>
    </> },
    { id: 'marcacoes', title: 'Marcações online', content: <>
      <p>Para marcar, selecione o serviço, a data e um horário disponível. Introduza o seu nome e pelo menos um meio de contacto válido, como o email ou o número de telefone. O cliente é responsável pela correção dos dados introduzidos.</p>
      <p>A marcação fica confirmada quando o sistema aceita o pedido e apresenta a confirmação no ecrã. O website permite reservar um horário e a reserva é efetuada sem pagamento online.</p>
      <p>Os dados fornecidos são utilizados para gerir a marcação. A clínica poderá contactar o cliente para esclarecer informações relacionadas com a reserva.</p>
    </> },
    { id: 'alteracoes-e-cancelamentos', title: 'Alterações e cancelamentos', content: <>
      <p>Para alterar ou cancelar uma marcação, contacte a clínica pelos contactos oficiais com a maior antecedência possível.</p>
      <p>Em situações excecionais, a clínica poderá necessitar de alterar uma marcação. Sempre que possível, utilizará os contactos fornecidos para avisar o cliente.</p>
    </> },
    { id: 'campanhas', title: 'Campanhas e promoções', content: <>
      <p>As campanhas podem disponibilizar descontos ou ofertas especiais. Consulte as condições apresentadas antes da marcação, incluindo os serviços abrangidos, o preço, o período de validade e eventuais limitações de disponibilidade.</p>
      <p>A acumulação de campanhas ou descontos só é possível quando expressamente permitida.</p>
    </> },
    { id: 'tratamentos', title: 'Informação sobre tratamentos', content: <>
      <p>As descrições de tratamentos são informativas. A adequação de determinados procedimentos pode depender de avaliação individual por um profissional habilitado.</p>
      <p>Os resultados podem variar de pessoa para pessoa. As descrições dos serviços não constituem garantia de um resultado específico.</p>
    </> },
    { id: 'contactos-e-litigios', title: 'Contactos, reclamações e resolução de litígios', content: <>
      <p>Para informações e questões relacionadas com marcações, contacte a clínica.</p>
      <ClinicContact />
      <p>Pode apresentar uma reclamação pelo <Link to="/livro-de-reclamacoes" className={linkStyle}>Livro de Reclamações</Link> ou, quando aplicável, junto da <a href={ersComplaints} className={linkStyle}>Entidade Reguladora da Saúde</a>. Para informação sobre resolução alternativa de litígios de consumo, consulte a <a href="https://meiosral.justica.gov.pt/Meios-RAL/Centros-de-Arbitragem/Encontrar-um-Centro-de-Arbitragem" className={linkStyle}>guia oficial de centros de arbitragem</a>.</p>
    </> },
  ],
};

const privacy: LegalDocument = {
  title: 'Política de Privacidade',
  intro: 'Saiba como os seus dados pessoais são recolhidos, utilizados e protegidos quando navega no nosso website, solicita informações ou realiza marcações.',
  updated,
  sections: [
    { id: 'responsavel', title: 'Responsável pelo tratamento', content: <>
      <p>Esta política descreve o tratamento de dados pessoais no website do Centro Clínico Juliana Gonçalves. Para questões sobre o tratamento dos seus dados, utilize os contactos da clínica.</p>
      <ClinicContact />
    </> },
    { id: 'dados-recolhidos', title: 'Dados pessoais recolhidos', content: <>
      <p>Uma marcação pode incluir o nome, o email, o número de telefone, o tratamento selecionado, a data e hora e as notas que o cliente decidir acrescentar. O website também utiliza dados técnicos de segurança e guarda no navegador a preferência sobre conteúdos externos.</p>
      <p>O tratamento selecionado ou o conteúdo das notas pode revelar dados de saúde. Use as notas apenas para informações necessárias à marcação.</p>
    </> },
    { id: 'finalidades-e-fundamentos', title: 'Finalidades e fundamentos legais', content: <>
      <p>Os dados permitem registar e gerir uma marcação, enviar comunicações sobre a reserva, responder a pedidos de informação, proteger o acesso à área reservada e manter o website a funcionar. Podem ser tratados para cumprir obrigações legais quando aplicáveis.</p>
      <p>O carregamento dos conteúdos opcionais do Google Maps depende da autorização do utilizador. O tratamento de dados relativos à saúde está sujeito aos requisitos específicos dos artigos 6.º e 9.º do RGPD.</p>
    </> },
    { id: 'comunicacoes', title: 'Comunicações e notificações', content: <>
      <p>Quando o cliente fornece um email, o sistema pode enviar mensagens relacionadas com a confirmação ou o cancelamento da marcação. A clínica pode usar o contacto fornecido para esclarecer questões ou informar o cliente de alterações.</p>
      <p>As notificações de novas reservas no backoffice destinam-se à equipa e dependem da autorização no navegador.</p>
    </> },
    { id: 'prestadores', title: 'Prestadores tecnológicos e terceiros', content: <>
      <p>A operação do website depende de infraestrutura de alojamento, base de dados e envio de emails transacionais. Os avisos da equipa, quando ativados, utilizam o serviço de notificações do respetivo navegador.</p>
      <p>O Google Maps está bloqueado por defeito. Quando autoriza o mapa, o navegador liga-se ao Google e poderá transmitir dados técnicos, como o endereço IP. A preferência pode ser alterada em «Gerir cookies» no rodapé.</p>
    </> },
    { id: 'conservacao', title: 'Conservação dos dados', content: <>
      <p>A conservação deve limitar-se ao período necessário para gerir os serviços e cumprir as obrigações legais aplicáveis. O período depende da finalidade e da natureza dos dados.</p>
    </> },
    { id: 'transferencias', title: 'Transferências internacionais', content: <>
      <p>Quando o tratamento por um prestador envolver uma transferência de dados para fora do Espaço Económico Europeu, aplicam-se as condições e garantias previstas no RGPD.</p>
    </> },
    { id: 'contactos-e-reclamacoes', title: 'Contactos e reclamações', content: <>
      <p>Para questões de privacidade ou para exercer os seus direitos, contacte a clínica. Pode também apresentar uma reclamação à <a href={cnpd} className={linkStyle}>Comissão Nacional de Proteção de Dados</a>.</p>
      <ClinicContact />
    </> },
  ],
};

const complaints: LegalDocument = {
  title: 'Livro de Reclamações',
  intro: 'O Centro Clínico Juliana Gonçalves disponibiliza informação sobre os meios disponíveis para apresentar reclamações relacionadas com os serviços prestados.',
  updated,
  sections: [
    { id: 'livro-eletronico', title: 'Livro de Reclamações Eletrónico', content: <>
      <p>Os clientes e utentes podem utilizar a plataforma oficial do Livro de Reclamações Eletrónico para apresentar reclamações relacionadas com os serviços prestados.</p>
      <Button asChild className="mt-2 h-auto min-h-11 whitespace-normal bg-[#93714B] px-4 py-2 text-center text-white hover:bg-[#795A37] hover:text-white">
        <a href={complaintsPortal} target="_blank" rel="noopener noreferrer">Aceder ao Livro de Reclamações<span className="sr-only"> (nova aba)</span></a>
      </Button>
    </> },
    { id: 'outros-meios', title: 'Outros meios de reclamação', content: <>
      <p>Pode contactar diretamente a clínica para apresentar questões, sugestões ou reclamações relacionadas com os serviços prestados.</p>
      <ClinicContact />
      <p>Para questões sobre cuidados de saúde abrangidos pela competência da Entidade Reguladora da Saúde, consulte o <a href={ersComplaints} className={linkStyle}>serviço de reclamações da ERS</a>.</p>
      <p>O contacto direto com a clínica é uma opção adicional ao Livro de Reclamações e aos outros meios legalmente previstos.</p>
    </> },
  ],
};

export const TermsPage = () => <LegalPageContent document={terms} />;
export const PrivacyPage = () => <LegalPageContent document={privacy} />;
export const ComplaintsPage = () => <LegalPageContent document={complaints} />;
