---
modulo: M69
estado: parcial
completude: 40
dono: ARQ
prioridade: P2
---

# M69 Intranet del residente por copropiedad: especificação técnica (proposta)

> **Estado auditado (2026-12-12):** `parcial` · 40% · P2 · dono ARQ — [índice único de módulos](../../modulos/README.md). Posts+auditoria (0083), agenda/RSVP/ICS (0102), 4 telas; clasificados/cursos/IA só spec; código sem debate/`pronto`. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **Estado honesto:** código mergeado sem debate/`pronto`; continua proposta até o debate. Fronteira M6×M69 (aviso oficial × intranet) pendente de decisão, recomendação SD na auditoria.

Estado de preparação: `documentado` (proposta). Não é `pronto`: debate de 15 papéis pendente, decisões `D-n` pendentes e pareceres jurídicos marcados.
Estado de evidência: `spec-only` para os itens novos. O shell de residente já existe em `apps/web` (ex.: `apps/web/src/locales/es-CO/residente.ts`), mas sem as features aqui descritas.
Estende: M6 (comunicaciones), M1 (directorio), M7 (reservas), M14 (dashboards), M16 (documentos), M19 (IA y canales), M24 e M43 (proveedores), M27 e M30 (vitrina y catálogo de parceiros), M25 (convivencia), M32 (rendición y transparencia), M35 (finanzas), M51 (locación de espacios), M65 (LiveKit, intercom).
Decisões de origem: pedido de Julio Cezar (2026-12-10), via coordenador como CEO delegado. **Todas as decisões deste documento são revogáveis por Julio.**
Gates novos propostos: **G-CURSOS** (certificados e conteúdo de terceiros), **G-AFILIADOS** (programas de afiliados, divulgação e comissões, ver seção 1.3), **G-INTRANET** (conteúdo publicado e permissões por rol), **G-REGLAMENTO-REGLAS** (regras de moderação configuráveis, ver seção 6), **G-CLASIFICADOS** (anúncios entre residentes, ver seção 4). Gates existentes que bloqueiam: G-TENANT, G-MARKETPLACE, G-ADS, G-IA, G-LEGAL-COMMS-HORARIO, G-MOBILE-STORE, G-PAY.

---

## 1. Escopo

A intranet é a home autenticada do residente dentro de uma copropiedad. Cada copropiedad tem a sua; nada cruza entre copropiedades (`coproperty_id` em toda tabela e RLS, como no resto do produto).

Entra (proposta):
- **Información y utilidades:** novedades e comunicados (publicados pela administração), contactos útiles (portería, emergencias, administración, plantón), normas de convivencia vigentes, horarios de zonas comuns, documentos publicados (reglamento, actas aprobadas, presupuesto).
- **Eventos y agendas:** calendário da copropiedad (asambleas, mantenimientos, reuniones, eventos sociales), reservas de zonas comuns (M7) e exportação ICS / integração com Google Calendar (M38).
- **Transparencia y prestación de cuentas en tiempo real:** estado de cartera agregada, ejecución presupuestal, cierre mensual e fondos, a partir de M32 e M35, sempre com estado de publicação (`borrador`, `publicado`, `aprobado por asamblea`) e sem dados pessoais de outros residentes.
- **Notificaciones:** in-app, e-mail e push (quando a app de residentes estiver em loja), com preferências por tipo. Todas as notificações administrativas seguem a janela de contato de M6 e de G-LEGAL-COMMS-HORARIO.
- **Marketplace de prestadores cadastrados:** vista de prestadores que **consome o M27 (vitrina) por API**, com vetting em M24/M43 e catálogo aprovado em M30. A intranet não tem modelo próprio de prestadores nem de reseñas (seção 3).
- **Clasificados:** (a) área exclusiva para venda e aluguel de apartamentos, restrita a residentes e proprietários da copropiedad; (b) área para venda de objetos e serviços entre residentes, habilitada só quando o reglamento permitir (seção 4).
- **Cursos:** LMS-lite com cursos para residentes (convivencia, seguridad y evacuación, uso de áreas comunes), cursos de prestadores cadastrados e da administradora, certificados quando aplicável e cursos gratuitos ou pagos (seção 1.1).
- **Centro documental:** todos os documentos da copropiedad disponíveis conforme o rol: actas, reglamento/regimento, manuales, políticas, seguros e estados financieros, com versionamento, busca e acesso por papel (seção 1.2).
- **Demais serviços:** parqueadero (M56), paquetería (M4), intercom (M65), PQRS (M5), SAC (M33), convivência (M25), seguros (M26) e espaços ociosos (M51), todos como cartões de atalho da intranet.
- **IA do dashboard do residente:** assistente com fontes (seção 8).

