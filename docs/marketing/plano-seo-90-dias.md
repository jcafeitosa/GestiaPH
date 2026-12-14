---
title: Plano de SEO orgânico — 90 dias (es-CO)
status: proposta-cmo
owner: CMO
updated: 2026-12-10
---

# Plano de SEO orgânico — 90 dias (es-CO)

**Documento interno.** Textos de título, meta description e corpo das páginas são propostos em espanhol colombiano (es-CO), mas nenhum deles vai a produção pública antes do fechamento do gate G-LEGAL-MKT.

**Base:** [estratégia de marketing v1](estrategia-marketing-2026-12.md), seção 4, item 3, e seção 9, item 5 (decisão do CEO de 2026-12-10: SEO orgânico e analytics self-hosted sem cookies, sem custo). [GTM Colômbia](../archive/2026-12/programa/gtm-es-co.md), seção SEO 90 días. [Revisão de marketing do CMO](../archive/2026-12/revisao/2026-12-10-cmo.md), achados P0 e P1 citados abaixo. [Copy interino](../product/copy-marketing-interino-es-co.md) e sua lista PROIBIDO.

**Regra de dados:** este plano não contém volume de busca, dificuldade de palavra-chave nem dado de mercado. Onde falta dado, está escrito **volume a medir**, com o método de medição na seção 6.

**Marcação de pendência jurídica:** todo texto que faça afirmação nova (inclusive sobre PQRS, privacidade ou prazos) leva **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]** até o parecer externo.

---

## 1. Objetivo e restrições

### 1.1 Objetivo

Construir, em 90 dias, a base de conteúdo de SEO orgânico para o público colombiano que decide ou influencia a compra de software de propiedad horizontal: administradoras (track A, primeiro comprador, decisão 1 do CEO) e conselhos de conjuntos únicos (track B). O objetivo é deixar páginas prontas, revisadas e indexáveis no momento em que o gate abrir, sem prometer posição, tráfego ou número de demos.

### 1.2 Restrições

| # | Restrição | Origem | Efeito neste plano |
| --- | --- | --- | --- |
| R1 | **Gate G-LEGAL-MKT aberto.** Nada vai a produção pública até fechar | [Revisão CMO](../archive/2026-12/revisao/2026-12-10-cmo.md), P0-7 | Todo conteúdo fica em staging com `noindex`. Publicação só após decisão expressa de CEO e Julio |
| R2 | Analytics self-hosted, sem cookies e sem rastreador de terceiros | Decisão 5 do CEO; P1-15 | Medição via Search Console e analytics sem cookie. Nenhum pixel de ads |
| R3 | Sem gasto pago. Qualquer gasto exige aprovação de Julio, com proposta e valores | Decisão 5 do CEO | Sem campanha paga para acelerar indexação ou palavra-chave. Sem ferramenta paga de keyword sem aprovação |
| R4 | Sem claims legais ou fiscais garantidos (Ley 675, DIAN, NIIF, validade de assembleia, cobrança garantida) | Copy interino, lista PROIBIDO P1 a P6 | Os clusters falam de operação, registro e trazabilidade |
| R5 | PQRS sem prazo legal. Páginas só falam de radicado e trazabilidade | Solicitação do CEO; [matriz PQRS](../product/matriz-pqrs-tipos-plazos.md) marcada como gate G-LEGAL-PQRS | Nenhum «plazo de respuesta» em título, meta, corpo ou FAQ |
| R6 | Nenhum preço, faixa de preço ou calculadora (decisão 3) | Decisão 3 do CEO; P0-3 | Sem número de preço em nenhuma página do plano |
| R7 | Sem depoimento, logo ou número de caso sem autorização escrita e piloto concluído | Estratégia, guardrail de dados de cliente; P1-16 | Páginas de prova social ficam fora do plano até haver autorização |
| R8 | Contador e programa de contadores congelados até o módulo fiscal (M13) estar completo | Decisão 4 do CEO; P1-10 | Nenhum cluster de contador nesta janela |

