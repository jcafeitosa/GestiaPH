# GestiaPH — Marketplace de fornecedores · Frente 2: modelo B2B, monetização e regras

> **Reconciliação D20 (2026-12-12) + decisão D22/D23 (2026-12-13):** D4 **fechada por inteiro** — comissão 10–15%/Wompi com retenção da classe residente supersedidos e comissão sobre serviço ao residente proibida (lead fee/assinatura fora do app); comissão de insumo classe condomínio só como **fatura declarada plataforma→fornecedor**, declarada ao consejo, **nunca retenção/split/desconto sobre pagamento/CxP**, 0% sobre contrato recorrente, faixa 2–5% "a testar" (D-MKT-1 aberta).


> **AUDITORIA-C (2026-12-12), atualizada por D22/D23 (2026-12-13):** D20 supersede a parte transacional da classe residente: pagamento a terceiro nunca pelo app (sem retenção/custódia/comissão transacional); só dados de pagamento do recebedor + comprovante + confirmação, monetização por lead fee/assinatura. Comissão de insumo da classe condomínio **decidida (D22)**: fatura declarada plataforma→fornecedor, retenção/split sobre CxP proibidos — implementar só nesse desenho. Numeração E-MKT-1..6 do §12 colide com E-MKT-1..9 da spec 03 (canônica no backlog); ler §12 como cortes B2B, não como os épicos homônimos da spec 03.


**Assinatura:** Architect **C** + Security **C** + Integrations/API **C** (coordenação: Lume, centro do círculo)
**Data/base:** 2026-12-12 · blueprint `../blueprint/` (05 marketplace 2 classes, 06 backlog/ondas,
07 decisões D4/D6/D10/D17) · `gestiaph-dashboards-relatorio.md` (7 contextos) ·
`gestiaph-modulos-relatorio.md` (74 módulos, 0 completos, ≈27%) ·
`gestiaph-manutencao-preventiva-relatorio.md` (M11+M23+M24+M44+M26) ·
`gestiaph-checkpoints-relatorio.md` (M21, 95 tipos de ponto) ·
`gestiaph-administradoras-servicos-relatorio.md` (88 serviços).
**Idioma:** documento pt-BR; rotas/copy de UI em **es-CO**; código/identificadores em inglês.
**Natureza:** desenho executável local, pronto para virar spec/PR quando a organização definir onde as
specs vivem. Nenhum PR aberto por esta frente. **Nenhuma decisão do Julio é tomada aqui** — as
recomendações deste desenho foram decididas em D22/D23 (2026-12-13), que fecham a D4; segue aberta
só a faixa percentual D-MKT-1 (2–5% a testar). Onde há recomendação restante, ela vem com impacto
e alternativa.

> **Tese (Architect+Security+Integrations C):** empresa fornecedora de insumos e serviços a
> condomínios **não é uma terceira classe de profissional nem um módulo novo** — é a **classe
> condomínio (A/C) expandida de pessoa/profissional para empresa**, sobre três ativos que já existem
> no desenho: licitação selada **M43** (70%, o módulo mais maduro do grupo M31–M45), cadastro/OC/CxP
> **M24** (20%, domínio puro órfão) e o padrão de catálogo cross-tenant opt-in desenhado para
> M27/M28/M30. O que falta não é vitrine: é a **cadeia fiduciária completa** — identidade verificada
> com validade → catálogo comparável → RFQ/OC → entrega com evidência na portería → fatura DIAN →
> match de 3 vias → CxP com dupla autorização → SLA/glosa com devido processo. Sem essa cadeia,
> marketplace B2B vira lista de telefones com comissão oculta, e o consejo — que aprova o gasto da
> cuota — rejeita. Com ela, a plataforma monetiza **do lado do fornecedor, declarado**, sem pedágio
> escondido sobre o dinheiro da copropiedad.

---

## 0. Números crus (barra de progresso)

```text
M43 portal proveedor/licitação   ███████░░░ 70% · 8 tabelas (0092), selo, RLS restritiva, 233 testes
M24 proveedores (cadastro/OC/CxP) ██░░░░░░░░ 20% · domínio puro 1.327 l. sem I/O nem rotas; PR #583 draft
M27 vitrine classe residente      ██░░░░░░░░ 25% · contrato+cliente, backend 0 rotas
M32 rendición/licitações          █░░░░░░░░░ 15% · 501 honesto; licitação real vive no M43
M48 OCR faturas fornecedor        ░░░░░░░░░░  5% · provedor não escolhido (D8 pendente)
M34 audit log                     ░░░░░░░░░░ domínio órfão, sem audit_log persistido (P0)
M74 notificações                  ░░░░░░░░░░ gargalo — WhatsApp via Baileys (D6 decidido), fallback obrigatório
Dashboards                        7/7 contextos desenhados · telas v1 43/97 · profissional-cond. ~30%
Módulos                           74 (M1–M75 sem M41) · 0 completos · completude média ≈27%
Serviços de administradora        88 catalogados · 0 completos · 24 parciais operáveis (27%)
Check-points QR                   95 tipos de ponto · 0% rondas/QR de campo no código
Manutenção preventiva             ≈10% no código · desenho 16 tabelas, 46 itens de catálogo-template
Decisão D4 (comissão)             FECHADA D20+D22/D23 — residente sem % (lead/assinatura); insumo só fatura declarada, 0% recorrente
Catálogo final blueprint          77 módulos (M76 SG-SST, M77 cumplimiento, M78 ambiental; M41 nunca reusar)
```

Leitura honesta: o marketplace B2B **não parte do zero** (M43 selado é diferencial real) e **não está
perto de transacionar** (sem M24 persistido, sem CxP, sem M34, sem M74, não há compra — há convite e
proposta). Ordem de construção no §12 respeita isso: primeiro a cadeia fiduciária, depois a vitrine.

---

## 1. Enquadramento — onde o fornecedor-empresa mora

### 1.1 Não é módulo novo; é M24+M43+catálogo opt-in

| Peça | Dono | Papel no marketplace B2B |
|---|---|---|
| Identidade verificada da empresa + cadastro por copropiedad | **M24** (estende) | `supplier_identity` cross-tenant + vínculo/engagement por tenant |
| Catálogo, preço, cobertura | **M24** + padrão catálogo opt-in (M27/M28/M30) | Listing público opt-in; preço negociado é tenant-scoped |
| RFQ comparável + licitação formal selada | **M43** (estende) | Dois modos sobre o mesmo motor (§4.2) |
| Contrato, OC, recebimento, CxP | **M24** + M16 documentos + M36 aprovações | Cadeia fiduciária (§5–§7) |
| Entrega/execução com evidência | M3 portería + M21 check-points + M11 OT | QR, foto, assinatura, SLA (§6, §8) |
| Fatura, retenções, contabilidade | M13/M47 + M48 OCR + PT DIAN (D7) | Match de 3 vias, exógena (§7) |
| Transparência ao consejo | **M32** rendición | Toda receita da plataforma declarada (§10.3) |
| Anti-fraude (fornecedor fantasma, colusão) | **M53** | Score/sinais, humano decide (§3.4, §4.4) |

Se o System Designer preferir um ID próprio para a superfície comercial (vitrine B2B), a recomendação
dos três C é **não criar módulo novo para o marketplace**: fragmenta o dono da cadeia OC→CxP, que é
uma só. A superfície é uma feature sobre M24/M43, como a vitrine M27 é sobre o padrão de catálogo.
**[Atualização D25, 2026-12-13:** a recomendação histórica de não criar um M79 foi supersedida para
**ocupação** — Julio decidiu ocupação como módulo novo **M79** (não expandir M1+M18), fechando
G-M79-ENQUADRAMENTO/D-M79-1. O M79 é ocupação/vínculos, não marketplace; o marketplace segue sem
módulo novo.**]**