Não entra:
- Rede social aberta, feed de terceiros ou chat livre entre residentes sem moderação. Mensagens diretas entre residentes ficam fora desta fase.
- Anúncios de terceiros não-prestadores (isso é M29, somente Capa C e G-ADS).
- Perfil de residente visível a outros residentes além de nome e unidade quando o próprio residente autorizar.
- Decisão automática de sanção, bloqueio de acesso ou cobrança a partir de qualquer conteúdo publicado (ver seção 6 e PA-138).

Público: P-RES (residente, proprietário e arrendatário), P-CON (consejo), P-ADM (administração da copropiedad), P-ADM-EXT (administradora com mandato, somente leitura de agregados e moderação quando delegada), P-PRV (prestador cadastrado, somente o próprio perfil).

Jurisdição: `CO`. Regras legais entram como dado (`jurisdiction_rule`, `country_code`), nunca como constante no código.

---

### 1.1 Cursos (LMS-lite)

- Modelo: curso (`course`) com módulos, aulas em vídeo ou texto, avaliação e certificado. Escopo por `coproperty_id` e, opcionalmente, por rol ou por unidade.
- Origem do curso: a própria copropiedad (ex.: evacuación), a administradora com mandato, ou um prestador cadastrado (seção 3). Prestador só publica curso se a categoria estiver aprovada e o conteúdo passar pela moderação da seção 6.
- Conteúdo obrigatório (ex.: convivencia, evacuación) pode ser marcado como obrigatório pelo consejo; o sistema registra conclusão e não aplica sanção automática por não conclusão (sanção só via M25).
- Certificado com código verificável, nome, data e carga horária. Não emitir certificado de formação profissional ou de competência legal sem respaldo normativo `[a verificar]`; o texto padrão diz "constancia de asistencia".
- Preço: curso gratuito ou pago. Curso pago passa pela cobrança de M9 e não entra em produção antes de G-PAY; até lá, só gratuito. Prestador não recebe dados de quem concluiu, só o total agregado de conclusões.
- Dados pessoais: nota e progresso visíveis só ao próprio residente e ao administrador (finalidade declarada, Ley 1581).
- Riscos: conteúdo de terceiros com informação incorreta sobre normas (mitigação: curso sobre normas exige revisão da administração); vazamento de progresso entre copropiedades (G-TENANT).

### 1.2 Centro documental

- Tipos: actas (M10/M46, versão aprovada e assinada via M36), reglamento e regimento interno (com histórico de reformas), manuales, políticas, pólizas (M26), estados financieros e informes de rendición (M32/M35), contratos de proveedores publicados conforme a regra do reglamento (M16).
- Versionamento: cada documento tem versão, data de vigência e status (`borrador`, `vigente`, `derogado`). Versão derogada continua acessível como histórico, sinalizada como tal. Não há substituição silenciosa de arquivo.
- Busca: full-text dentro da copropiedad, com filtro por tipo, ano e status. Só documentos que o usuário pode ver aparecem nos resultados (filtro por rol aplicado na consulta, não só na interface).
- Acesso por rol: regras em `reglamento_rule` (seção 6) e por tipo de documento. Documento confidencial (ex.: contratos com dados de terceiros, listas de unidades) só para consejo ou administración. Sem marca d'água, a cópia fica sob responsabilidade do residente; avaliar marca d'água por usuário `[a verificar]`.
- Fonte oficial: a versão assinada é a referência. Documento de origem externa (ex.: póliza) guarda o link ao original.
- Relação com M16: M16 continua dono do ciclo de contrato e de assinatura; o centro documental é a camada de publicação e consulta para residentes, sem duplicar arquivo.
- Retenção: conforme seção 7, com TRD (PA-27) para guarda documental.

### 1.3 Catálogo externo com programas de afiliados (Coursera e Udemy)

Objetivo: o LMS da intranet oferece trilhas que combinam cursos próprios da copropiedad com cursos de catálogos externos. A plataforma não hospeda esse conteúdo: o residente compra ou acessa no site do fornecedor, e a plataforma recebe comissão de afiliado.

**Fatos verificados em 2026-12-10 (páginas oficiais dos programas):**