**Nota de validade do copy interino.** O front matter de [copy interino](../product/copy-marketing-interino-es-co.md) indica `valid_until: dictamen externo o 2027-06-30 (lo que ocurra primero)` e foi renovado em 2026-12-10 sobre fontes oficiais colombianas. Continua sendo copy interino: exige checklist L2 do asesor e não entra em domínio público antes do fechamento do G-LEGAL-MKT.

---

## 2. Pré-requisitos técnicos

Sem estes itens, nenhuma página deste plano deve ser indexada. Os números são os do relatório do CMO. Os itens de engenharia são propostos ao CTO; a verificação do estado atual foi feita por leitura do repositório.

| Pré-requisito | Item do relatório | Estado observado no repositório (2026-12-10) | Dono |
| --- | --- | --- | --- |
| Layout base compartilhado (`layouts/Base.astro`), head centralizado e reutilizável por página de cluster | P1-11 | Não existe. Só `src/pages/index.astro`, com head inline | Engenharia (ux-shadcn) |
| `sitemap` e `robots.txt`. `robots.txt` com `Disallow` enquanto o gate estiver aberto | P1-12 | Não verificado em `public/` (só existe `public/product`). Integração de sitemap não está em `astro.config.mjs` | Engenharia |
| JSON-LD: Organization, SoftwareApplication **sem preço**, FAQPage | P1-13 | Não existe | Engenharia + CMO (conteúdo) |
| Open Graph e Twitter completos; OG 1200×630; hreflang `es-CO` | P1-13 | Incompleto em `index.astro` | Engenharia |
| Páginas legais: política de tratamiento de datos, términos, canal de consultas/reclamos e identificação da empresa | P0-6 | Não existem. Texto final depende de dictamen | Julio (jurídico) + Engenharia (rotas) |
| `noindex` e `X-Robots-Tag: noindex` fora de produção; build que falha sem `PUBLIC_SITE_URL` válido em https | P0-9 | Parcial. `astro.config.mjs` já lança erro sem `PUBLIC_SITE_URL`. O `Dockerfile` ainda tem default `localhost` | SRE + Engenharia |
| Cabeçalhos de segurança no nginx (HSTS, CSP, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors) | P0-8 | Nenhum `add_header` em `nginx.conf` | SRE |
| Liberar o host do analytics na CSP; analytics self-hosted sem cookies instalado | P1-15 | Não instalado | SRE + CMO (declaração na política) |
| Imagens otimizadas (`astro:assets`, AVIF/WebP) e LCP com prioridade no tema ativo | P1-14 | PNG sem otimização (≈ 2,3 MB) | Engenharia |
| Slug em espanhol: `/registro` com 301 de `/cadastro` | P1-6 | `/cadastro` ainda ativa em `index.astro` | Engenharia |
| Copy da home alinhada ao que o produto entrega (pré-condição de linkagem interna) | P0-1 a P0-5, P1-9 | Pendente, conforme relatório | CMO + ux-shadcn |
| Estado de cada módulo declarado na copy (disponível no piloto ou em desenvolvimento) | P0-5 | Pendente | CMO + Produto |

**Ambiente de staging.** Todas as páginas deste plano são publicadas primeiro em staging, com `noindex` e sem entrada no sitemap público. Verificação: `curl -I` do staging deve mostrar `X-Robots-Tag: noindex`; o `robots.txt` deve ter `Disallow: /`.

**Estado de implementação (2026-12-14).** Feitos: layout base compartilhado (`apps/marketing/src/layouts/Base.astro`), `robots.txt` e `sitemap.xml`, JSON-LD (Organization, WebSite, SoftwareApplication, FAQPage, BreadcrumbList), Open Graph 1200×630 com logo, hreflang `es-CO`, imagens com `astro:assets` (AVIF/WebP) e páginas pilar dos seis clusters em `apps/marketing/src/pages/[cluster].astro`. Pendentes: texto jurídico final (G-LEGAL-MKT), `/registro` com 301 de `/cadastro`, analytics self-hosted instalado e revisão jurídica de cada página antes de indexar.


---

## 3. Clusters

Os seis clusters pedidos. Para cada um: intenção de busca, página pilar e artigos de apoio (títulos provisórios em es-CO, sujeitos a revisão), e o estado real do produto.

