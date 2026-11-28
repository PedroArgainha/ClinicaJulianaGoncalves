Tarefa — Redesenhar a listagem pública de serviços e preparar o catálogo da Juliana

Quero atualizar a apresentação pública dos serviços com base nas imagens de referência que te disponibilizei e preparar a importação do catálogo de tratamentos da proprietária.

Atenção: não quero redesenhar o website inteiro. Quero reutilizar o design e os componentes existentes, especialmente os que foram adaptados do projeto Sofia.

1. Materiais de referência

Vou fornecer três tipos de ficheiros:

A. Fotografias dos serviços da Juliana

Contêm nomes de tratamentos, categorias, preços, durações e algumas descrições.

B. Duas imagens de componentes de listagem

Mostram dois estilos de apresentação que quero reproduzir:

Cartões verticais com fotografia superior.

Cartões horizontais com fotografia à esquerda e informação à direita.

C. Imagem do website AWAY Spa

Apresenta um slider horizontal de categorias, com navegação lateral e a categoria selecionada sublinhada.

Este slider é uma referência importante para a navegação entre tratamentos.

Vou também disponibilizar:



2. Objetivo visual

Atualmente, a página inicial do website apresenta categoriasorias de imag

Quero preservar estes quatro círculos na Home.

Ao clicar numa categoria, o utilizador deve entrar numa página de serviços, onde poderá consultar os tratamentos dessa categoria.

Nessa página, quero:

Cabeçalho com o nome da categoria.

Pequeno texto introdutório.

Slider horizontal de categorias ou subcategorias.

Listagem dos serviços.

Botões de reserva.

Navegação responsiva.

SPA e massagens também devem ser contemplados no catálogo, através de subcategorias ou secções adequadas, sem eliminar as quatro categorias da Home.

Antes de alterar a taxonomia existente, verifica como estão atualmente definidas as categorias no backend e frontend. Não crie categorias duplicadas apenas por diferenças de designação.

3. Desktop — cartões verticais

Nos computadores quero utilizar o estilo da primeira imagem de referência.

Cada serviço deve aparecer num cartão vertical.

Estrutura:

┌────────────────────────────┐
│                            │
│      IMAGEM DO SERVIÇO     │
│                            │
├────────────────────────────┤
│                            │
│ Acupuntura                 │
│                            │
│ Pequena descrição do       │
│ tratamento, apresentada    │
│ em duas ou três linhas.    │
│                            │
│ 20 €              30 min   │
│                            │
│                   RESERVAR │
└────────────────────────────┘

Requisitos:

Fotografias proporcionais.

Imagem com object-fit: cover.

Cartões com altura visualmente consistente.

Alinhamento dos botões Reservar.

Descrições resumidas, preferencialmente com limite de linhas.

Espaçamento uniforme.

Bordas finas e discretas.

Fundo branco.

Destaques castanho-dourado.

Sem sombras exageradas.

Em desktop, utilizar preferencialmente uma grelha de três cartões por linha, dependendo da largura real disponível.

Em tablet, adaptar para duas colunas quando houver espaço suficiente.

Evitar que textos maiores provoquem alturas muito diferentes entre cartões.

Os cartões devem utilizar os dados reais da API, não dados escritos diretamente no JSX.

4. Mobile — cartões horizontais

Esta é uma das alterações mais importantes.

No telemóvel, quero utilizar o segundo componente da referência: cartões horizontais.

Não quero simplesmente reduzir os cartões verticais até ficarem muito estreitos.

A estrutura deve mudar em função do ecrã.

Exemplo:

┌─────────────────────────────────┐
│          │                      │
│  IMAGEM  │ Acupuntura           │
│          │                      │
│          │ Pequena descrição    │
│          │ do tratamento.       │
│          │                      │
│          │ 30 min · 20 €        │
│          │                      │
│          │ [Reservar] [Detalhes]│
└─────────────────────────────────┘

A imagem deve ficar à esquerda.

O nome, descrição, duração, preço e ações ficam à direita.

Requisitos:

Um cartão por linha.

Fotografia quadrada ou aproximadamente quadrada.

Dimensões compactas.

Nome do serviço com destaque.

Descrição limitada a poucas linhas.

Preço e duração sempre visíveis.

Botão Reservar acessível.

Botão Saber mais, quando existir uma página de detalhe.

Espaçamentos adaptados a ecrãs pequenos.