| Programa | Rede de afiliados | Comissão (página oficial) | Janela de cookie | Feed ou API de catálogo | Restrições relevantes |
| --- | --- | --- | --- | --- | --- |
| Udemy Affiliate | Impact Network | Não publicada; o texto diz "competitiva" e cresce com volume | Não publicada | Não encontrada nas páginas oficiais; links por curso, sitewide e custom com deep link | Sem "direct linking", sem redirecionamento de domínio, sem nome Udemy no domínio, sem bidding em marca, sem anúncio pago |
| Coursera Affiliate | Impact | "até 45%" em compras elegíveis, com faixas de 15% a 45%; a meta description diz 20% (conflito a resolver no painel da rede) | 30 dias; último clique qualificado vence | Não há API citada; acesso a 4.000+ cursos, banners, links Impact e um campo de merchandiser atualizado diariamente | Assinatura mensal: só o primeiro mês gera comissão; regras de títulos e certificados profissionais a verificar |
| Class Central | Sem programa de afiliados confirmado | — | — | **Sem API pública localizada**; raspagem fora do escopo | Só links curados, editados por pessoa, sem dados extraídos do site |

Leitura: as duas plataformas usam a Impact como rede. Rakuten não aparece nas páginas oficiais; não citar Rakuten como fato. Números de comissão e prazos devem ser confirmados no painel da Impact antes de virar texto para residentes. Os termos mudam, então a plataforma não guarda taxa como constante no código: fica em `affiliate_program` com `source_url` e `verified_at`.

**Ingestão de catálogo:**
- Coursera: usar o feed de produtos da Impact (merchandiser), se a conta o disponibilizar, com atualização diária. Sem feed, catálogo curado manualmente.
- Udemy: **não há API pública de catálogo localizada** nas páginas de afiliado. Antes de construir qualquer ingestão, pedir confirmação ao suporte de parceiros da Udemy. Enquanto isso, catálogo curado manualmente, com título, link Impact e data de verificação.
- Class Central: somente como fonte de links curados, revisados por pessoa. Nenhuma raspagem e nenhum consumo automático de página.
- Nenhum site externo é raspado; a regra vale para todos os fornecedores.

**Trilhas por copropiedad:**
- Trilha = lista ordenada de itens, que podem ser curso próprio (LMS) ou curso externo (link de afiliado). Exemplo: "Convivencia y seguridad" com curso próprio de evacuación e curso externo de primeros auxilios.
- Curadoria pela administração; trilha obrigatória exige aprovação do consejo. Curso externo nunca é obrigatório sem aprovação expressa, porque a copropiedad não pode exigir compra a terceiro.
- Curso externo sem comprovante de conclusão do fornecedor é marcado como "conclusión declarada por el residente".

**Links rastreados por tenant:**
- Cada link tem sub-ID formado por hash de `coproperty_id` e `course_id`. Não se envia `user_id`, e-mail, unidade ou qualquer dado de residente ao fornecedor ou à rede.
- O clique é registrado no banco da plataforma, sob RLS, com `coproperty_id`, `course_id`, data e papel. Esse registro não sai da plataforma.
- O relatório da copropiedad mostra cliques e conversões agregados, nunca por residente. A conversão vem do retorno da rede, sem identificar comprador.
- Sem cookie próprio de rastreamento de residente além do exigido pelo fornecedor; a divulgação da seção 7 cobre o uso.