Os termos de busca são hipóteses de trabalho. **Volume a medir** em todos. A coluna de intenção descreve o que o leitor procura, não um número.

Fontes do estado do produto: `apps/api/src/app.ts` (rotas registradas) e `apps/api/src/db/schema.ts`. Estado **em desenvolvimento** = rota ou fluxo não encontrado no código.

### 3.1 Portería digital

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Quem busca controle de portería para conjunto residencial ou administradora: registro de visitantes, control de acceso, portería con QR. Intenção comercial e informativa |
| Termos (hipóteses) | «control de visitantes conjunto residencial», «portería digital propiedad horizontal», «registro de visitantes edificio Colombia» |
| Volume | volume a medir |
| Página pilar | `/porteria-digital-propiedad-horizontal` — título provisório: «Portería digital para propiedad horizontal en Colombia» |
| Artigos de apoio | (1) «Cómo llevar el registro de visitantes del conjunto sin libreta» (2) «Qué datos conviene registrar en la portería y cuáles no» [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente — tratamiento de datos] (3) «Portería y administradora: un registro por conjunto, un panel para varios» |
| Estado do produto | **Parcial.** `GET /v1/porteria/visitors` existe (consulta). Não há rota de criação de visita em `app.ts`; **registro de acceso: verificar com engenharia** antes de escrever «registro» como funcionalidade. «Turnos» de portería: **em desenvolvimento** (P0-4). Control de acceso por hardware (IoT, citofonía): **em desenvolvimento**, sem claim de certificação (PROIBIDO P5) |
| CTA | Solicitar piloto (formulário ou canal comercial, decisão 2) |

### 3.2 PQRS con radicado

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Administradora ou consejo que busca forma de registrar peticiones, quejas y reclamos con número de seguimiento. **Sem prazo legal na intenção ou na página** (R5) |
| Termos (hipóteses) | «PQRS propiedad horizontal», «radicado PQRS conjunto residencial», «cómo llevar PQRS en conjunto» |
| Volume | volume a medir |
| Página pilar | `/pqrs-con-radicado-propiedad-horizontal` — título provisório: «PQRS con radicado para administradoras y conjuntos» |
| Artigos de apoio | (1) «Qué es el radicado de una PQRS y por qué sirve» (2) «Trazabilidad de una PQRS: asignación, estado y cierre» (3) «Cómo presentar un informe de PQRS al consejo» (4) «Plantilla configurable de tipos de PQRS para su conjunto» [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente — tipos e plazos: sem plazo legal no texto] |
| Estado do produto | **Implementado na API:** `POST /v1/pqrs`, `GET /v1/pqrs`, `GET /v1/pqrs/:id`, `PATCH /v1/pqrs/:id/status`. Radicado numérico por copropiedad, único e não reutilizado (`schema.ts`). Estados: radicado, en investigación, en trámite, cerrado, archivado. **Em desenvolvimento:** consulta **pública** de estado pelo número de radicado. O site (`index.astro`) diz «consulta su estado con el número de radicado»: a rota encontrada exige sessão. Corrigir a copy ou confirmar a rota antes de publicar |
| CTA | Solicitar piloto |

### 3.3 Reservas de zonas comunes

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Conjunto que quer reservar salón social, zonas deportivas o parqueaderos de visita sin llamadas ni grupos de WhatsApp |
| Termos (hipóteses) | «reserva salón social conjunto», «reservas zonas comunes propiedad horizontal», «software reservas conjunto residencial» |
| Volume | volume a medir |
| Página pilar | `/reservas-zonas-comunes` — título provisório: «Reservas de zonas comunes para su conjunto» |
| Artigos de apoio | (1) «Reglas de reserva de zonas comunes que el consejo puede configurar» (2) «Cómo evitar choques de reserva en el salón social» (3) «Reservas y registro de uso: qué queda en el historial» |
| Estado do produto | **Parcial.** `GET /v1/common-areas`, `GET /v1/reservations`, `POST /v1/reservations` existem. Fluxo de **aprovação** de reserva e regras de cobrança: não confirmados (não citar). Cobrança de reserva: **em desenvolvimento** |
| CTA | Solicitar piloto |