### 1.2 As classes, reconciliadas com a expansão

Blueprint 05 §4 define duas classes pela pergunta *quem contrata, quem paga, quem responde, que dados
vê*. Empresa fornecedora cai inteira na **classe condomínio (A/C)**:

| Dimensão | Classe condomínio (A/C) — inclui fornecedor-empresa | Classe residente (B/R) |
|---|---|---|
| Contratante/pagador | Copropiedad (NIT), admin propõe + consejo aprova por umbral; CxP integral, sem retenção/split (D22) | Pessoa/unidade; bolso do residente, pagamento fora do app (D20) |
| Descoberta | RFQ/licitação M43, catálogo B2B, compra coletiva L1 | Vitrine M27 no conjunto |
| Vínculo | Contrato/OC com vigência, pólizas, SLA | Serviço pontual/recorrente |
| Dados | Escopado à copropiedad e à função (engagement) | Só o que o residente compartilhar; zero dado da copropiedad |
| Comissão | **D22 decidida**: insumo só fatura declarada plataforma→fornecedor; 0% sobre contrato recorrente (§9) | **D23 decidida**: sem comissão transacional sobre serviço ao residente; lead fee/assinatura fora do app |
| Disputa | Contratual; plataforma registra e dá trilha, não arbitra | Mediação com trilha/comprovante; sem retenção nem garantia sobre valor retido (D20/D23) |

**Mesma empresa nas duas classes: sim**, pelo desenho já decidido (blueprint 05 §5.3): identidade
única verificada uma vez, perfis/engagements separados por classe, contexto ativo explícito, dados que
não atravessam, dinheiro separado (CxP do condomínio × pagamento do residente fora do app, nunca compensar nem reter), conflito de interesse
declarado e bloqueado onde importa. Empresa de aseo que atende o conjunto e vende limpeza de
apartamento ao residente é o caso normal, não exceção — proibir gera conta duplicada e WhatsApp.

### 1.3 Quem são os atores (papéis)

Reusa o catálogo de 34 papéis; acréscimos/precisões desta frente:

- **Fornecedor:** `vendor_member` (pessoa na empresa; sub-papéis: representante legal, comercial,
  despachador/operador de campo, faturamento) — MFA obrigatório para representante legal e para quem
  altera conta bancária ou preço de contrato vigente.
- **Copropiedad:** administrador (solicita), `purchasing` (papel ainda inexistente — lacuna nomeada na
  auditoria M24; quem compra não aprova nem recebe), consejo/tesorero (aprova por umbral M36),
  portería (recebe/registra ingresso, não aprova qualidade nem preço), contador (causa, retém, fecha).
- **Administradora L1:** coordena compra coletiva e contratos marco; **nunca** compra misturando NITs
  (§5.5) e nunca aprova no lugar do consejo.
- **Plataforma L0:** fila de verificação documental, moderação de catálogo, suporte auditado
  (act-as leitura; impersonation proibida). Quem verifica fornecedor não vende para ele (segregação
  sales × compliance já existente no desenho da plataforma).

---

## 2. Identidade verificada da empresa (Security C)

Verificação é **proporcional ao risco da categoria e ao valor do contrato**, manual assistida no
início (D17: automática total falha documento colombiano), com validade e suspensão automática de
novos contratos quando documento crítico vence. Fonte, data e revisor de cada verificação ficam
auditados (M34). A plataforma declara o que verificou e quando — **não garante** idoneidade futura;
a copy e o contrato dizem isso (gate de asesor: responsabilidade da plataforma na verificação,
blueprint 07 §C).

### 2.1 Níveis de verificação

| Nível | Quem | Exige | Habilita |
|---|---|---|---|
| **V0 — registrado** | Qualquer empresa | NIT + razão social, email/telefone verificados, termos aceitos | Ver RFQs públicas, montar catálogo em rascunho |
| **V1 — verificado base** | Insumos e serviços não regulados | RUT vigente, cámara de comercio <30 dias, representante legal com identidade, conta bancária com titular = NIT, declaração de conflito/relacionamento | Catálogo público, cotizar RFQ, compra direta abaixo do umbral |
| **V2 — verificado regulado** | Vigilância, ascensores, piscina, fumigação, elétrico/gás, alturas | V1 + licença setorial vigente (§2.2), SG-SST, pólizas, PILA do mês | Contratos recorrentes e categorias reguladas |
| **V3 — contrato marco / coletivo** | Fornecedor de compra coletiva L1 ou contrato > umbral alto | V2 + estados financeiros/antecedentes da empresa e do rep. legal (com consentimento), referências de outros conjuntos (opt-in) | Compra coletiva, contratos plurianuais, anticipo |

Pessoa natural com atividade comercial (o técnico com RUT que vende insumo+instalação) entra pelo mesmo
funil com documento equivalente (cédula+RUT+tarjeta/certificação quando a categoria exige) — o modelo
não força pessoa jurídica onde o mercado é pessoa natural.

### 2.2 Documentos por categoria (matriz mínima)

| Documento | Aplica | Validade/regra |
|---|---|---|
| NIT + RUT (responsabilidades, régimen simple/común, facturador electrónico) | Todos V1+ | Conferir dígito e atividade econômica (CIIU) compatível com a categoria |
| Certificado cámara de comercio | Pessoa jurídica V1+ | <30 dias na verificação; renovar anual ou em mudança de rep. legal |
| Identidade do representante legal (+ poderes se assina outro) | Todos V1+ | Quem assina contrato/aceita OC precisa poder registrado |
| Conta bancária titular = NIT/cédula do fornecedor | Todos que recebem CxP | Mudança de conta = MFA + dupla confirmação + alerta ao consejo na primeira CxP seguinte (fraude clássica de troca de conta) |
| Licença **Superintendencia de Vigilancia** | Empresa de vigilância | Sem licença vigente: categoria bloqueada, sem exceção nem "em trâmite" |
| Certificação técnica ascensores (ONAC/NTC 5926, norma local) | Manutenção/certificação de ascensores e portas | Por técnico e por empresa; certificado vencido = OT de certificação não fecha (manutenção §4) |
| Habilitação piscina (Ley 1209), fumigação/controle de pragas (secretaria de saúde), RETIE (elétrico), gás | Categorias respectivas | Conforme norma da categoria; "no aplica" justificado e aprovado, nunca campo em branco |
| **SG-SST** (Decreto 1072/Res. 0312): autoavaliação, plano, responsável | V2+ e qualquer trabalho em área comum | Pré-condição de OT de risco (M76); contratista sem SG-SST não entra em altura/elétrico |
| **Pólizas**: cumplimiento, salarios/prestações, RC extracontratual | Contrato recorrente/obra; RC para operação em área comum | Valor e vigência conforme contrato; alerta 60/30/15 (M44/M26); vencida suspende novas OCs do contrato |
| **PILA** (planilha de seguridade social) + parafiscales | Mensal, antes de pagar serviço com pessoal | CxP de serviço com pessoal **não libera** sem PILA do período conferida — risco laboral solidário da copropiedad (auditoria M24, lente FDE) |
| Antecedentes (empresa/rep. legal/operários de campo) | V2/V3 e pessoal que entra no conjunto | Só com consentimento e finalidade declarada (Ley 1581, §10.4); resultado é sinal para humano, nunca rejeição automática sem contraditório |
| Tarjeta profesional | Advogado/contador/revisor (classe A pessoa) | Regra já desenhada no blueprint 05 §5.1; contador ≠ revisor da mesma copropiedad (constraint) |