**Modelo de receita:**
- A plataforma recebe a comissão do afiliado. Padrão: 100% fica com a plataforma (D-8).
- Opção: repasse parcial à administradora com mandato, por contrato escrito, com percentual fixo. Repasse cria conflito de interesse na recomendação de cursos: exige divulgação e aprovação do consejo, e fica `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Repasse à copropiedad ou a residentes: fora desta proposta.
- A comissão não altera preço para o residente. Cupom só se o programa permitir, sem prometer desconto não confirmado.
- Tributação da comissão (IVA, retenção, ISR) segue o regime da plataforma; `[a verificar]` com contador.

**Divulgação aos residentes:**
- Texto visível junto de cada link, em es-CO: "Este enlace es de afiliado. GestiaPH puede recibir una comisión si compras el curso, sin costo adicional para ti."
- A tela da trilha mostra essa divulgação no topo, antes da lista de cursos externos.
- Sem comparativo de preço ou ranking com dados não verificados (Ley 1480, PA-20).
- Texto final da divulgação `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`; base na Ley 1480 e nas regras da SIC `[a verificar]`.

**Riscos específicos:**
- Restrição de link direto da Udemy: os links precisam ser os gerados pelo painel de afiliado, não URLs copiadas manualmente.
- Proibição de anúncio pago pelo programa: a copropiedad não compra mídia para os cursos.
- Conflito de interesse da administradora ou do consejo na curadoria: declaração obrigatória, sem bloqueio automático.
- Mudança de termos ou comissão: revisão mensal de `affiliate_program.verified_at`.

## 2. Bloqueios

- G-TENANT: RLS com `FORCE` e teste cross-tenant em toda tabela nova (conteúdo, eventos, anúncios, mensagens de moderação).
- G-LEGAL-COMMS-HORARIO: janela de contato (PA-73 a PA-75) para notificações e avisos operativos.
- G-MARKETPLACE e G-ADS: abertos (já citados em M27, M28, M29, M30).
- G-IA: avaliação de risco, provedor e retenção antes de qualquer IA (seção 8).
- G-MOBILE-STORE: push e app nativa dependem de privacidade e conta de demonstração para as lojas.
- Ordem de dependência: M1 (unidades e roles) e M2 (RBAC) precisam estar estáveis para o recorte por rol.

---

## 3. Prestadores cadastrados: consumo do M27

> **Nota de consistência (2026-12-10).** Esta seção contradiz o M27 em três pontos, e vale o M27: (a) a D-14 do M27 está decidida [DECIDIDO-CEO 2026-12-10, revogável] (sem avaliação pública aberta), não `pendente CEO` como nas dependências abaixo e no D-4; (b) o pedido de contato não comprova serviço para reseña, que exige serviço documentado em M11 ou M24 (M27 RN-9); (c) as rotas de leitura de reseñas e o evento `vitrine.contact_request.created.v1` estão definidos no M27 (seções 6, 6.1 e 7.1). Em `main`, a intranet ainda não chama essas rotas.

**Decisão do CEO (2026-12-10):** a **fonte única de prestadores e de reseñas é o M27** (vitrina de profesionales). O M69 **não cria** modelo próprio de prestadores, de verificação nem de reseñas, para não duplicar o M27 e não contradizer a D-14 do M27 (sem reputação externa aberta, estado `pendente CEO`). A intranet é uma superfície de leitura e de entrada de pedidos sobre o M27.

Base: M27 (vitrina e reseñas), M24 (proveedores, `vendors`), M43 (portal do prestador) e M30 (catálogo aprovado no app residente, modelo Capa B, sem revenue share nesta fase).

**O que a intranet faz:**
- Lista e busca prestadores lendo a projeção pública do M27 (`vitrine_public_listing`, sem PII, com `aggregate_rating` e badge de "registrado en conjunto"). Nenhuma cópia local de dados de prestador ou de nota.
- Mostra a ficha, documentos verificados e reseñas **pela API do M27**. Escrita de reseña (quem pode avaliar, vínculo por ordem, moderação, resposta do prestador, nota mínima, suspensão) segue as regras do M27 e não é redefinida aqui.
- Cada copropiedad liga ou desliga a categoria e a exibição na intranet por `reglamento_rule` (seção 6); a aprovação do prestador para o conjunto continua no M27/M30.
- A intranet registra, no lado do residente, apenas o **pedido de contato ou de serviço** feito a partir da ficha (necessário para o M27 comprovar vínculo na reseña), por evento consumido pelo M27.

**Dependências e lacunas a resolver com o M27 (não decididas aqui):**
- A D-14 do M27 (avaliação pública aberta) está `pendente CEO`. Enquanto estiver pendente, a intranet exibe só o que o M27 expuser (hoje: agregado e badge) e não adiciona avaliação aberta.
- O contrato de API de leitura de reseñas e de envio do evento de pedido deve ser definido no M27. Este documento só registra a necessidade.
- Verificação (vetting) documental, ficha pública e suspensão são do M27/M24, com os mesmos cuidados de PA-13 e PA-21 (sem afirmar certificação que não exista).

**Regra mantida na intranet:**
- **Comunicação do prestador:** qualquer contato comercial iniciado pelo prestador com residente é contato comercial da Ley 2300 (art. 5 `[a verificar]`) e segue as janelas de PA-74. Contato iniciado pelo residente não tem essa restrição.

**Riscos:** prestador que usa a base de residentes para venda e conflito de interesse do consejo com um prestador. Mitigações: contato mediado pela plataforma, proibição de exportar lista de residentes e campo de declaração de conflito (não decisão automática), definidos no M27.

---

## 4. Clasificados

### 4.1 Venda e aluguel de apartamentos (área exclusiva)

- Acesso restrito a residentes e proprietários da copropiedad. Visitantes externos não veem anúncios.
- Anúncio vinculado a uma unidade (M1). O anunciante prova vínculo como proprietário ou mandatário (documento de tradição ou poder escrito, PA-81 para poder). Anúncio sem vínculo não publica.
- Campos padronizados e proibidos: dados do locatário ou comprador anterior, fotos com rostos sem autorização (PA-51), dados do proprietário fora do canal de contato da intranet (o contato passa por mensagem mediada, sem telefone exposto por padrão).
- Locação de curta duração (tipo Airbnb) é regulada pelo reglamento. Por padrão, a plataforma oferece a categoria "locação de longa duração" e só habilita "curta duração" se o reglamento ativar a regra `short_term_rental` (D-3). Ver PA-107 e PA-130 para tributação de locações `[a verificar]`.
- A plataforma não intermedeia contrato de locação nem de compra e venda. Documento de contrato segue M16 e fica fora da intranet (PA-17 e PA-105 aplicam por analogia).
- Lead comercial para administradora ou imobiliária externa só com consentimento expresso do anunciante (Ley 1581, PA-44 e PA-41).

### 4.2 Venda de objetos e serviços entre residentes

- Habilitada por copropiedad com a regra `internal_classifieds_enabled`, aprovada pela asamblea ou prevista no reglamento. Se a regra estiver desligada, a área não aparece.
- Itens permitidos e proibidos vêm do reglamento como dado: ex.: sem comércio que gere ruído, sem atividade proibida no uso residencial, sem armazenamento de bens comuns (PA-106, PA-107).
- Anúncio de serviço de residente com atividade comercial sujeita a registro de prestador (seção 3) quando a regra exigir.
- Pagamento sempre fora da plataforma nesta fase. Não há custódia nem intermediação financeira (G-PAY não se aplica; ver seção 9).

### 4.3 Outros anúncios

Anúncios de prestadores fora do marketplace (M29) não entram. Locação de espaços ociosos das áreas comuns continua em M51 (PA-99 e PA-107 dão a receita ao conjunto).

---

## 5. Eventos, agendas e transparência em tempo real

- **Eventos:** modelo de evento com `coproperty_id`, `space_node` (M67) quando houver local, visibilidade (`todos`, `rol`, `unidad`), RSVP opcional e exportação ICS. Asambleas vêm de M10 e mantêm o estado de convocatoria com 15 días calendario (PA-80) e não são editáveis após o envio.
- **Reservas:** integração direta com M7, sem duplicar a regra de disponibilidade.
- **Transparencia en tiempo real:** painéis agregados, alimentados por eventos de M35 (cierre mensual) e M32 (rendición). Cada indicador tem fonte, data de corte e estado (`preliminar` ou `aprobado`). Dados aprovados em asamblea são imutáveis e versionados. Sem dado individual de outro residente. Sem recalcular cifras de períodos fechados.
- **Tempo real** significa atualização por evento assim que o cierre é publicado, não contabilidade em tempo real. A proposta não cria nova fonte contábil (PA-129: OFX ou CSV não são prova contábil por si).
- **Prestación de cuentas:** a rendición anual segue Ley 675 (PA-09) e aprovação por mayoría simple (PA-79). A intranet mostra o estado de aprovação, não o substitui.

---

## 6. Moderação e regras do reglamento, por copropiedad

Princípio: a copropiedad decide as regras, a plataforma aplica como dado. Nenhuma regra de moderação é fixa no código.

Modelo:
- Tabela `reglamento_rule` (por `coproperty_id`): `rule_key`, `scope` (`classifieds`, `marketplace`, `news`, `events`, `reviews`), `value` (booleano, lista ou limite), `source_clause` (referência ao artigo do reglamento), `approved_by_acta_id` (ancorada em acta aprovada por M36/M10), `vigente_desde`, `vigente_hasta`.
- Regras aplicadas em três camadas: (1) **pré-publicação** (lista de palavras e categorias proibidas, dados pessoais detectados, limites de frequência); (2) **fila de revisão humana** para categorias sensíveis, reseñas com nota baixa e denúncias; (3) **revisão pós-publicação** por denúncia de residente, com prazo interno de resposta (SLA pendente em PA-26, sem prazo legal).
- **Denúncia** por qualquer residente, com motivo em lista fechada. Denúncia gera registro em M5 (PA-28) e pode gerar caso em M25.
- **Sanção** só pelo processo de convivência (M25), com descargos e decisão humana. A intranet nunca oculta conteúdo de forma definitiva sem revisão humana (PA-138). Ocultação preventiva é temporária, com registro e direito de resposta.
- **Multas** só se o reglamento previr e nos limites da Ley 675 (PA-100: até 2 expensas por multa e 10 no total, art. 59 `[texto lido]`).
- **Reforma de regras** que mudem o reglamento exige 70% (PA-79), e a intranet só aplica a regra depois de aprovada por acta.

Papéis de moderação: admin da copropiedad (primário), consejo (apelação), administradora com mandato (delegável), nunca o prestador sobre seu próprio conteúdo.

---

## 7. Privacidade e Ley 1581

Base: Ley 1581 de 2012 e Decreto 1377 de 2013. Texto lido em fontes verificadas, ver [resoluções provisórias](../../archive/2026-12/programa/resolucoes-juridicas-provisorias-2026-12-10.md).

- **Finalidade e autorização prévia** para cada tipo de dado (PA-32, art. 4 b/c e art. 9). Uso de nome e unidade para publicar nas áreas da intranet tem finalidade declarada no aviso de privacidade.
- **Minimização:** telefone, e-mail e número de documento não aparecem em listagens. O contato é mediado.
- **Dados sensíveis** (menores, biometria, saúde, geolocalização precisa): fora desta proposta. Menores: sem perfil (PA-53). Localização de geofence para avisos de presença depende de G-DPA-GEO.
- **Retenção:** conteúdo publicado pelo prazo de vigência e arquivo da copropiedad; dados de prestador e reseñas seguem a retenção definida no M27; logs de moderação conforme PA-31 (12 meses, sem prazo legal no texto) e PA-39 para conteúdo de IA (90 dias).
- **Transferência:** processamento na Colômbia ou região adequada. Envio a provedor de IA fora do país exige autorização expressa do titular (PA-64, Ley 1581 art. 26), o que não se aplica por DPA sozinho.
- **Direitos do titular:** consulta, correção e supressão pelo canal da intranet, com prazos da Ley 1581 `[a verificar]`.
- **Imagens:** sem rostos de terceiros sem autorização (PA-51). Fotos de unidade em anúncio precisam de consentimento do titular da unidade.
- **Aviso de privacidade e autorização** são textos de produto em es-CO, com revisão do asesor `[PENDENTE-ASESOR]`.

Status jurídico desta seção: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Itens marcados `[a verificar]` ainda não têm texto lido.

---

## 8. IA do dashboard do residente

Escopo inicial (fase 5):
- **Assistente com fontes:** responde perguntas sobre normas, horários, contactos, documentos publicados e calendário, sempre com citação do item de origem. Sem fonte, responde que não encontrou.
- **Dados pessoais só do próprio residente**, filtrados por RLS no momento da consulta, com registro de uso.
- **Resumo de actas e comunicados** com link para o texto aprovado. O texto aprovado prevalece sobre o resumo.
- **Rascunho de PQRS** (M5) e de reseña (enviada ao M27), sempre revisado pelo residente antes de enviar.

Proibido na IA da intranet:
- Decisão individual de sanção, acesso, cobrança ou score (ver M58 e M25).
- Perfilamento de residentes para venda ou publicidade.
- Envio de conteúdo a provedor fora da Colômbia sem autorização expressa (PA-64).

Condições técnicas: recuperação restrita por `coproperty_id` e pelo papel do usuário, índice de busca por copropiedad, sem treino de modelo com dados de residentes, avaliação de qualidade e de vazamento entre tenants antes de ativar. Gate G-IA e gate G-TENANT.

---

## 9. Monetização (opções para decisão)

| Opção | Descrição | Risco principal | Recomendação |
| --- | --- | --- | --- |
| A. Add-on de intranet por copropiedad | Cobrança recorrente acima do plano base, por unidade ou por copropiedad. | Preço percebido frente ao plano. | **Recomendada primeiro.** Sem dependência de pagamentos. |
| B. Taxa de listagem de prestador | Assinatura do prestador no catálogo, modelo Capa B de M30. | Captura de prestadores de baixa qualidade sem vetting. | **Recomendada** junto com seção 3. |
| C. Comissão por transação de serviço | Percentual sobre contrato fechado via plataforma. | Intermediação financeira, DIAN e tratamento fiscal (PA-124, PA-130). | **Não nesta fase.** Depende de G-PAY e de parecer fiscal. |
| D. Patrocínio de categoria | Destaque de prestador ou marca em categoria. | Publicidade e revenue split. Depende de M29 e G-ADS; receita de publicidade é do conjunto (PA-99). | **Não nesta fase.** |
| F. Comissão de afiliado (Coursera e Udemy) | Comissão paga pela Impact em compras feitas por link rastreado nas trilhas. Padrão: 100% à plataforma; repasse opcional à administradora (seção 1.3). | Conflito de interesse na curadoria; divulgação; mudança de termos. | **Recomendada** a partir da fase 3b2, sem depender de G-PAY. |
| E. Taxa de lead imobiliário | Cobrança à imobiliária por contato de anunciante. | Comissionamento e consentimento (seção 4.1). | **Não nesta fase.** |

Regra comum: receita que venha de áreas comuns ou de publicidade ao conjunto precisa de acordo com a copropiedad. Revenue share e comissão seguem D-2 e D-3 do CFO, como em M30.

---

## 10. Rollout por fases

| Fase | Entrega | Gates | Saída |
| --- | --- | --- | --- |
| 0. Validação | Protótipo clicável com 3 copropiedades-piloto, sem dados reais. Teste de permissões por rol e de moderação. | G-INTRANET | Entrevistas com consejo e admin; decisão de avanço. |
| 1. Informação | Novedades, comunicados, contactos, normas, documentos publicados, notificações in-app e e-mail. | G-TENANT, G-LEGAL-COMMS-HORARIO | Uso mensal por residente e taxa de leitura de comunicados. |
| 2. Eventos y transparencia | Agenda, ICS, reservas (M7), painéis de cierre e rendición (M32, M35). | G-TENANT, G-OBS-DASHBOARD | Cierres publicados no prazo; zero dado pessoal em painéis. |
| 3. Marketplace | Vista de prestadores consumindo a API do M27 (listagem, ficha, reseñas) e pedido de contato registrado; sem modelo próprio. | G-MARKETPLACE, M27 pronto ou API disponível, G-REGLAMENTO-REGLAS | Pedidos de contato por 100 residentes; zero dado de prestador duplicado na intranet. |
| 3b. Cursos | LMS-lite gratuito (cursos da copropiedad e de prestadores aprovados); pago só após G-PAY. | G-TENANT, G-CURSOS `[proposto]`, G-PAY (só para pagos) | Taxa de conclusão de cursos obrigatórios; zero certificado sem fonte. |
| 3b2. Trilhas com afiliados | Cursos externos da Coursera e da Udemy em trilhas curadas; sem ingestão automática da Udemy até confirmação de API. | G-AFILIADOS, G-CURSOS, G-TENANT | Taxa de cliques por trilha; zero PII enviado a fornecedor; divulgação presente em 100% dos links. |
| 3c. Centro documental | Publicação de actas, reglamento e demais documentos com versão, busca e rol. Pode vir antes do marketplace. | G-TENANT, G-INTRANET | Documentos vigentes publicados no prazo; zero vazamento entre roles em teste. |
| 4. Clasificados | Área exclusiva de inmuebles; objetos e serviços só com regra ativa. | G-CLASIFICADOS, G-LEGAL-ANUNCIO `[a verificar]` | Denúncias por 100 anúncios abaixo do limiar definido. |
| 5. IA | Assistente com fontes e rascunhos de PQRS. | G-IA, G-TENANT, PA-64 | Teste de vazamento entre tenants zero; precisão de citação medida. |

Cada fase é um PR pequeno por área, com typecheck, testes, `docs:check` e scanners (CodeQL/Semgrep) passando.

---

## 11. Debate e decisões

Debate de 15 papéis: **não realizado**. Sem ele, esta proposta não pode virar `pronto`.

Decisões `D-n` (recomendação entre parênteses):
- **D-1** Clasificados de inmuebles abrem para não residentes? (não; só residentes e proprietários).
- **D-2** Marketplace processa pagamento na fase 3? (não; pagamento fora da plataforma).
- **D-3** Locação de curta duração: habilitar por padrão? (não; só se o reglamento ativar a regra).
- **D-4** Reseñas identificadas ou anônimas, avaliação aberta e reputação externa: **decididas no M27 (D-14)**, não neste documento.
- **D-5** Assistente de IA usa dados pessoais do residente na fase 5? (só do próprio residente, com RLS).
- **D-6** Notificação de prestador a residente é contato comercial? (sim, aplica Ley 2300 `[PENDENTE-ASESOR]`).
- **D-8** Repasse de comissão de afiliado à administradora: 0% por padrão; se houver, percentual fixo em contrato com divulgação ao consejo (recomendação: 0% na fase 3b2). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`
- **D-9** Trilha obrigatória pode incluir curso externo pago? (não; só gratuito ou curso próprio).
- **D-7** Quem pode aprovar regra de moderação? (admin com ata do consejo; reforma de reglamento por asamblea).