### 3.4 Multi-copropiedad para administradoras

Cluster central do track A (decisão 1). O argumento de venda precisa ser exatamente o que o produto faz.

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Administradora com vários conjuntos que busca um sistema único para operar todos. Intenção comercial forte |
| Termos (hipóteses) | «software administradora de propiedad horizontal», «administrar varios conjuntos software», «software para administradoras de conjuntos Colombia» |
| Volume | volume a medir |
| Página pilar | `/software-para-administradoras-multiconjunto` — título provisório: «Software para administradoras con varios conjuntos en Colombia» |
| Artigos de apoio | (1) «Un acceso, varios conjuntos: cómo organiza la administradora su portafolio» (2) «Estandarizar portería y PQRS entre conjuntos» (3) «Qué preguntar a un proveedor antes de contratar para su portafolio» (4) «Onboarding de un portafolio: qué se configura primero» |
| Estado do produto | **Implementado:** `GET /v1/session/memberships` e `POST /v1/session/active-coproperty` (troca de copropiedade ativa). **Em desenvolvimento:** painel agregado do portafolio (P1-9). Usar só «un acceso, varios conjuntos» até existir painel. Não usar «un panel para todos sus conjuntos» |
| CTA | Solicitar piloto (demo multi-copropiedad com dados de teste) |

### 3.5 Gobierno del consejo y aprobaciones

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Consejo de administración que busca registrar decisiones, votaciones y seguimiento de obligaciones sin depender del chat |
| Termos (hipóteses) | «consejo de administración conjunto residencial software», «votaciones consejo propiedad horizontal», «actas consejo de administración digital» |
| Volume | volume a medir |
| Página pilar | `/gobierno-consejo-aprobaciones` — título provisório: «Gobierno del consejo: aprobaciones y seguimiento para el conjunto» |
| Artigos de apoio | (1) «Cómo registrar una votación del consejo con trazabilidad» (2) «Calendario de vencimientos que registra la administración» [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente — não calcula plazos legais] (3) «Qué información llevar al consejo en la asamblea» |
| Estado do produto | **Implementado:** `GET /v1/council/dashboard-summary`, `GET /v1/governance/approvals`, `POST /v1/governance/approvals/:id/vote`, `GET /v1/governance/rendicion-status`, `GET /v1/obligations`. **Sem comprovação:** quórum e efeito jurídico da votação. Texto deve dizer «registro de votos»; não «decisión válida» (PROIBIDO P3). Assembleia: só «soporte documental», sem garantia de validade |
| CTA | Webinar para consejo (track B) e solicitar piloto |

### 3.6 Paquetería

| Campo | Conteúdo |
| --- | --- |
| Intenção de busca | Conjunto ou administradora que quer saber qué paquetes están pendientes de entrega por unidad |
| Termos (hipóteses) | «control de paquetería conjunto residencial», «paquetes pendientes propiedad horizontal», «recepción de paquetes conjunto» |
| Volume | volume a medir |
| Página pilar | `/paqueteria-conjunto-residencial` — título provisório: «Control de paquetería por unidad para su conjunto» |
| Artigos de apoio | (1) «Cómo avisar al residente que tiene un paquete sin llamar a la portería» (2) «Paquetes pendientes por unidad: qué ve el consejo» (3) «Paquetería y portería: un solo registro» |
| Estado do produto | **Parcial.** Só `GET /v1/parcels/pending` (consulta de pendentes por unidad). **Em desenvolvimento:** registro de recepção e de entrega, aviso ao residente. Não escrever «recibidos y entregados» (P0-4) |
| CTA | Solicitar piloto |

### 3.7 Clusters fora da primeira onda

| Tema | Motivo para ficar de fora nos 90 dias |
| --- | --- |
| Mora y cartera / paz y salvo | Aparece no calendário do GTM (semanas 5 a 6), mas o centro de cobrança (M22) está restrito por PROIBIDO P4 e não há rota de cartera em `app.ts`. Entra só após revisão de produto e jurídica |
| Comparativa de software PH en Colombia | Aparece no calendário do GTM (semanas 7 a 8). Bloqueada até corrigir preços de concorrentes sem fonte (P1-17) e os claims da battlecard que citam capacidades inexistentes (P0-10). Ver regras da seção 4 |
| Programa de contadores | Congelado pela decisão 4 |
| Marketplace do conjunto (M27 a M30) | Mensagem secundária, sem cluster de SEO (estratégia, seção 4, item 6) |