### 2.3 Operários e pessoal de campo

Empresa verificada não basta: **quem entra** é pessoa. Cada operário/técnico/vigilante vinculado ao
contrato tem identidade, vínculo com a empresa, PILA/ARL vigente, exame/EPP quando a tarefa exige
(M76) e credencial de ingresso com vigência (portería M3 + workforce M52). Troca de pessoal em contrato
recorrente (vigilância/aseo) é evento registrado, não descoberta na portería. Dado do operário é dado
pessoal dele (Ley 1581): a copropiedad vê o mínimo para autorizar ingresso e conferir cumprimento;
não vê salário, não vê histórico fora do contrato.

### 2.4 Suspensão, vencimento e devido processo

- Documento crítico vencido → **suspende novos contratos/OCs** da categoria afetada; contrato vigente
  entra em alerta escalado (admin → consejo → L1) com prazo de saneamento contratual — não se desliga
  a vigilância do conjunto por um papel vencido sem plano de continuidade.
- Denúncia grave (fraude, documento falso, risco a pessoas) → suspensão preventiva da vitrine/RFQ com
  aviso, descargos e decisão registrada (mesmo devido processo da classe B, blueprint 05 §5.2).
- Suspensão por classe: licença de vigilância cassada suspende a categoria regulada nas duas classes;
  disputa comercial num conjunto não apaga a empresa da plataforma sem processo.
- Re-verificação: anual (cámara/RUT), mensal (PILA), por vencimento (pólizas/licenças), por evento
  (troca de rep. legal/conta bancária).

---

## 3. Catálogo, preço, estoque e cobertura (Architect + Integrations C)

### 3.1 Catálogo comparável ou não é marketplace

O erro a evitar é catálogo de texto livre ("kit de aseo completo $X") impossível de comparar. Regras:

- **Taxonomia única da plataforma** por categoria (insumos de aseo, químicos piscina, elétricos,
  hidráulicos, ferragens, jardinagem, EPP, papelaria…; serviços: vigilância, aseo, ascensores,
  piscina, fumigação, jardinagem, manutenção técnica…). Fornecedor mapeia seu item à taxonomia;
  item fora da taxonomia entra como "especial" e não participa de comparativo automático.
- **Unidade de medida normalizada** (unidad, kg, litro, galón, caja×N, hora, visita, mes/puesto) com
  fator de conversão declarado — preço comparável é preço por unidade normalizada.
- Ficha mínima: marca/referência ou genérico declarado, apresentação, ficha técnica/SDS para químico,
  garantia, foto real ou de catálogo rotulada, país/origem quando relevante.
- Serviço catalogado declara escopo incluído/excluído, frequência, pessoal e insumos incluídos ou não
  (o clássico: aseo sem insumos × com insumos muda o preço 30% — comparativo que ignora isso mente).

### 3.2 Preço: três camadas, nunca misturadas

| Camada | Quem vê | Regra |
|---|---|---|
| **Preço de lista** (catálogo público opt-in) | Conjuntos da zona de cobertura | Com IVA discriminado (incluído/excluído explícito), vigência da oferta, frete incluído ou não |
| **Preço negociado** (contrato/OC de um conjunto) | Só aquele tenant (RLS) | Nunca vaza para outro conjunto, para a administradora de outro cliente nem para benchmark sem anonimização (§5.5) |
| **Preço de referência** (benchmark M75) | Opt-in, agregado, k-mínimo | Mediana/faixa por categoria-cidade; nunca preço nominal de um contrato identificável |

Preço é **dado versionado com vigência**, nunca constante nem sobrescrita silenciosa: cotização aceita
congela preço na OC; reajuste de contrato recorrente segue índice pactuado (IPC/SMMLV) com acta/adendo
registrado. Preço total antes de aceitar, sempre (Ley 1480 quando aplicável e, no B2B, por confiança:
frete, IVA, instalação e insumos aparecem discriminados, não no rodapé).

### 3.3 Estoque e disponibilidade — honestidade operacional

Fornecedor pequeno colombiano não tem estoque em tempo real integrável no dia 1. O modelo admite três
níveis declarados por item, e a UI mostra o nível, não uma promessa falsa:

1. **Sob consulta** (padrão): fornecedor confirma disponibilidade ao aceitar a OC, com prazo máximo de
   confirmação (ex.: 4 h úteis; vencido, OC expira e o comprador é avisado via M74).
2. **Estoque declarado**: quantidade atualizada pelo fornecedor (manual ou importação), com data/hora
   da última atualização visível; reserva ao aceitar OC, baixa ao despachar.
3. **Integrado** (API/ERP do fornecedor): disponibilidade consultada em tempo real atrás de adaptador
   (padrão integrações: adaptador atrás de porta, webhook=inbox, efeito=outbox M73); custo de
   integração medido em `integration_usage`.

Vender o que não tem e cancelar depois é evento de reputação/SLA (§8), não detalhe.

### 3.4 Cobertura, prazo e condições

Por item/categoria: cidades/zonas atendidas (raio ou lista), lead time típico, pedido mínimo (MOQ),
custo e prazo de frete, janela de entrega, condições de pagamento aceitas (contado, 15/30 dias),
garantia e política de devolução. Cobertura falsa (aceita e não entrega na zona) penaliza ranking.
Sinais anti-fraude M53 sobre catálogo: preço muito abaixo do benchmark + empresa nova + pedido de
anticipo = alerta humano antes da primeira OC (fornecedor fantasma é risco nomeado do M43).

---

## 4. Como se compra — quatro vias, uma trilha

### 4.1 As vias e quando cada uma manda

| Via | Quando | Aprovação | Exemplo |
|---|---|---|---|
| **Compra direta de catálogo** | Insumo padronizado, valor ≤ umbral menor | Admin/`purchasing`; consejo vê na rendição | Químicos de piscina, papel, EPP |
| **RFQ comparável** (cotação) | Valor entre umbral menor e umbral de licitação, ou item não padronizado | Admin + consejo conforme umbral (M36) | Troca de bombas, obra menor, insumos do trimestre |
| **Licitação formal selada** (M43 atual) | Contrato recorrente relevante ou > umbral de licitação | Comissão/consejo, abertura em dupla, acta | Vigilância, aseo, ascensores, administradora |
| **Contrato recorrente / marco** | Serviço contínuo ou fornecimento programado | Consejo (assembleia quando o regulamento/valor exigir) | Vigilância 12 meses, manutenção preventiva |
| **Compra coletiva L1** | Demanda agregável de vários conjuntos da mesma administradora | Cada consejo aprova a sua adesão (§5.5) | Insumos de aseo de 8 conjuntos |

Umbrales (`UM_MENOR`, `UM_LICITACION`) são **dado versionado por copropiedad** (regulamento), não
constante — dono da regra é M32/M24 reconciliados (lacuna D-6 da auditoria: decidir dono único;
recomendação: M24 guarda o dado, M32 guarda o processo de rendição/licitação). Fatiar compra para
fugir do umbral é sinal M53 (mesmo fornecedor+categoria+janela somando acima do umbral → alerta).

### 4.2 RFQ comparável sobre o motor M43

O M43 hoje recebe proposta selada e abre em dupla — não adjudica, não avalia, não gera contrato
(lacuna nomeada). A expansão desenha dois modos sobre o mesmo motor de convite/selo/auditoria:

- **Modo cotação (RFQ):** comprador publica necessidade estruturada (itens da taxonomia, quantidades,
  prazo, local, condições); fornecedores verificados da cobertura respondem em formulário comparável
  (preço por item, frete, prazo, garantia, validade da oferta). Preços dos concorrentes **cegos até o
  fechamento** (ninguém vê a oferta alheia antes do prazo — anti-leilão informal e anti-colusão);
  após fechar, quadro comparativo lado a lado para quem decide.
- **Modo licitação formal:** o fluxo selado atual (sobre cerrado, abertura em dupla em sessões
  distintas, integridade/alertas), acrescido de avaliação e adjudicação (§4.3) e geração de contrato.

Convite pode ser dirigido (fornecedores conhecidos do conjunto) ou aberto à categoria/cobertura —
aberto é o que cria mercado; dirigido é o que respeita a relação existente. Os dois registram a mesma
trilha. Resultado **volta ao fornecedor** (ganhou/perdeu, e para RFQ, posição/faixa sem expor preço
nominal do vencedor a quem perdeu, salvo processo formal que o regulamento mande publicar).

### 4.3 Avaliação e adjudicação

Matriz já especificada no M32: **40/20/15/15/10** (preço/qualidade-experiência/SLA-histórico/
cumprimento documental/condições) como padrão configurável por processo — publicada **antes** de
receber ofertas, nunca ajustada depois de ver preços. Declaração de conflito de cada avaliador
(quem avalia não é fornecedor nem parente/sócio dele; administradora que indica fornecedor relacionado
declara — §10.3). Adjudicação gera acta/registro com justificativa; não adjudicar ao menor preço é
permitido e exige motivo registrado (é assim que se compra qualidade sem virar suspeita).

### 4.4 Anti-colusão e integridade (Security C)

- Oferta selada/cega até fechamento; acesso a oferta alheia antes da abertura é impossível por RLS
  restritiva (padrão `vendor_bids_hidden_until_opened` já existente) e tentativas ficam em
  `access_audit_log`.
- Sinais M53: rodízio de vencedores, preços idênticos, mesmo IP/dispositivo/conta entre "concorrentes",
  fornecedor criado dias antes de vencer contrato grande. Sinal gera revisão humana, nunca sanção
  automática.
- Nenhum funcionário da plataforma nem da administradora edita oferta de fornecedor; correção é nova
  versão antes do fechamento, com histórico.

---

## 5. Contrato, ordem de compra e recorrência

### 5.1 Contrato recorrente

Contrato (M16/M24) com: partes (NITs), objeto/escopo, SLA e glosas (§8), preço e reajuste, vigência e
renovação (comparativo antes de renovar — renovação automática silenciosa proibida acima do umbral),
pólizas, SG-SST/PILA como obrigação contínua, confidencialidade e habeas data (fornecedor como
encargado de tratamiento quando acessa dado pessoal), cláusula de disputa (§8.3), terminación com acta
de entrega (livros, expedientes, senhas e ativos são da copropiedad). Contrato marco da administradora:
cada conjunto **adere com contrato próprio** — nunca guarda-chuva misturando NITs (regra já firmada no
blueprint 05 §2.6).

### 5.2 Ordem de compra (OC)

Toda compra — direta, RFQ adjudicada ou chamada de contrato marco — vira **OC numerada por
copropiedad**, com itens, preço congelado, imposto discriminado, prazo e local de entrega, centro de
custo/rubro do orçamento (M45) e aprovação conforme umbral (M36). OC é o documento que amarra o match
de 3 vias (§7.2): sem OC, fatura de fornecedor não entra em CxP salvo exceção justificada e aprovada
(urgência real existe; exceção registrada é diferente de bagunça). Criação idempotente
(`Idempotency-Key`) — retry com rede ruim não duplica compra.

### 5.3 Recorrência automática — plano de manutenção e estoque mínimo

Duas fontes geram **demanda**, nenhuma gera gasto sem teto:

1. **Plano de manutenção preventiva (M11/M23/M44):** evento programado (ex.: recarga de extintores,
   químicos de piscina do mês, certificação de ascensor) gera solicitação de compra/OT com antecedência
   (T-30/T-7 via M74), ligada ao ativo e ao contrato vigente se houver. Se há contrato marco com preço
   pactuado e valor dentro do teto pré-aprovado pelo consejo, a OC de chamada nasce automática e o
   admin só confirma; fora do teto ou sem contrato, vira RFQ.
2. **Estoque mínimo do almoxarifado do conjunto:** insumo com saldo abaixo do mínimo (contagem de
   entrada/saída ligada a recebimento §6 e consumo em OT) gera sugestão de reposição na quantidade de
   reposição pactuada; aprovação em um toque se dentro do orçamento do rubro.

Regras duras: teto mensal por categoria/rubro pré-aprovado; orçamento estourado bloqueia automação e
escala para humano; toda OC automática é visível e cancelável antes do aceite do fornecedor; IA pode
**propor** quantidade/fornecedor (histórico de consumo), humano aprova (padrão IA do blueprint:
propõe/aprova/audit M34).

### 5.4 Anticipo

Anticipo só com póliza de buen manejo ou contra entrega parcial, percentual teto por categoria e
aprovação do consejo acima do umbral. Pedido de anticipo alto de fornecedor novo é o sinal clássico
de golpe — a plataforma alerta, não financia.

### 5.5 Compra coletiva L1 (administradora)

Valor real da administradora multi-conjunto — e o ponto onde o desenho pode quebrar a confiança se
errar. Regras:

- Administradora agrega **demanda** (quantidades por categoria dos conjuntos participantes) e negocia
  preço/condição marco; **cada copropiedad emite sua OC, recebe sua fatura no seu NIT, paga da sua
  conta e aprova no seu consejo**. Dinheiro nunca passa por conta da administradora nem da plataforma.
- Participação opt-in por conjunto e por categoria; sair da coletiva não penaliza nem muda preço de
  contrato individual já pactuado.
- Fornecedor vê volume agregado e locais de entrega dos participantes que aderiram; não vê preço
  negociado individual de conjunto fora da coletiva, nem dado de residente.
- Economia obtida é **declarada por conjunto** na rendição M32 (preço coletivo × preço anterior/
  referência), e qualquer receita da administradora ou da plataforma sobre a coletiva é declarada
  junto (§10.3) — coletiva com rebate oculto é o escândalo que mata o produto.
- Anti-cartel do outro lado: coletiva de compradores não fixa preço de revenda nem exclui fornecedor
  por retaliação; critérios de entrada de fornecedor na coletiva são públicos (verificação + cobertura).

---

## 6. Entrega, recebimento e evidência (portería + check-points)

### 6.1 Ingresso e entrega

- OC aceita gera **autorização de ingresso** para o despachador/técnico (M3): QR de uso único com
  janela, placa/documento quando aplicável, anúncio ao admin/responsável via M74. Portería registra
  entrada/saída em <60s (meta de campo já firmada) — fornecedor não é visita comum nem entra sem
  registro porque "já conhece o guarda".
- Entrega de insumo: conferência contra OC (item/quantidade/lote/validade), foto da mercadoria e da
  guia/remisión, assinatura de quem recebe. Recebimento pode ser **parcial** (entrega fracionada gera
  recebimentos parciais ligados à mesma OC) e **com divergência** (faltante, avaria, item trocado →
  registro fotográfico e notificação ao fornecedor no ato; divergência não registrada na entrega vira
  disputa fraca depois).