Nenhum overflow horizontal provocado pelos cartões.

Em telemóveis muito estreitos, ajustar proporcionalmente a imagem e os botões, sem cortar os textos importantes.

Não deixar a imagem ocupar quase toda a largura.

Quero que a disposição horizontal seja a apresentação principal no mobile.

5. Componente reutilizável

Não quero manter duas implementações completamente independentes para desktop e mobile.

Cria um componente reutilizável para apresentar um tratamento, por exemplo:

TreatmentCard.tsx

Este componente deve receber os dados do serviço por props.

Utiliza CSS responsivo ou Tailwind para mudar a disposição:

Desktop: imagem em cima, conteúdo em baixo.

Mobile: imagem à esquerda, conteúdo à direita.

Não duplicar a lógica de reserva, preço ou disponibilidade.

Se já existir um componente equivalente no projeto Sofia ou na clínica, reutiliza-o em vez de criar outro.

6. Slider horizontal de categorias — referência AWAY Spa

Quero implementar um slider de categorias inspirado na fotografia do website AWAY Spa.

A referência apresenta várias categorias alinhadas horizontalmente, com setas nas extremidades e uma linha por baixo da categoria selecionada.

Quero o mesmo conceito, adaptado à identidade visual da clínica.

Exemplo:

←  MEDICINA CHINESA   ESTÉTICA AVANÇADA
   TRATAMENTOS CORPORAIS   TERAPIAS
   SPA E RITUAIS  →

A categoria selecionada deve ter:

Texto mais destacado.

Sublinhado castanho-dourado.

Estado visual claramente identificável.

Funcionalidades

Navegação horizontal.

Setas para deslocar o slider.

Suporte para swipe em dispositivos móveis.

Suporte para scroll horizontal por touchpad.

Categoria ativa visível.

Navegação por teclado.

Scroll suave.

Responsividade.

Sem barra de scroll visível, se possível.

Ao clicar numa categoria, os tratamentos apresentados devem corresponder à seleção.

A navegação pode atualizar a rota ou um parâmetro de URL, desde que a seleção possa ser partilhada e recuperada ao atualizar a página.

Reutilização

O slider deve ser um componente genérico, por exemplo:

TreatmentCategorySlider.tsx

Não deve conter nomes de categorias escritos diretamente no componente.

Deve receber os grupos disponíveis através de dados.

Categorias vs. subcategorias

A estrutura da clínica pode incluir categorias principais e grupos internos.

Exemplos:

Estética Avançada → Tratamentos faciais.

Tratamentos Corporais → Depilação Laser.

Rituais Estéticos → Massagens e SPA.

O slider deve conseguir apresentar os grupos adequados à página atual, mas sem modificar arbitrariamente a estrutura de categorias na base de dados.

Preserva a navegação existente sempre que possível.

7. Organização da página pública de serviços

Quero a seguinte organização:

HEADER DO WEBSITE
────────────────────────────────

      OS NOSSOS TRATAMENTOS

     Medicina Tradicional Chinesa

Pequena introdução à categoria

────────────────────────────────

[←]  SLIDER DE CATEGORIAS  [→]

────────────────────────────────

LISTAGEM DOS TRATAMENTOS

Desktop: cartões verticais
Mobile: cartões horizontais

────────────────────────────────

FOOTER

O slider deve aparecer antes dos serviços.

Não colocar grandes espaços vazios entre o cabeçalho, slider e listagem.

Preservar o header, footer, identidade cromática e tipografia existentes.

8. Importação do catálogo JSON

Vou disponibilizar o ficheiro:

catalogo_servicos_juliana_rascunho.json

O catálogo contém nomes, categorias, subcategorias, preços, durações e descrições disponíveis nas fotografias.

O ficheiro também contém metadados de revisão.

O que quero que faças

Primeiro analisa:

O modelo atual de serviços no backend.

O modelo atual de categorias.

O DataSeeder existente.

As relações entre serviços e colaboradoras.

A API pública de consulta de serviços.

O formato de preço e duração que o backend utiliza.

Depois prepara uma estratégia para importar os serviços do JSON.

Regras fundamentais

Não importar automaticamente os serviços sem validação.

Alguns valores das fotografias estão pouco legíveis.

Não inventar preços, durações ou descrições.

Os campos needsReview e reviewNotes devem ser considerados.

