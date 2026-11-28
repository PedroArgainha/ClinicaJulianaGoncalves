# Catálogo de tratamentos — preparação e importação local

## Atualização após autorização do utilizador — 25/11/2026

A importação local foi executada após o pedido explícito para associar o catálogo às categorias e habilitar Juliana e a colaboradora. O estado abaixo documentado em “preparação” é o histórico anterior à autorização, não o estado atual da base.

- 42 itens do catálogo processados: 41 novos e reutilização da Reflexologia podal existente (ID e preço de 35 € preservados).
- Os cinco serviços antigos foram classificados e mantidos; há agora 46 serviços na base, 44 ativos e dois inativos por conflitos (barba masculina e meia perna + buço/braço).
- Todos os 46 estão habilitados para Juliana (ID 3) e Colab1 (ID 2). Os perfis das contas, as 14 reservas e a campanha existentes não foram alterados.
- Os sete itens sem duração ficaram no plano, sem criar entidades com tempos fictícios. Os dois rituais com necessidades especiais de recursos ficam visíveis com contacto prévio, sem reserva direta.
- Foram criadas as seis categorias; Bronzeamento Natural está vazia por não ter itens neste JSON.
- Operação numa transação, com cópia de segurança privada anterior à escrita. O resultado e o caminho do backup constam de `review/local-import-result.json`.
- `scripts/import_approved_local_catalog.py` sem argumentos é uma pré-visualização. A escrita exige `--apply`, usa apenas `localhost:5433/clinica`, guarda/verifica um backup e reutiliza `catalog_key` para não duplicar os itens já importados. Não é chamado pelo servidor nem pelas migrações.
- O `review/import-review-plan.json` e o snapshot original foram preservados como evidência da preparação; não representam uma nova aprovação pendente dos 42 itens processados.

O `instruction.md` foi aplicado juntamente com a indicação mais recente: **seis áreas da Home**, sendo Estética Avançada dividida em **Corpo** e **Rosto**. As menções antigas a quatro círculos não substituem essa indicação.

## Ficheiros e origem

- `juliana-source-draft.json`: cópia integral e inalterada do JSON fornecido. Não é carregada pela aplicação, pelo DataSeeder nem por uma migração.
- `review/current-catalog-snapshot.json`: leitura do catálogo local em 25/11/2026, antes das alterações de estrutura. Contém apenas dados de serviços, sem reservas nem dados de clientes. Não representa dados de produção.
- `review/import-review-plan.json`: proposta com as seis áreas, proveniência das fotografias, candidatos a duplicados, diferenças e campos em falta. Todos os itens têm `approved=false`, `active=false`, `approvedTreatmentId=null` e `approvedStaffIds=[]`.
- `review/comparison.md`: comparação legível, com avisos sobre valores pouco legíveis/conflituosos.

O snapshot local tem cinco serviços: Massagem relaxante, Shiatsu, Reflexologia podal, Pilates individual e Drenagem linfática. Não tinham categoria atribuída nesse snapshot. Continuam acessíveis em “Todos os tratamentos”; classificá-los no editor do backoffice quando a proprietária confirmar a área. Não inventar classificações nem substituir esses IDs por correspondências aproximadas de nome.

## Reproduzir a análise, sem escrever na base de dados

```bash
python3 scripts/prepare_catalog.py --current catalog/review/current-catalog-snapshot.json
python3 -m unittest discover -s scripts -p 'test_*.py'
```

`--current` aceita uma exportação autorizada das entidades atuais, incluindo IDs existentes e, no futuro, `catalogKey`. Sem este argumento, o script usa apenas o DataSeeder como referência de demonstração e identifica explicitamente essa limitação no relatório. A comparação normaliza nomes para encontrar candidatos, mas **não aprova nem associa automaticamente IDs**. Serviços com nomes parecidos não são necessariamente duplicados.

O script não contém ligações à BD, comandos SQL de escrita, endpoint de importação nem opção `--apply`. Não deve ser colocado no arranque do backend.

## Estratégia de importação posterior

1. Rever cada fotografia e confirmar nome, preço, duração, conteúdo, área e exigência de contacto. Os preços do JSON são cêntimos; os tempos são minutos. Valores ausentes continuam `null` no plano — nunca preencher com 15/30/60 minutos só para satisfazer o backend.
2. Obter uma nova leitura da BD antes de qualquer importação e reconciliar com o plano. Confirmar expressamente `approvedTreatmentId` para equivalências; os restantes ficam como propostas de novos serviços. Usar os IDs existentes, não apagar nem recriar tratamentos que tenham reservas ou campanhas.
3. Confirmar a área pública, `approvedStaffIds` e, quando for aplicável reutilizar uma entidade Category, `approvedCategoryId` com a proprietária. As áreas de navegação não obrigam a criar seis novas entidades `Category`: há aliases para categorias antigas e um campo `navigationCategory` por serviço. Não duplicar categorias por diferenças de nome.
4. Para uma futura importação aprovada, usar uma transação e uma operação idempotente por `catalog_key` único (a chave `externalKey` do ficheiro). Se já existir essa chave, atualizar o mesmo ID; se só existir um nome semelhante, parar para confirmação. Colisões de ID/chave devem abortar a importação, nunca fundir serviços automaticamente.
5. Gravar a descrição literal disponível em `description`, a área em `navigation_category`, `corpo`/`rosto` em `subcategory`, e a associação N:N às colaboradoras confirmadas. O campo histórico `staff_id`, obrigatório no modelo atual, precisa de uma referência válida, mas não atribui uma profissional à reserva.
6. Manter inicialmente todos os serviços importados **inativos**. Sem duração confirmada ou colaboradoras válidas, manter o item no plano de revisão; não forçar a criação de uma entidade incompleta. Reutilizar o upload existente para as fotografias autorizadas.
7. Depois de revisão no backoffice, ativar individualmente os serviços completos e verificar preço, duração, grupo, fotografia e disponibilidade. Serviços que exijam contacto devem ter `requiresContact=true`; o backend impede reserva/horários/oferta promocional reservável enquanto essa restrição estiver ativa.