---

## 4. Regras de conteúdo

### 4.1 E-E-A-T (experiência, autoria, confiança)

- Cada página tem autor institucional: «Equipo GestiaPH» com razão social e contato reais, na página e no rodapé. Sem autor fictício e sem foto de pessoa que não autorizou.
- Afirmação sobre funcionalidade só entra se o estado foi conferido no código e marcado no inventário da seção 3. Se a funcionalidade está «em desenvolvimento», o texto diz isso.
- Conteúdo explica processo e registro. Não promete resultado (de cobrança, de prazo, de validade de decisão).
- Toda página de cluster linka para a política de privacidade e para a página de termos, após essas páginas existirem (P0-6).
- Data de revisão visível em cada artigo (`updated`).

### 4.2 Prova social

- Sem depoimentos inventados. Nenhum depoimento, nome de cliente, logo ou número de caso entra em qualquer página do plano.
- Antes do piloto concluído e com autorização escrita, nenhuma prova social é usada. Até lá a página diz «piloto de 60 días» sem nomear cliente.
- Se um depoimento real vier depois, passa por autorização escrita do cliente e revisão de CMO e Julio antes de publicar.

### 4.3 Comparativas

- Só fatos verificáveis, com **fonte e data de captura** em cada linha (preço público capturado, funcionalidade documentada pelo próprio fornecedor).
- Coluna «Estado hoje» obrigatória para GestiaPH, com o mesmo rigor do inventário da seção 3. Nenhum módulo em «desenvolvimento» aparece como disponível (P0-10).
- Nenhuma marca de terceiro em título, meta, URL ou palavra-chave paga sem revisão jurídica.
- Preços de concorrentes divergem entre documentos (P1-17). Antes de qualquer comparativa, consolidar fonte única com data e «reverificar».
- Sem preço de GestiaPH na comparativa (R6).

### 4.4 Títulos, metas e linguagem

- Espanhol colombiano, tratamento **usted** para público B2B (decisão de P1-7 a confirmar).
- Title até 60 caracteres, com «Colombia» e o benefício concreto. Meta description sem promessa legal.
- Termos proibidos em qualquer título, meta, corpo ou FAQ: «Ley 675», «cumplimos», «garantizamos», «DIAN», «NIIF», «certificado», «validez de asamblea», «cobranza garantizada», «plazo legal», «condominio» como ator (P1-4).
- Lista completa de proibidos: copy interino, PROIBIDO P1 a P6.

### 4.5 Jurídico provisório

- Todo texto que afirme algo sobre lei, prazo, tratamento de dados ou validade recebe a marca **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]** no rascunho.
- A marca sai somente após parecer externo e decisão registrada de Julio (ou do advogado designado).
- A marca não autoriza publicação. Só o fechamento de G-LEGAL-MKT autoriza.

### 4.6 Processo de escrita

1. Brief com intenção, pilar, apoio, estado do produto e CTA (uma página de uma folha).
2. Rascunho em PT-BR interno, com copy final em es-CO.
3. Revisão de copy contra a lista PROIBIDO (CMO).
4. Revisão de estado do produto contra o código (engenharia confirma).
5. Revisão jurídica provisória (marca de pendência).
6. Publicação em staging com `noindex`.

---

## 5. Calendário de 90 dias

Semana 1 começa na segunda-feira 14/12/2026, **condicionada à aprovação deste plano pelo CMO e pelo CEO**. As entregas são verificáveis: cada uma tem critério de aceite que pode ser conferido por alguém que não escreveu.

### Sprint 1 — semanas 1 a 4 (14/12/2026 a 08/01/2027): fundação e pesquisa