Todas as decisões acima estão em `pendente CEO`, com recomendação registrada. Nenhuma está aceita.

---

## 12. Perguntas abertas

- P1: a copropiedad pode exigir que o prestador seja residente, ou isso é discriminação? Pedir parecer `[PENDENTE-ASESOR]`.
- P2: prazo de retenção de anúncios após o fim da vigência (reseñas: M27). Sem fonte no texto lido.
- P3: Ley 2300 aplica-se às comunicações de prestador exatamente como descrito? Ler texto oficial antes da fase 3. A Ley 1480 sobre reseñas fica no M27.
- P4: o modelo de consejo com acesso a painel de moderação cria conflito quando um membro é prestador? Tratar com declaração (seção 3) ou regra mais dura.

---

## 13. Riscos e dependências (máx. 5)

1. **Vazamento entre copropiedades** em buscas, anúncios e IA. Mitigação: RLS `FORCE`, teste cross-tenant obrigatório em cada fase (G-TENANT).
2. **Uso da base de residentes para venda ou assédio.** Mitigação: minimização, contato mediado, proibição de exportação.
3. **Reseñas falsas ou manipulação de nota.** Risco tratado no M27 (fonte única); a intranet só exibe o que o M27 expõe.
4. **Conflito entre regra da plataforma e reglamento real.** Mitigação: regras como dado com fonte (`source_clause`) e vigência.
5. **Dependência de jurisprudência e de lojas de app** para push e privacidade (G-MOBILE-STORE).
6. **Dependência de termos de afiliado de terceiros** (Impact, Coursera, Udemy): mudança de comissão, restrição de link ou ausência de API. Mitigação: `affiliate_program.verified_at`, revisão mensal e curadoria manual como caminho padrão.