Os serviços devem permanecer inativos até os respetivos dados serem confirmados.

Os serviços já existentes na base de dados não devem ser apagados nem duplicados.

Deves apresentar uma comparação entre o catálogo atual e o JSON:

Serviços já existentes.

Novos serviços.

Possíveis duplicados.

Preços diferentes.

Durações diferentes.

Dados incompletos.

Modelo de dados

O JSON é uma estrutura de importação, não necessariamente o formato final das entidades JPA.

Adapta-o ao modelo real do projeto.

Preserva os identificadores existentes e evita associar serviços por nomes que possam mudar.

A relação entre serviços e colaboradoras habilitadas deve ser preenchida corretamente.

Não criar reservas associadas a uma profissional específica.

Descrições

Quando descriptionShort estiver vazio, não inventar benefícios clínicos nem promessas terapêuticas.

É preferível deixar a descrição por preencher para validação posterior.

Não apresentar descrições fictícias como conteúdo oficial da clínica.

Imagens

O JSON tem imageUrl: null quando a imagem ainda não foi definida.

Não usar as fotografias dos documentos manuscritos como imagens promocionais dos tratamentos.

Aproveitar o sistema de upload de imagens existente no backoffice.

Usar imagens de tratamento autorizadas e adequadas a cada serviço.

Não usar imagens genéricas de forma indiscriminada.

9. Preços, durações e disponibilidade

Cada cartão deve apresentar o preço e a duração reais devolvidos pela API.

Utilizar formatação portuguesa, por exemplo:

46,50 €

45 min

Não converter valores monetários manualmente de forma inconsistente.

Se o serviço exigir contacto prévio, por exemplo HIFU, não apresentar um botão de reserva direta que permita contornar essa restrição.

Nestes casos, mostrar uma ação como:

Pedir informações

Se um serviço estiver inativo ou não publicado, não deve aparecer no catálogo público.

10. Integração com reservas

O botão Reservar deve encaminhar para o fluxo de reservas existente.

O serviço selecionado deve acompanhar a navegação para o formulário de marcação.

Não criar um segundo sistema de reservas.

Não alterar os endpoints existentes sem necessidade.

Não permitir reservas de serviços incompletos, inativos ou indisponíveis.

A disponibilidade é calculada pelo backend.

11. Estilo visual

Preservar o design system do Sofia adaptado à Clínica Juliana Gonçalves.

Identidade principal:

Branco #FFFFFF.

Bege claro #F5EFE6.

Castanho-dourado #93714B.

Texto em tons escuros.

Preservar os elementos atuais da Home, nomeadamente os quatro círculos de categorias.

O slider deve seguir o conceito visual da referência AWAY Spa, mas não copiar o branding, logótipo ou conteúdos desse website.

O site final deve manter a identidade da clínica.

12. Critérios de aceitação

Os quatro círculos de categorias da Home continuam a funcionar.

Clicar numa categoria abre a respetiva listagem.

Cada serviço apresenta nome, imagem e descrição curta.

Preço e duração são apresentados quando aplicáveis.

Desktop apresenta cartões verticais.

Mobile apresenta cartões horizontais.

Os cartões são responsivos.

O slider apresenta categorias/subcategorias relevantes.

O slider permite navegação com setas.

O slider funciona por swipe no telemóvel.

A categoria ativa tem sublinhado castanho-dourado.

As categorias não estão hardcoded no componente.

O botão Reservar utiliza o fluxo existente.

Serviços que exigem contacto não permitem reserva direta.

O JSON é validado contra o catálogo atual.

Não são criados serviços duplicados.

Valores por confirmar não são publicados.

A Home, o backoffice e as reservas continuam a funcionar.

13. Instruções para implementação

Analisa primeiro o estado atual da aplicação e as imagens de referência.

Não reescrevas a Home nem a página Serviços de raiz.

Implementa apenas as alterações necessárias ao catálogo público.

Reutiliza componentes existentes sempre que possível.

Prepara a importação do JSON, mas não executes alterações em massa na base de dados sem validação explícita.

Executa:

TypeScript check.
    
Build do frontend.s

Testes relevantes.

No final, apresent

O objetivo é obter uma página pública de tratamentos elegante, responsiva e consistente com a Clínica Juliana Gonçalves, com cartões verticais no desktop, horizontais no mobile e navegação horizontal de categorias inspirada no AWAY Spa.