| Semana | Entrega | Critério de aceite verificável | Dono |
| --- | --- | --- | --- |
| 1 | Plano aprovado e registrado (esta versão) com decisão do CEO sobre validade do copy interino | Registro de decisão no GTM ou no histórico do CEO | CMO, CEO |
| 1 | Pedido de parecer externo com lista de páginas, claims e este plano anexados | Pedido enviado a Julio com lista de itens da seção 4.5 | CMO, Julio |
| 1 a 2 | Pesquisa de palavras-chave com ferramentas gratuitas (sugestões de busca, Google Trends, PAA observado manualmente) | Planilha com termo, fonte, data e campo «volume a medir» ou número com fonte. Nenhum número sem fonte | CMO |
| 2 | Inventário de estado do produto de cada cluster (seção 3) conferido com engenharia | Documento assinado por engenharia com cada linha marcada disponível, parcial ou em desenvolvimento | CMO, CTO |
| 2 a 3 | Pré-requisitos técnicos de staging: layout base, `noindex`, `robots.txt` com Disallow, sitemap em staging | `curl -I` no staging com `X-Robots-Tag: noindex`; `robots.txt` com Disallow | CTO, SRE |
| 3 | Cabeçalhos de segurança no nginx e falha de build sem `PUBLIC_SITE_URL` (P0-8, P0-9) | Teste de cabeçalhos com `curl -I` e build que falha sem a variável | SRE |
| 3 a 4 | Briefs das 6 páginas pilar (seção 3) | 6 briefs aprovados pelo CMO, cada um com intenção, apoio, estado e CTA | CMO |
| 4 | Revisão de conteúdo do pilar de PQRS e do pilar de portería contra a lista PROIBIDO | Relatório de revisão sem termo proibido e sem prazo legal | CMO |

### Sprint 2 — semanas 5 a 8 (11/01/2027 a 05/02/2027): conteúdo e medição em staging

| Semana | Entrega | Critério de aceite verificável | Dono |
| --- | --- | --- | --- |
| 5 | Rascunho das 6 páginas pilar em es-CO, em staging, com `noindex` | 6 URLs de staging que respondem 200 e têm `noindex` | CMO, ux-shadcn |
| 5 a 6 | Artigos de apoio (3 a 5 por cluster, seção 3) em rascunho | Lista de artigos com status e revisão de PROIBIDO aplicada | CMO |
| 6 | JSON-LD (Organization, SoftwareApplication sem preço, FAQPage) e Open Graph 1200×630 | Validador de dados estruturados sem erro em staging; sem campo de preço | Engenharia |
| 6 | Analytics self-hosted sem cookies instalado em staging, com declaração na política (P1-15) | Requisição de staging sem cookie de terceiro; declaração revisada | SRE, CMO |
| 7 | Páginas legais em rascunho (privacidade, términos, canal de consultas e reclamos) com marca provisória | Páginas em staging com marca de pendência e linkadas no rodapé | Julio, engenharia |
| 7 | Imagens otimizadas e LCP com prioridade no tema ativo (P1-14) | Relatório de performance do staging com LCP medido e imagens em AVIF ou WebP | Engenharia |
| 8 | Revisão jurídica de PQRS e portería (parecer externo ou resposta de Julio) | Parecer arquivado; itens não aprovados removidos das páginas | Julio |

### Sprint 3 — semanas 9 a 12 (12/02/2027 a 05/03/2027): decisão de gate e primeira publicação

| Semana | Entrega | Critério de aceite verificável | Dono |
| --- | --- | --- | --- |
| 9 | Decisão de gate: G-LEGAL-MKT fechado ou não. **Sem decisão, nada sai de staging** | Registro de decisão do CEO e de Julio | CEO, Julio |
| 9 a 10 | Se o gate fechar: publicação do pilar de PQRS e do pilar de portería, com sitemap público e `robots.txt` liberado | URLs públicas com canonical https correto; sitemap enviado | CMO, SRE |
| 10 | Search Console configurado no domínio de produção e sitemap enviado | Propriedade verificada; sitemap com status «sucesso» | CMO |
| 10 a 11 | Pilares de multi-copropiedad e gobierno do consejo publicados se aprovados, com copy que não promete painel agregado | Revisão de copy com a seção 3.4 e 3.5 | CMO |
| 11 | Linkagem interna entre pilares e artigos, e link da home para os pilares | Mapa de links conferido, sem página órfã | CMO, engenharia |
| 12 | Relatório de linha de base e decisão sobre metas (seção 6) | Relatório com números observados e metas propostas para aprovação do CEO | CMO |