- Serviço executado no local: OT (M11) com checklist, fotos antes/depois, medições quando aplicável e
  aceite segregado — quem executa não aceita o próprio serviço; aceite é do admin/supervisor, com
  evidência. Serviço recorrente de presença (vigilância/aseo/jardinagem) presta contas por
  **check-points QR** (M21): ronda/ponto lido alimenta SLA (§8), com anti-fraude proporcional e
  offline-first já desenhados (leitura <30s, PIN sem email, nenhuma sanção automática).

### 6.2 Segregação de funções (a regra que evita o golpe interno)

Quem **solicita** ≠ quem **aprova** ≠ quem **recebe** ≠ quem **paga**. Em conjunto pequeno sem gente
para quatro mãos, o mínimo é duas pessoas distintas entre aprovação e pagamento, com o consejo vendo a
trilha completa na rendição. O sistema impõe por papel (M36/M53), não por recomendação em manual.
Portería recebe e registra; não aprova qualidade nem preço. Admin aceita serviço; não altera conta
bancária do fornecedor. Contador causa e retém; tesorero/consejo libera pagamento acima do teto.

### 6.3 Devolução, garantia de insumo e pós-venda

Item defeituoso/fora de especificação: devolução registrada contra a OC, nota crédito do fornecedor
(§7) ou reposição com nova entrega evidenciada. Garantia de equipamento instalado liga ao ativo M23
(vida útil, garantia vigente aparece na ficha do ativo e bloqueia pagar reparo coberto sem alerta).

---

## 7. Fatura DIAN, CxP e pagamento (Integrations/API C)

### 7.1 Fatura eletrônica do fornecedor

- Fornecedor facturador electrónico emite **factura electrónica DIAN** contra o NIT da copropiedad;
  a plataforma recebe por portal, email de recepção ou integração, valida estrutura e **CUFE**,
  e registra eventos RADIAN quando aplicável (acuse de recibo, recibo do bem/serviço, aceitação
  expressa/tácita conforme norma vigente — confirmar com asesor/contador antes de prometer prazos).
- Quem não é facturador (regime/atividade) emite cuenta de cobro/documento suporte conforme norma;
  a plataforma guia o formato e não inventa fatura onde a DIAN não pede.
- OCR (M48, D8 pendente) **propõe** extração (NIT, valores, IVA, retenções sugeridas); humano confirma
  em ~30s. Fatura que chega por WhatsApp/email entra na mesma caixa — fluxo real do campo, não upload
  manual no portal que ninguém usa (lente FDE da auditoria M48).
- Quota de administração **não** é fatura nem gera IVA (expensa); quem fatura aqui é o fornecedor
  contra a copropiedad. Fatura de exploração de zonas comuns (M49–M51, PT DIAN D7) é outro fluxo e
  não se mistura com CxP de fornecedor.

### 7.2 Match de 3 vias e causação

CxP só nasce de **OC × recebimento/aceite × fatura** conferindo item, quantidade, preço e imposto
dentro de tolerância configurável. Divergência vai para fila de exceção com dono e prazo — não se
"ajusta" fatura para fechar o mês. Causação gera lançamento (M13 PUC ou export Siigo/Helisa M47 —
D18: export primeiro, livro interno coexistindo), retenções na fonte/ICA/IVA calculadas pela regra do
contador (a copropiedad é agente de retenção e obrigada a exógena; alíquotas são dado do country pack
validado por contador, nunca hardcoded), e vencimento conforme condição pactuada.

### 7.3 Pagamento

- Pagamento sai da **conta da copropiedad**, com dupla autorização acima do teto, para a conta
  verificada do fornecedor (§2.2). Nunca da conta de recaudo de cuotas misturada sem segregação
  contábil, nunca por conta pessoal do admin, nunca em espécie acima de caixa menor com suporte.
- Trilhos: transferência/arquivo bancário, pasarela quando fizer sentido, Bre-B via provedor quando
  amadurecer (D9: intent agnóstico já). Plataforma **não custodia** dinheiro da copropiedad e
  **não retém nem faz split** de pagamento/CxP do condomínio (D22) — nem na classe residente há
  retenção Wompi/dispersão a terceiro (D20/D23). Se um dia houver conta escrow/encargo fiduciário,
  é decisão nova com gate jurídico/financeiro, não evolução silenciosa.
- Estado do pagamento visível ao fornecedor (causado → aprovado → pago, com comprovante) — fornecedor
  que enxerga quando recebe dá preço melhor e não liga para o admin. Atraso da copropiedad também é
  registrado: reputação é bilateral (§8.2).
- Glosa/desconto (§8.1) entra como nota crédito ou desconto discriminado na CxP aprovada pelo consejo,
  nunca como pagamento menor sem explicação.

---

## 8. SLA, avaliação, glosa e disputa

### 8.1 SLA e glosa proporcional

Cada categoria tem SLA mensurável a partir de evidência que a plataforma já coleta:

| Categoria | SLA típico (configurável por contrato) | Evidência |
|---|---|---|
| Insumo | Entrega no prazo, completa, sem divergência | OC × recebimento (§6) |
| Vigilância | Postos cobertos, rondas cumpridas, minuta/novedades | Check-points M21, turnos M39/M52, minuta M3 |
| Aseo/jardinagem | Frequência e pontos cumpridos, insumos repostos | Check-points por equipe, foto amostral |
| Técnico/certificação | Visita no prazo, certificado válido entregue | OT M11, certificado M44 |
| Emergência | Tempo de resposta/chegada | Chamado → ingresso portería |

Glosa é **cláusula contratual prévia** (percentual por descumprimento, com teto mensal), aplicada com
pacote de evidência e janela de justificativa do fornecedor (48 h, padrão check-points) — dado de
ronda/SLA é indício com contraditório, **nunca sentença automática**. Glosa repetida escala: plano de
melhoria → não renovação → terminación conforme contrato. Plataforma calcula e documenta; quem decide
glosar é a copropiedad (admin propõe, consejo aprova acima do umbral).

### 8.2 Avaliação institucional