---

## 14. Fora de escopo

- Mensagens diretas entre residentes e rede social.
- Pagamento, custódia e intermediação financeira entre residentes e prestadores.
- Publicidade de terceiros (M29).
- Recomendação de sanção ou score de residente.
- Câmeras, reconhecimento facial e biometria (G-DPA-BIO).

---

## 15. Backlog (IDs `M69-<n>`, rascunho)

- M69-1: modelo de conteúdo publicado (novedades, comunicados, documentos) com permissões por rol.
- M69-2: `reglamento_rule` e motor de regras de moderação em três camadas.
- M69-3: eventos e ICS sobre M7 e M67.
- M69-4: painel de transparência alimentado por eventos de M35 e M32.
- M69-5: vista de prestadores sobre a API do M27 e evento de pedido de contato (sem modelo próprio).
- M69-6: clasificados de inmuebles com vínculo comprovado por unidade.
- M69-7: clasificados internos com regra ativa.
- M69-8: assistente de IA com fontes e RLS por usuário.
- M69-10: centro documental com versionamento, busca e rol, sobre M16 e M10/M46.
- M69-11: LMS-lite (cursos, certificados e cursos pagos após G-PAY).
- M69-12: cadastro de programas de afiliado (`affiliate_program`) e links com sub-ID por tenant, sem PII.
- M69-13: trilhas por copropiedad mistas (cursos próprios e externos) com curadoria e divulgação.
- M69-14: relatório de cliques e conversões agregados por copropiedad, sob RLS.
- M69-9: testes cross-tenant e de vazamento para cada superfície nova.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | home do conjunto útil e moderada | posts, agenda/RSVP, documentos publicados, clasificados | regras do reglamento; venda entre residentes paga fora do app (D20) | intranet do próprio conjunto | publicar/anunciar | paga terceiro/vizinho por fora; curso/afiliado fora do app | denúncia/moderação SAC |
| Admin_ph/consejo | comunicação oficial separada da intranet | publicar comunicado, moderar, transparência com estado de publicação | fronteira M6×M69: aviso oficial é M6/SAC (D21), intranet não substitui | tudo do conjunto | moderar/publicar | — | apontar conteúdo indevido |
| Prestador/afiliado terceiro (M27, Coursera/Udemy) | alcance com divulgação | catálogo com comissão divulgada | G-AFILIADOS/G-CURSOS; sem comissão oculta | próprio anúncio | anunciar | comissão declarada fora da cota (D20) | via SAC/contrato |
| Plataforma (GestiaPH) | engajamento sem cruzar tenant | — | RLS por copropiedad; IA só sobre dado do conjunto | métricas agregadas | — | custo da operação | — |

### Aceite e testes numerados

US-M69-1 residente vê novidades, agenda e transparência do conjunto. **Aceite:** nada cruza copropiedad; transparência só com estado publicado/aprovado e sem dado pessoal alheio; clasificado nunca é pago pelo app.

- T-M69-1 cross-tenant: post/agenda de um conjunto invisível a outro.
- T-M69-2 moderação: conteúdo denunciado sai da vista até decisão registrada.
- T-M69-3 transparência em borrador não aparece ao residente.
- T-M69-4 afiliado sem divulgação de comissão não publica.
- T-M69-5 seed es-CO: post, evento e clasificado demo.