**Se o gate não fechar até a semana 9:** o calendário segue em staging. Sprint 3 vira preparação para a publicação e a linha de base é coletada com as ferramentas da seção 6 que não dependem de site no ar.

---

## 6. Medição

### 6.1 Princípio

Nenhuma meta numérica entra em documento externo nem em apresentação antes de existir linha de base. O GTM traz metas (20 a 30 palavras-chave no top 20, 3 backlinks, 8 a 12 demos por mês ao mês 4). **Essas metas não são adotadas aqui.** Ficam como hipóteses do GTM até decisão do CEO com base na linha de base.

### 6.2 KPIs

| KPI | Definição | Fonte | Meta |
| --- | --- | --- | --- |
| Impressões orgânicas por cluster | Impressões no Google para as páginas de cada cluster | Google Search Console | Sem meta; linha de base na semana 12 |
| Cliques orgânicos por cluster | Cliques para as páginas de cada cluster | Google Search Console | Sem meta |
| Posição média dos termos-alvo | Posição média por termo do cluster | Google Search Console | Sem meta |
| Cobertura de indexação | Páginas indexadas versus enviadas no sitemap | Google Search Console | Sem meta; objetivo qualitativo: nenhuma página de staging indexada |
| Sessões orgânicas por página pilar | Visitas vindas de busca orgânica | Analytics self-hosted sem cookies | Sem meta até linha de base |
| Visitas à página de piloto a partir de páginas de cluster | Cliques para o CTA de piloto | Analytics self-hosted (evento sem dado pessoal) | Sem meta |
| Pedidos de piloto originados em páginas orgânicas | Formulários de piloto com origem orgânica | CRM (a definir) | Sem meta; definição do CRM pendente |
| Erros de rastreamento e cabeçalhos | Páginas com erro 4xx/5xx, sem `noindex` no staging, sem cabeçalho de segurança | Verificação técnica periódica (`curl`) | Zero erros críticos |

### 6.3 Como medir com ferramentas gratuitas, antes do site no ar

| Necessidade | Método | Limite |
| --- | --- | --- |
| Volume relativo de termo | Google Trends, país Colômbia (dado relativo, não volume absoluto) | Não é volume de busca |
| Sugestões de busca | Campo de busca do Google em Colômbia (es-CO), anotando sugestões com data | Observação manual, sem volume |
| Perguntas relacionadas | People Also Ask, anotado manualmente com data e consulta | Observação manual; resultado varia por usuário |
| Concorrentes na SERP | Busca manual com janela anônima, registrando as primeiras páginas com data | Uma amostra; não é série histórica |
| Volume absoluto | **volume a medir** com ferramenta de palavra-chave. Qualquer ferramenta paga exige aprovação de Julio (R3) | Sem ferramenta paga, sem número absoluto |

### 6.4 Após o site no ar

- Search Console: impressões, cliques e posição por página e termo, com dado a partir da publicação.
- Analytics self-hosted: sessões orgânicas e eventos, sem cookie e sem identificador pessoal.
- Revisão mensal com CMO. Revisão de meta só após 3 meses de dado no Search Console.

---

## 7. Riscos e dependências

### 7.1 Riscos

| # | Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| K1 | Página indexada por engano antes do gate fechar | Média (P0-9 aberto) | Alto: claim jurídico público | `noindex` em staging, `Disallow` no `robots.txt`, falha de build sem variável, verificação de cabeçalhos antes de cada deploy |
| K2 | Copy promete funcionalidade que não existe (painel agregado, consulta pública de radicado, registro de entrega) | Alta, já há casos no site | Alto: promessa falsa em demo e em SEO | Inventário da seção 3 como fonte; revisão de estado por engenharia antes da publicação |
| K3 | Claim legal ou prazo de PQRS entra no texto | Média | Alto: viola R4 e R5 | Lista PROIBIDO; marca de pendência; parecer externo antes de publicar |
| K4 | Copy interino renovado (2026-12-10) até dictamen ou 2027-06-30, mas ainda sem checklist L2 | Média | Médio | Checklist L2 do asessor antes de publicar |
| K5 | Comparativa com preço de concorrente desatualizado ou sem fonte | Alta (P1-17) | Médio a alto: risco de reclamação | Não publicar comparativa até fonte única com data; fora da primeira onda |
| K6 | Analytics com cookie ou rastreador de terceiro sem consentimento | Baixa se o plano for seguido | Alto: viola decisão 5 e a privacidade | Analytics self-hosted sem cookie; revisão de requisições do staging |
| K7 | Expectativa de resultado orgânico em 90 dias | Alta | Médio: pressão por gasto pago (R3) | Medir o que existe; não prometer posição. Dado de Search Console só após publicação |
| K8 | Imagens e performance ruins prejudicam LCP | Média (P1-14) | Médio | Otimização em sprint 2 |
| K9 | Gate fecha tarde e o calendário escorrega | Média | Médio | Sprint 2 produz tudo em staging; publicação é só troca de ambiente e `noindex` |

### 7.2 Dependências

| Dependência | Quem | Entregas que dependem | Até quando |
| --- | --- | --- | --- |
| **Engenharia (CTO)** | Layout base, sitemap, `robots.txt`, JSON-LD, OG, rotas `/registro` com 301, imagens, staging com `noindex` | Sprints 1 a 3, todas as páginas | Semana 3 para staging; semana 6 para dados estruturados |
| **Jurídico (Julio e dictamen externo)** | Páginas legais (P0-6), revisão de PQRS e portería, decisão de validade do copy interino, decisão de gate (P0-7) | Publicação de qualquer página; sprint 3 | Parecer até a semana 8; decisão de gate na semana 9 |
| **SRE** | Cabeçalhos de segurança (P0-8), analytics self-hosted e CSP, TLS e HSTS no proxy se existir, redirect de `www` (P2) | Sprint 1 (cabeçalhos), sprint 2 (analytics) | Semana 3 e semana 6 |
| **CEO** | Decisão de gate, validade do copy interino, aprovação de gasto pago (se houver) | Sprint 3; qualquer gasto | Semana 1 e semana 9 |
| **Produto** | Confirmação do estado dos módulos (seção 3), do painel agregado (P1-9) e da consulta pública de radicado | Pilares e copy de funcionalidade | Semana 2 |
| **Cliente piloto** | Prova social com autorização escrita | Nenhuma página do plano depende disso; só ganho posterior | Após go-live e piloto |

### 7.3 Itens fora deste plano

- Campanha paga, remarketing e qualquer pixel de terceiro.
- Freemium para residente e marketplace como cluster.
- Publicação de preços e calculadora (decisões 3 e R6).
- Clusters de contador e de mora até as condições da seção 3.7.

---

## Referências internas

- [Estratégia de marketing v1](estrategia-marketing-2026-12.md)
- [GTM Colômbia](../archive/2026-12/programa/gtm-es-co.md)
- [Revisão de marketing do CMO, 2026-12-10](../archive/2026-12/revisao/2026-12-10-cmo.md)
- [Copy marketing interino es-CO](../product/copy-marketing-interino-es-co.md)
- [Matriz PQRS (gate G-LEGAL-PQRS)](../product/matriz-pqrs-tipos-plazos.md)
- [Battlecards es-CO](../product/battlecards-competencia-es-co.md)

## Decisões do CEO que ajustam este plano (2026-12-10, [DECIDIDO-CEO 2026-12-10, revogável])

- **PQRS:** o conteúdo não promete consulta pública de PQRS por radicado. Texto padrão: «consulta con su cuenta» (a consulta exige login; tratamiento usted). Vale para páginas pilar, artigos e metadescrições.
- **Copy interino:** renovado em 2026-12-10 até dictamen ou 2027-06-30 como [RESOLVIDO-PROVISÓRIO] com base em fontes oficiais. Nenhum conteúdo novo vai a produção pública antes do checklist L2 e do fechamento do G-LEGAL-MKT.