Ao fechar contrato/OC relevante, avaliação institucional (admin+consejo) por dimensões (prazo,
qualidade, cumprimento documental, atendimento). Visível a outras copropiedades só **agregada e com
consentimento** do fornecedor (opt-in B2B); avaliação negativa exige contraditório (resposta anexada).
Nota só com mínimo de avaliações. Ranking em RFQ/catálogo usa critérios publicados (verificação,
cobertura, SLA histórico, preço) — destaque pago só rotulado "Patrocinado", nunca disfarçado
(blueprint 05 §1 #16: ranking pago disfarçado = NUNCA).

### 8.3 Disputa

Escada contratual dentro da plataforma (não no WhatsApp do admin): registro com evidência → resposta do
fornecedor com prazo → mediação assistida pela administradora/plataforma (trilha e proposta, sem poder
de impor) → cláusula do contrato (conciliação/arbitraje/justiça). Enquanto disputa sobre um item está
aberta, retém-se **só o valor disputado** da CxP correspondente — reter fatura inteira por um item é
abuso que expulsa fornecedor bom. Plataforma não é parte nem árbitro na classe condomínio; na classe
residente, mediação com trilha e comprovante, sem valor retido pela plataforma (D20/D23).

---

## 9. Monetização por categoria — decidida (D22/D23, 2026-12-13; fecha D4)

### 9.1 O que D4 propunha, onde o B2B tensionava e o que D22/D23 decidiram

D4 (proposta histórica, hoje fechada): classe residente 10–15% em serviços + lead fee em liberal;
**classe condomínio 0% sobre CxP**; garantia limitada. **Decidido:** D20+D23 eliminam o % e o
pagamento protegido na classe residente (lead fee/assinatura fora do app); D22 mantém 0% sobre
contrato recorrente e admite comissão de insumo **só por fatura declarada plataforma→fornecedor**,
nunca retenção/split sobre pagamento/CxP. A lógica registrada: % sobre contrato da copropiedad cria incentivo
perverso (plataforma ganha quando o conjunto gasta mais) e o consejo rejeita pedágio sobre a cuota;
% sobre honorário jurídico/contábil gera resistência ética. Monetizar classe A seria plano de conta
profissional.

O marketplace de **insumos** tensiona essa proposta num ponto legítimo: compra de insumo é transacional,
comparável e repetida — é onde comissão de marketplace clássica funciona (quem paga é o fornecedor,
embutido no preço de venda dele, como em qualquer canal de distribuição). Já **serviço recorrente**
(vigilância/aseo) é contrato grande, negociado, com margem fina de mão de obra: % sobre ele é
exatamente o pedágio que D4 quer evitar. A reconciliação abaixo separa os dois em vez de forçar uma
regra única.

### 9.2 Aritmética ilustrativa (hipóteses declaradas, não dado de mercado)

Âncora SaaS publicada CO ≈ COP 1.000–1.600/unidade/mês (alegação de fornecedor, blueprint 03).
Conjunto ilustrativo de 200 unidades → SaaS ≈ COP 200–320 mil/mês.

| Cenário hipotético | Base mensal | Take | Receita/mês | Leitura |
|---|---:|---:|---:|---|
| Insumos via catálogo | COP 2,0 mi | 3% | COP 60 mil | ≈19–30% do SaaS do conjunto — relevante sem dominar |
| Insumos via catálogo | COP 2,0 mi | 5% | COP 100 mil | Fornecedor de commodity repassa ou sai; testar elasticidade |
| Vigilância (contrato) | COP 30 mi | 2% | COP 600 mil | ≈2–3× o SaaS inteiro — consejo lê como pedágio e rejeita |
| Assinatura fornecedor V2 | — | fixa | COP 50–150 mil/empresa | Previsível; só vale se houver demanda real de RFQ |
| Lead fee RFQ qualificada | por processo | fixa | COP 20–80 mil/RFQ | Cobra pela oportunidade, não pelo gasto do conjunto |

Conclusão aritmética: **% pequeno em insumo transacional é receita saudável; % qualquer em contrato
recorrente grande distorce incentivo e confiança.** É a mesma conclusão qualitativa de D4, agora com
número.

### 9.3 Modelo por categoria (decidido em D22/D23; percentual D-MKT-1 a testar)

| Categoria | Modelo decidido | Quem paga | Por quê / impacto se diferente |
|---|---|---|---|
| **Insumos commodity** (aseo, papel, químicos, EPP) | Comissão baixa sobre venda via catálogo/OC (faixa a testar: 2–5%), **só por fatura declarada plataforma→fornecedor**, declarada ao consejo; nunca retenção/split sobre CxP | Fornecedor (pela fatura) | Transacional e comparável; fornecedor já paga canal de distribuição. Comissão alta (>8%) espanta oferta ou infla preço ao conjunto |
| **Insumos especializados/equipamento** | Comissão menor (fatura declarada D22) ou lead fee por RFQ adjudicada | Fornecedor | Ticket alto, margem variável; % alto vira negociação fora da plataforma |
| **Serviços recorrentes** (vigilância, aseo, jardinagem, piscina) | **0% sobre contrato** (D22) + assinatura de conta verificada do fornecedor | Fornecedor (assinatura) | Preserva confiança do consejo; receita vem de acesso a demanda qualificada e ferramentas (SLA, check-points, CxP visível) |
| **Serviços técnicos/certificação** (ascensores, bombas, RETIE) | 0% sobre contrato + assinatura; lead fee opcional em emergência | Fornecedor | Categoria regulada e de confiança; % sobre certificação de segurança é indefensável |
| **Profissionais liberais classe condomínio** (advogado, contador, revisor) | 0% sobre honorários + plano de conta | Profissional | Resistência ética já registrada em D4 |
| **Emergência/urgência** (cerrajero, plomero do conjunto) | Lead fee fixo; se quem paga é o residente, sem comissão transacional (D23) — lead fee/assinatura fora do app | Fornecedor (lead/assinatura) | Urgência paga por velocidade; não misturar com contrato nem com serviço ao residente |
| **Destaque/patrocinado** | Fixo, rotulado "Patrocinado", fora de RFQ selada | Fornecedor | Nunca dentro de licitação formal nem disfarçado de ranking |
| **Compra coletiva L1** | Mesmo modelo da categoria + eventual taxa de gestão declarada por conjunto participante | Declarado na rendição | Rebate oculto proibido (§5.5); se houver taxa, consejo aprova antes |

Alternativas consideradas (histórico): **(A)** 0% em tudo B2B + só assinatura (mais confiança,
receita mais lenta, depende de volume de RFQ para a assinatura valer); **(B)** % em tudo incluindo
recorrente (mais receita por conjunto, risco alto de rejeição do consejo e de desintermediação);
**(C) híbrido acima — decidido por Julio em D22/D23 (2026-12-13)** (comissão de insumo só por fatura
declarada, 0% em contrato recorrente, sem % sobre serviço ao residente). Comissão/lead/assinatura
são **dado por categoria** no motor de monetização, não constante no código — fixar o percentual da
faixa 2–5% (D-MKT-1, segue aberta) não exige reescrever, exige configurar e comunicar.

### 9.4 Regras de cobrança da monetização

- Comissão de insumo é faturada **pela plataforma ao fornecedor** (com seu tratamento tributário
  validado por contador — gate fiscal do blueprint 07 §C sobre a **fatura declarada**), **nunca**
  por retenção, split ou desconto — escondido ou não — sobre pagamento/CxP da copropiedad (D22). O conjunto paga o preço da OC; o fornecedor paga a
  comissão do canal. Os dois valores aparecem discriminados para quem tem direito de vê-los: consejo
  vê preço pago e que existe comissão do fornecedor na categoria (transparência §10.3); fornecedor vê
  sua comissão item a item.
- Assinatura de fornecedor tem plano gratuito funcional (cotizar RFQ dirigida, catálogo básico) —
  paywall antes de demanda mata oferta; plano pago vende volume (RFQ aberta, coletiva, relatórios SLA,
  múltiplas sedes/usuários). Sem exclusividade de categoria nem de conjunto, nunca.
- Lead fee só por lead **qualificado e entregue** (RFQ real, dentro da cobertura, com prazo), com
  crédito automático se o processo for cancelado sem adjudicação por culpa do comprador — cobrar por
  lead fantasma destrói o lado da oferta em um mês.

---

## 10. Regras de confiança: anti-desintermediação, transparência, conflito, Ley 1581

### 10.1 Anti-desintermediação proporcional

Desintermediação B2B não se evita escondendo telefone — fornecedor e admin vão se conhecer na
portería. Evita-se fazendo a plataforma ser **o caminho mais fácil e o registro que protege os dois**:
OC em um toque a partir do histórico, pagamento com estado visível, SLA/glosa documentados, reputação
que vale em outros conjuntos, RFQ que traz demanda nova. Medidas proporcionais:

- Onde há comissão (insumo transacional), cláusula de não-circunvenção **limitada** (mesma categoria,
  mesmo conjunto, janela curta após a introdução — ex.: 6–12 meses, a validar com asesor) com
  consequência proporcional (comissão devida pela fatura declarada D22), nunca multa punitiva, retenção/split nem bloqueio de CxP legítima.
- Onde não há comissão (contrato recorrente), **nenhuma** cláusula anti-contato: a relação é do
  conjunto com seu fornecedor; a plataforma ganha por ser a ferramenta de gestão, não por ser porteiro.
- Proibido por desenho: ler/raspar WhatsApp alheio para detectar negociação fora, esconder contato após
  contrato assinado, reter documento do fornecedor como refém. Além de ilegal/antiético, não funciona.
- Sinal de saída (OCs param, contrato segue) gera conversa comercial e melhoria de produto, não punição.

### 10.2 Transparência ao consejo

Toda receita da plataforma ligada ao gasto do conjunto aparece na **rendição M32**: categoria, modelo
(comissão do fornecedor/assinatura/lead), valor agregado do período. Consejo aprova umbrales e
contratos sabendo como a plataforma ganha. Preço total discriminado antes de aceitar (§3.2); ranking e
critérios de RFQ publicados (§4.3, §8.2); patrocinado rotulado. Receita declarada é
princípio já firmado (blueprint 03 P10) — marketplace é onde ele mais importa.

### 10.3 Conflito de interesse da administradora (e da plataforma)

- Administradora que indica/fornece empresa relacionada (sócia, do mesmo grupo, com rebate) **declara**
  no processo; declaração fica no registro da RFQ/contrato e visível ao consejo. Não declarar e ser
  descoberto é causa de terminación do contrato de administração — a plataforma dá a trilha, o contrato
  dá a consequência.
- Quem indica não avalia nem aprova sozinho (§4.3); adjudicação a relacionado exige comparativo com
  pelo menos as cotações do umbral e justificativa registrada.
- Funcionário da plataforma não recebe de fornecedor; verificação e vendas segregadas (§1.3);
  destaque pago nunca entra em licitação selada (§9.3).
- Fornecedor que também é residente/consejero do conjunto declara e se abstém de votar/aprovar a
  própria contratação.

### 10.4 Ley 1581 e dados pessoais (Security C)

- Papéis: copropiedad e fornecedor são responsáveis pelos dados que coletam; plataforma é encargada
  com contrato de tratamiento, finalidade declarada por fluxo (verificação, ingresso, SLA, pagamento).
- Mínimo necessário: operário (§2.3), antecedentes só com consentimento e finalidade, geolocalização
  só em perímetro externo de ronda (padrão check-points), sem biometria, sem trilha contínua.
- Direitos do titular operáveis (M77 cumplimiento): consulta, correção, supressão quando cabível,
  com radicado e prazo; registro de bases/RNBD conforme aplicável; retenção por tipo de dado com
  execução real, não só política escrita.
- Contato comercial com fornecedor/residente respeita opt-in por finalidade e janela Ley 2300 quando
  aplicável; WhatsApp via Baileys (D6 decidido) com número da administradora/condomínio, ritmo
  conservador, sessão monitorada e fallback email/push/SMS — abstração de canal no M74 para trocar de
  provedor sem reescrever. Notificação de RFQ/OC é transacional; marketing de fornecedor para residente
  é outra finalidade e outro consentimento, nunca herdado.
- Preço negociado, avaliação nominal e dado de um tenant não alimentam outro tenant nem benchmark
  identificável (§3.2, §8.2). Catálogo público expõe só campos opt-in do fornecedor.

---

## 11. Integração total módulo a módulo

Evento só com consumidor nomeado (outbox M73, consumidor padrão M74); escrita que pode repetir é
idempotente; contrato Zod em `packages/contracts` consumido por API e web; RLS regra C
(`TO gestiaph_app`, FORCE, FK composta tenant) em toda tabela nova; migration só no slot confirmado da
fila viva (journal até 0105; 0106 #514 → #659 → #634), um turno por vez.

| Módulo | Integração com marketplace B2B |
|---|---|
| M1/M2 directorio/papéis | Papéis `vendor_member`, `purchasing`; vínculo empresa↔pessoa; landing por papel |
| M3 portería | Autorização de ingresso QR do fornecedor, minuta, registro entrada/saída <60s |
| M4 paquetería | Entrega de insumo pequeno segue trilha de pacote quando não há recebimento formal |
| M5 PQRS | Reclamação de serviço vira caso ligado a contrato/OT sem perder radicado |
| M6/M74 comunicações/notificações | RFQ, aceite de OC, entrega, vencimento de documento/PILA, CxP paga — opt-in, Ley 2300, Baileys+fallback |
| M7 reservas | Interdição de zona por obra/serviço bloqueia reserva |
| M8/M45 cartera/orçamento | OC consome rubro do orçamento; estouro bloqueia automação (§5.3) |
| M9/M35/M55 pagamentos/tesouraria/Bre-B | Pagamento CxP da conta da copropiedad; conciliação; Bre-B via provedor (D9) |
| M10 assembleia | Contrato que exige assembleia registra acta como pré-condição |
| M11 manutenção/OT | Preventivo gera demanda/OC; OT evidência e aceite; corretiva pode virar RFQ |
| M13/M47 contabilidade/sync | Causação, retenções, exógena, export Siigo/Helisa (D18) |
| M16 documentos | Contrato, pólizas, certificados, acta de adjudicação/entrega versionados |
| M21 segurança/check-points | SLA de vigilância/aseo por ponto QR; ocorrência vira OT/incidente |
| M23 patrimônio | Ativo com garantia/fornecedor mantenedor; equipamento comprado entra no inventário |
| M24 proveedores | **Dono** cadastro/OC/CxP/avaliação (verticalizar o domínio órfão, PR #583) |
| M25 convivência | Fornecedor que descumpre regulamento entra no devido processo, não em lista negra informal |
| M26 seguros | Pólizas do fornecedor e do conjunto; sinistro ligado a serviço/obra |
| M27/M28/M30 catálogos | Mesmo padrão de listing opt-in; mesma empresa nas duas classes (§1.2) |
| M29 publicidade | Patrocinado rotulado, fora de licitação selada |
| M31 traspaso | Contratos/fornecedores vigentes inventariados na troca de administradora |
| M32 rendición | Transparência de gasto, coletiva, receita da plataforma (§10.2) |
| M34 audit | Verificação, adjudicação, glosa, mudança de conta bancária — hash-chain |
| M36 aprovações | Umbrales de compra/contrato/glosa; quem solicita não aprova |
| M39/M52 pessoal/turnos | Pessoal do fornecedor em turno/posto; credencial e PILA |
| M43 portal proveedor | **Dono** RFQ/licitação selada; conta reutilizável entre conjuntos (lacuna atual) |
| M44 obrigações | Vencimento de licença/póliza/certificado/PILA com alerta 60/30/15 |
| M48 OCR | Fatura propõe, humano confirma (§7.1); provedor D8 |
| M49–M51 exploração | Não mistura: fatura de zona comum ≠ CxP de fornecedor (§7.1) |
| M53 anti-fraude | Fornecedor fantasma, colusão, fatiamento de compra, troca de conta |
| M69 intranet | Vitrine residente consome mesmo catálogo; fornecedor B2B não posta como residente |
| M73/M75 eventos/analytics | Outbox de eventos; benchmark de preço opt-in anonimizado k-mínimo |
| M76 SG-SST | Pré-condição de OT de risco; inspeções de contratista |
| M77 cumplimiento | Ley 1581/DSAR, SARLAFT triagem, RNBD |
| M78 ambiental | Resíduo de obra/fumigação com disposição registrada quando aplicável |
| Plataforma M59–M63 | Fila de verificação, moderação de catálogo, billing de assinatura/lead e fatura declarada de comissão de insumo do fornecedor (D22/D23) |

**Estados mínimos** (toda transição auditada e notificada via M74):
`supplier: registrado → en_verificacion → verificado(V1/V2/V3) → suspendido → verificado`;
`rfq: borrador → abierta → cerrada → en_evaluacion → adjudicada | desierta | cancelada`;
`purchase_order: borrador → aprobada → aceptada → despachada → recibida(parcial|total|con_divergencia) → facturada → en_cxp → pagada`;
`contract: borrador → en_aprobacion → vigente → en_renovacion → terminado`.
Eventos `marketplace.supplier.verified.v1`, `procurement.rfq.closed.v1`,
`procurement.order.accepted.v1`, `procurement.delivery.received.v1`,
`payables.invoice.matched.v1`, `payables.payment.released.v1` — cada um com consumidor nomeado
antes de existir.

**Segurança de dados (Security C):** identidade do fornecedor é cross-tenant com leitura pública só de
campos opt-in; preço negociado, OC, CxP e avaliação nominal são tenant-scoped com RLS regra C e
predicado de papel/engagement, não só GUC de copropiedad; oferta de RFQ selada herda a policy
restritiva do M43; classe residente continua **sem** membership nem GUC de copropiedad; conta
bancária e documentos de verificação com acesso mínimo, grant por coluna e trilha M34; token de
convite só como hash (padrão M43), rate-limit público por IP/token.

---

## 12. Ordem de construção, aceite e decisões (D22/D23 decididas; D-MKT-1 aberta)

### 12.1 Ondas (reconciliado com backlog 06 — sem épico duplicado)

| Corte | Escopo | Depende | Aceite verificável |
|---|---|---|---|
| **E-MKT-1 Conta e verificação** (estende B2.11) | Conta empresa reutilizável, V1/V2 documental com validade, fila L0, papéis `vendor_member`/`purchasing` | B0.5 vínculos, B0.6 M34 | Documento vencido suspende novo contrato; verificação auditada com fonte/revisor |
| **E-MKT-2 Cadeia fiduciária** (M24 vertical) | Cadastro por tenant, OC, recebimento portería, fatura+match 3 vias, CxP dupla autorização | B1.3/B1.4 dinheiro, B2.1 contábil | OC→entrega evidenciada→fatura→CxP→pago sem Excel; segregação imposta por papel |
| **E-MKT-3 RFQ comparável** (estende M43/B2.11) | Modo cotação cega, quadro comparativo, avaliação 40/20/15/15/10, adjudicação→contrato/OC, resultado ao fornecedor | E-MKT-1/2, M36 criar aprovação | RFQ com 3 ofertas comparáveis adjudicada com acta; perdedor recebe resultado |
| **E-MKT-4 Catálogo e compra direta** | Taxonomia, preço lista, cobertura, estoque declarado, compra direta ≤ umbral | E-MKT-1/2 | Insumo comprado do catálogo vira OC/CxP na mesma trilha |
| **E-MKT-5 SLA/glosa + recorrência** | SLA por categoria, check-points→glosa com contraditório, demanda do plano preventivo e estoque mínimo com teto | B2.4 manutenção, B2.12 check-points | Glosa calculada com evidência e justificativa registrada; OC automática só dentro do teto |
| **E-MKT-6 Coletiva L1 + monetização** | Compra coletiva opt-in, motor comissão (fatura declarada D22)/lead/assinatura por categoria, rendição da receita | B2.10 L1, D22/D23, gate fiscal da fatura declarada | Coletiva com OC/fatura por NIT; receita declarada na rendição M32; zero retenção/split sobre CxP |

Marketplace transacional continua **Onda 3** no backlog (B3.1 residente); o B2B aqui antecipa só a
cadeia que a Onda 2 já precisa (B2.11 profissional-condomínio + M24/M43), sem puxar vitrine antes de
dinheiro e verificação existirem. Estimativa relativa: E-MKT-1 M, E-MKT-2 L, E-MKT-3 L, E-MKT-4 M,
E-MKT-5 L, E-MKT-6 M — a fatiar em PRs com seed demo e testes cross-tenant/cross-papel no padrão do
blueprint 05 §3.

### 12.2 Decisões só do Julio (D4/D4-B2B decididas em D22/D23; restantes com recomendação + impacto)

| # | Decisão | Recomendação dos C | Impacto se diferente |
|---|---|---|---|
| D4-B2B | Monetização fornecedor-empresa | **DECIDIDA por D22 (2026-12-13):** híbrido §9.3 — comissão de insumo só fatura declarada plataforma→fornecedor, nunca retenção/split sobre CxP, 0% contrato recorrente + assinatura | 0% total = receita lenta; % total = rejeição do consejo (alternativas descartadas) |
| D4 (original) | Comissão classe residente 10–15% + lead fee | **FECHADA por D20+D23 (2026-12-12/13):** sem % sobre serviço ao residente; lead fee/assinatura fora do app | Uma política só com D4-B2B, como recomendado |
| D-MKT-1 | Faixa de comissão de insumo e teto | **Segue aberta:** testar 2–5% com fornecedores do piloto antes de fixar o percentual | Fixar sem testar espanta oferta ou deixa margem |
| D-MKT-2 | Assinatura fornecedor: preço e plano gratuito | Gratuito funcional + pago por volume (§9.4) | Paywall cedo mata oferta; tudo grátis não monetiza |
| D-MKT-3 | Coletiva L1 já no piloto com administradora (D3) | Sim, 1 categoria de insumo, opt-in | Sem coletiva, L1 perde o argumento comercial mais forte |

### 12.3 Gates de asesor (antes de prometer)

Responsabilidade da plataforma na verificação de fornecedor; tratamento fiscal (IVA/retenções aplicáveis) da **fatura declarada** de comissão/assinatura do fornecedor (D22 — retenção/split sobre pagamento/CxP do condomínio são proibidos, não gate); eventos RADIAN e aceitação de fatura (prazos); cláusula de não-circunvenção e sua
exigibilidade; antecedentes/habeas data de operários; alcance SARLAFT na verificação de empresa;
licenças setoriais por município/categoria (vigilância, piscina, fumigação). Norma municipal e
regulamento do conjunto = configuração por copropiedad, nunca regra dura no código sem fonte oficial.

---

## 13. Riscos nomeados

1. **Vitrine vazia:** catálogo sem fornecedor verificado da zona é prateleira vazia — lançar por
   categoria-cidade com oferta real (fornecedores atuais dos conjuntos do piloto primeiro), não nacional.
2. **Conselho desconfiado:** qualquer receita percebida como oculta contamina o SaaS inteiro; por isso
   declaração na rendição desde o primeiro peso cobrado.
3. **Fornecedor fantasma / golpe de anticipo:** verificação V1+ antes de OC, anticipo só com póliza,
   sinais M53, conta bancária titular=NIT.
4. **Administradora capturando a coletiva:** rebate oculto ou fornecedor relacionado sem declaração —
   trilha + declaração obrigatória + economia declarada por conjunto.
5. **Colusão em RFQ:** oferta cega/selada, sinais M53, avaliação publicada antes das ofertas.
6. **Glosa automática injusta:** evidência é indício, contraditório de 48 h, decisão humana — padrão
   check-points aplicado ao dinheiro.
7. **Dado pessoal do operário vazando:** mínimo necessário, finalidade, DSAR operável (M77).
8. **Construir vitrine antes da cadeia:** sem M24/CxP/M34/M74, marketplace é lista de telefones;
   ordem do §12.1 é a mitigação.