### Decisões que ainda faltam

- Sete durações: HIFU, Massagem Pedras Vital e cinco rituais Spa.
- Conflito de preço da barba masculina (20 € / aparente 30 €).
- Nome da combinação “meia perna + braço” versus “meia perna + buço”.
- Preço do corpo inteiro feminino e duração da combinação meia perna + virilha + axila.
- Classificação das massagens em Spa ou Estética Avançada / Corpo.
- Fotografias promocionais e colaboradoras habilitadas de todos os itens.
- Participantes e recursos dos rituais a dois/quatro mãos. O modelo atual de capacidade por colaboradoras não representa automaticamente dois recursos consumidos por uma única reserva. O plano propõe contacto prévio até esta questão ser validada.
- Bronzeamento Natural e Terapias Integrativas não têm novos serviços no JSON; não preencher com exemplos inventados.

As fotografias dos apontamentos e os textos ilustrativos das referências de layout **não** são imagens promocionais nem descrições clínicas aprovadas.

## Alterações técnicas preparadas

A migração V14 acrescenta apenas campos opcionais de catálogo e a chave única de importação. Não executa o JSON, não renomeia categorias e não altera/publica serviços existentes. A V14 será aplicada ao reiniciar o backend atualizado, não foi aplicada à base local durante esta tarefa.

O editor existente de Serviços permite escolher a área pública, Corpo/Rosto e contacto prévio. A área pública também permite classificar as cinco entidades antigas sem criar categorias na base local (que não tinha entidades Category); uma categoria antiga é opcional se uma área pública válida for indicada. Os cartões reutilizam `ServiceRow`, `Photo`, `Button`, `priceLabel` e `minutes`. O slider recebe os itens por props e usa scroll nativo com setas e teclado; não provoca atualizações React durante o scroll. A rota `/servicos/area/:area?grupo=corpo|rosto` preserva a seleção ao atualizar/partilhar, e as rotas numéricas antigas continuam suportadas.

Não foi criada uma página de detalhes fictícia nem um botão “Saber mais” sem destino. Os serviços reserváveis usam o fluxo já existente; os restantes mostram “Pedir informações”, com o telefone configurado em `site.ts`.

## Ficheiros de implementação

- Apresentação: `frontend/src/pages/Services.tsx`, `components/ServiceRow.tsx`, `components/TreatmentCategorySlider.tsx`, `styles/treatments.css`.
- Navegação partilhada: `frontend/src/lib/treatment-navigation.ts`, `pages/Home.tsx`, `components/DesktopNav.tsx`, `components/MobileNav.tsx`, `App.tsx`.
- Contrato/editor/reserva: `frontend/src/lib/api.ts`, `components/backoffice/forms/ServiceForm.tsx`, `components/backoffice/ServicesSofiaAdmin.tsx`, `components/backoffice/BookingFormDialog.tsx`, `pages/Book.tsx`.
- Persistência/restrições: `backend/src/main/java/com/clinica/booking/domain/Treatment.java`, `web/PublicController.java`, `web/OwnerController.java`, `service/BookingService.java`, `service/SlotService.java`, `service/CampaignService.java`, `backend/src/main/resources/db/migration/V14__treatment_public_catalog_fields.sql`.
- Verificação e preparação: `backend/src/test/java/com/clinica/booking/PublicCatalogIntegrationTest.java`, `scripts/prepare_catalog.py`, `scripts/test_prepare_catalog.py` e os ficheiros em `catalog/`.

A opção “Saber mais” não aparece porque não existe uma página de detalhe; a navegação de reserva mantém o ID do serviço. Não foram criados endpoints de importação em massa nem um segundo fluxo de marcação.

## Verificações executadas

- TypeScript (`tsc --noEmit`) e build Vite concluídos.
- 51 testes de backend passaram em H2 e numa base PostgreSQL isolada, incluindo bloqueio de reservas/horários/ofertas de serviços de contacto e persistência da área/subcategoria no editor.
- 3 testes do preparador de catálogo passaram: chaves repetidas, correspondências estáveis, manutenção dos valores originais, preservação de durações ausentes e ausência de aprovação automática.
- Navegador: grelha de três colunas no computador, duas no tablet, cartões horizontais a 320/375/390/430 px, ausência de overflow, slider/setas/teclado, filtro Corpo/Rosto, URL preservada no reload, preço português, serviço de contacto sem reserva direta e seis ligações da Home. Os testes visuais usam dados simulados exclusivamente para validar o layout; não publicam esses conteúdos.
- Base local original verificada sem alterações: cinco serviços, zero entidades Category e esquema ainda na V13. O PostgreSQL foi iniciado apenas para a leitura e testes isolados; não foi aplicado o catálogo à base instalada.
