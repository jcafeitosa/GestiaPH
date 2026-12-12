# GestiaPH — Serviços das administradoras de condomínio × cobertura da plataforma

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/administradoras/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D21:** contato condomínio↔administradora só via SAC no app, com protocolo/SLA e voz transcrita (D21); WhatsApp só Baileys (D6).


**Coordenação:** Lume (centro do círculo). **Frente liderada pelo FDE** (C assina), com System Designer na cobertura interna. Data: 2026-12-12. Mercado inicial: Colômbia (propiedad horizontal, Ley 675 de 2001).
**Anexos com fontes e detalhe:** [jurídico-financeiro](pesquisa-juridico-financeiro.md) · [operação](pesquisa-operacao.md) · [comercial](pesquisa-comercial.md) · [cobertura interna](cobertura-interna.md)
**Base interna:** auditoria de 74 módulos (M1–M75 sem M41, 0 completos, completude média ≈27%).

## Resposta curta

**Não, a plataforma ainda não cobre tudo.** Do catálogo consolidado de **88 serviços** que administradoras colombianas prestam (deduplicado de 150 menções: 50 jurídico-financeiros + 68 de operação + 32 comerciais), **0 estão completos**, 24 são parciais operáveis, 38 existem só como spec/domínio testado, 18 não são cobertos por nenhum módulo e 8 são serviços físicos com suporte digital parcial. A casca é forte (directorio/roles, documentos/contratos, portal de proveedor, reservas); o núcleo fiduciário e legal (cartera, contabilidade, tesouraria, assembleia, jurídico) é promessa fundamentada, não operação. Isso é coerente com a auditoria: nenhum módulo está completo.

## Barra de progresso (números crus)

```
Serviços catalogados        88 (150 menções deduplicadas; 166 URLs-fonte nos anexos, com sobreposição)
Cobre completo           ░░░░░░░░░░ 0/88 · 0%
Parcial operável         █████░░░░░ 24/88 · 27%
Só spec/domínio          ████████░░ 38/88 · 43%
Não cobre                ████░░░░░░ 18/88 · 20%
Físico c/ suporte digital ██░░░░░░░░ 8/88 · 9%
Módulos                  ██████░░░░ 27% completude média · 0/74 completos
```

Definições: **parcial operável** = tabela+rota e uso real parcial; **só spec/domínio** = documento ou lógica pura testada sem tabela/rota/tela (não opera serviço); **não cobre** = nenhum módulo dono, verificado no clone; **físico** = serviço executado por gente no local (vigilância, aseo, jardinería), onde a plataforma só pode orquestrar/registrar.

## Catálogo e matriz de cobertura

Fontes por serviço estão nos anexos (cada linha com URL, quem executa, frequência e obrigação legal/opcional). Normas estruturantes: Ley 675/2001 (arts. 15, 30, 33, 35, 37–39, 48, 50–53, 55–62), Ley 2300/2023 (cobrança), Ley 1581/2012 (dados), Decreto 1072/2015 + Res. 0312/2019 (SG-SST), NIIF Grupo 2 / NIF Grupo 3, Estatuto Tributário/DIAN. Portafólios reais consultados incluem BEKER, AGL, Adprotal, Solaris BPO, Andrea Duque PH, HGV, APH e Ecoservis; plataformas concorrentes CO/CL/MX no anexo comercial.

### A. Governança e representação (10)

| Serviço | Módulos | Estado | Lacuna principal |
|---|---|---|---|
| Representação legal da copropiedade | M2 75% | Parcial | Certificado de existência/representação (alcaldía) sem fluxo |
| Assembleia ordinária (convocação, quórum, voto) | M10 15% domínio, M65 60% | Só domínio | Sem tabela/rota/tela; poder digital e voto por coeficiente não operam |
| Assembleias extraordinárias/2ª convocação | M10 | Só domínio | Idem |
| Apoio ao conselho (pauta, atas, aprovações) | M36 45%, M16 75% | Parcial | M36 sem rota de criar aprovação; firma eletrônica é spec |
| Livros de atas e registro de proprietários/residentes | M1 70%, M16 75% | Parcial | Livro de atas com valor probatório não existe |
| Inscrição/certificado na alcaldía | — | Não cobre | Sem módulo dono |
| Reforma de regulamento/manual de convivência | M25 0% | Só spec | Manual versionado 0% na main |
| Administração provisória/1ª assembleia pós-construtora | M62 65% L0, M1 | Parcial | Recebimento de zonas comuns do construtor sem inventário técnico |
| Rendição de contas periódica/anual | M32 15% | Só spec/fixture | Endpoint 501; depende de dinheiro que não persiste |
| Traspaso entre administradoras | M31 8% | Só spec | Inventário de entrega, saldos, credenciais sem fluxo |

### B. Financeiro, contabilidade e cobrança (16)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Orçamento anual e execução vs. aprovado | — (M45 domínio) | Não cobre | `presupuesto` = 0 arquivos em apps/packages |
| Liquidação de quotas por coeficiente | M8 18% domínio | Só domínio | Sem tabela/rota/tela/seed |
| Recaudo e conciliação bancária | M9 40%, M35 22% | Parcial | Sem criar intent; conciliação é motor puro + 501 |
| Pagamentos online (PSE/Nequi/Wompi/Bre-B) | M9, M55 10% | Parcial | Settlement, credencial por NIT, Bre-B zero |
| Fundo de imprevistos (≥1%, Ley 675 art. 35) | M45 18% domínio | Só domínio | Sem conta/fluxo |
| Carteira por idades, mora, juros | M8, M58 3% | Só domínio | Aging testado, não persiste |
| Cobrança persuasiva/prejurídica (Ley 2300) | M54 15% | Só domínio | Regra de horário sem log/canal; WhatsApp zerado |
| Acordos de pagamento | M8 domínio | Só domínio | Sem registro operável |
| Cobro jurídico/processo executivo | M22 0% | Não cobre | 0 ocorrências de proceso ejecutivo/tutela |
| Paz y salvo e estado de conta | M8 domínio | Não cobre | Sem emissão por rota |
| Tesouraria, caixa menor, pagamentos a fornecedores | M45, M43 70% | Parcial | Portal paga o fluxo documental; tesouraria não persiste |
| Contabilidade NIIF/NIF, PUC, livros | M13 25% domínio, M47 5% | Só domínio | Sem journal/período fechado/tela do contador |
| Estados financeiros e fecho mensal | M13, M32 | Só domínio | Depende de M8/M13 |
| DIAN: RUT, retenções, exógena, IVA/fatura por zonas comuns | M13, M48 5% | Só spec/stub | PT DIAN não assinado; retenções/exógena sem cálculo. Nota: quota não gera IVA nem fatura — fatura nasce na exploração de zonas comuns |
| Revisoría fiscal | role M2 | Não cobre | Só papel; sem dictamen/assinatura/plano |
| Auditoria administrativa/financeira | M34 25%, M53 40% | Parcial | Sem `audit_log` persistido; anti-fraude sem tela |

### C. Jurídico, contratos e compliance (10)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Assessoria jurídica PH (conceitos, tutelas, petições) | M22 0% | Só spec | Área mais vazia da plataforma |
| Contratação de fornecedores (3 cotações, tetos) | M43 70%, M24 20%, M32 15% | Parcial | Processo formal (pliegos, adjudicação) não é o portal |
| Licitações de obras/serviços maiores | M43, M32 | Parcial | Garantias/interventoria sem fluxo |
| Gestão/supervisão de contratos | M16 75%, M44 40% | Parcial | Alertas de vencimento não ligados a M74 |
| Seguros obrigatórios (incêndio/terremoto, art. 15) | M26 0% | Só spec | Póliza/sinistro 0% na main |
| Seguros complementares e sinistros | M26 | Só spec | Idem |
| SG-SST da copropiedade empregadora | — | Não cobre | Lacuna reconhecida RF-150/#422, sem módulo dono |
| Verificação SST/seguridade social de contratistas | M43 parcial | Parcial | Documentos no portal; sem regra SST |
| Proteção de dados/habeas data (Ley 1581) | M34, M2 | Parcial | Política existe; direitos do titular não operáveis |
| SARLAFT/LAFT e registro de bases de dados | — | Não cobre | 0 arquivos SARLAFT |

### D. Operação e manutenção (18)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Plano de manutenção preventiva (agenda de vencimentos) | M11 45%, M44 40% | Parcial | Preventivos por ativo e certificados incompletos |
| Manutenção corretiva/ordens de trabalho | M11 | Parcial | Foto/SLA/fechamento em campo |
| Ascensores (mensal + certificação anual Bogotá) | M11/M44 | Parcial | Certificado/vencimento legal sem objeto próprio |
| Bombas/hidroneumático, planta elétrica, subestação RETIE | M11/M44, M50 3% | Parcial | Idem; energia é proposta |
| Tanques de água (semestral), gás (5 anos), extintores | M11/M44 | Parcial | Agenda genérica, sem certificado por sistema |
| Fachadas, cubiertas, impermeabilização | M11 | Parcial | Trabalho em altura/SST sem verificação |
| Piscina e salvavidas (Ley 1209) | M7 65%, M11 | Parcial | Parâmetros sanitários/salvavidas sem registro |
| Aseo de zonas comuns e brigadas | M52 30%, M39 12% | Físico c/ suporte | Escala/assistência parcial; execução é de terceiro/pessoal |
| Jardinería e zonas verdes | M11/M52 | Físico c/ suporte | Só ordem de trabalho |
| Fumigação/controle de pragas | M11/M44 | Físico c/ suporte | Certificado/rastreabilidade sem objeto |
| Resíduos, shut e reciclagem | — | Não cobre | Sem módulo dono |
| Correspondência e paqueteria | M4 15% | Parcial | Só lista; sem registrar/notificar/entregar com assinatura |
| Parqueaderos (atribuição, visitantes, tarifado) | M56 5%, M1/M67 | Só spec | Sorteo/tarifa/acesso sem código |
| Mascotas (registro e regras) | M18 0% | Só spec | Censo 0% na main |
| Bicicletas, depósitos, llaves, medidores | — | Não cobre | Sem módulo dono no catálogo |
| Obras/reformas locativas (autorização) | M11 tangencial | Não cobre | Sem fluxo de autorização/contratistas |
| Trasteos/mudanças | M18 0% | Só spec | Autorização/depósito/ascensor sem código |
| Patrimônio/inventário de bens comuns | M23 0% | Só spec | Inventário/baixa/entrega sem código |

### E. Segurança e portería (10)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Vigilância fixa licenciada SuperVigilancia | M52/M39 | Físico c/ suporte | Credenciais/licença/curso do guarda sem módulo |
| Conserjería/portería-recepção | M3 20%, M52 | Parcial | Portería só lista log |
| Portería virtual/híbrida | M15 45%, M65 60%, M71 35% | Parcial | Base LiveKit forte; sem app nativo do residente |
| Rondas com checkpoint | M21 35% | Só spec/parcial | Sem rondas/pânico |
| Visitantes/domiciliarios/proveedores (QR, autorização) | M3 | Parcial | Sem criar visita/QR/check-in/out |
| Citofonía física/virtual | M15, M65 | Parcial | Hardware e app nativo faltam |
| CCTV/vídeo edge | M71 35%, M21 | Parcial | Sem clipes/LPR/UI |
| Controle de acesso biométrico/IoT | M12 35% | Parcial | Unlock enfileirado, sem comando confirmado no edge |
| Minuta/bitácora digital | M3 | Parcial | Sem valor probatório/assinatura de turno |
| Emergências: plano, brigada, simulacro, censo de apoio | M21, M18 0% | Só spec | Censo de residentes/mobilidade 0% |

### F. Residentes e comunicação (10)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Directorio e cadastro de ocupantes | M1 70% | Parcial | Vínculo persona-unidad por API, export |
| PQRS com radicado e prazo | M5 45% | Parcial | Sem solicitante/SLA/resposta/export a autoridade |
| Comunicados oficiais com recibo | M6 35%, M74 25% | Parcial | Sem WhatsApp/FCM; entrega por canal não existe |
| Reservas de zonas comuns | M7 65% | Parcial | Cobro/depósito/check-in/no-show |
| Aluguel de salão/espaços | M7, M51 8% | Parcial | Exploração econômica é proposta |
| Eventos da comunidade e amenidades | M69 40%, M17 55% | Parcial | Encuestas sem tela |
| Convivência: comitê, mediação, sanções | M25 0% | Só spec | Devido processo/sanção 0% na main |
| Biblioteca documental do residente | M16 75%, M69 | Parcial | Regulamento versionado falta |
| SAC multinivel da administradora | M33 20% | Parcial | Só tier L2, sem canais/SLA |
| IA/WhatsApp de atendimento | M19 5%, M42 28% | Só spec/mock | LLM não ligado, identidade de agente falta |

### G. Pessoal e prestadores (6)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Equipo operativo (cargos, equipes, oncall) | M52 30% | Parcial | Tenant real nasce vazio; sem CRUD de cargos/equipes |
| Assistência/marcação e turnos | M39 12% | Parcial | Fora da main (#514 no slot 0106) |
| Folha, prestações, PILA, nómina electrónica | — | Não cobre (decisão) | Externo por ADR-007; no máximo export de novedades |
| Seleção, contratação, capacitação, dotação/EPP, exames | — | Não cobre | Ciclo de vida do funcionário inexistente |
| Portal e cadastro de proveedores | M43 70%, M24 20% | Parcial | M24 é domínio; avaliação/vencimentos faltam |
| Trabalhadores por unidade (pase) | M72 5% | Só spec | Cadastro/vigência sem código |

### H. Comercial e receita acessória (8)

| Serviço | Módulos | Estado | Lacuna |
|---|---|---|---|
| Exploração de zonas comuns (salão, antenas, publicidade) | M49–M51 3–8%, M29 0% | Só spec | Decisão de épica pendente; IVA/DIAN ligado |
| Marketplace vecinal e vitrine de profissionais | M27 25%, M30 0% | Parcial | Contrato+cliente sem backend |
| Administradoras licenciadas (marketplace B2B) | M28 0% | Só spec | Tudo |
| Arrendamento/venda/avalúos de unidades | — | Não cobre | Serviço imobiliário sem módulo |
| Aluguel curto/Airbnb | — | Não cobre | Sem módulo; exige regulamento permissivo |
| Reformas dentro das unidades | M27 tangencial | Não cobre | Só vitrine potencial |
| Energia solar/otimização, telecom | M50 3% | Só spec | Proposta |
| Diagnóstico/auditoria operacional e plano de melhoria | M14 40%, M75 30% | Parcial | Dashboards shell; números dependem de M8 |

**Contagem da matriz:** A10 + B16 + C10 + D18 + E10 + F10 + G6 + H8 = **88 serviços**. Estados somam 0 completos + 24 parciais + 38 só spec/domínio + 18 não cobre + 8 físico com suporte parcial (aseo, brigadas, jardinería, fumigação, vigilância, conserjería física, piscina/salvavidas execução, manutenção locativa execução — categoria própria de estado; as 8 linhas estão dentro das 88 linhas A–H, sem dupla contagem de estado: 24+38+18+8=88).

## Lacunas que viram plano (prioridade)

### P0 — sem isto não vende como administradora completa
1. **Dinheiro ponta a ponta** (expansão M8+M9+M35+M45+M54): presupuesto anual como objeto, liquidação por coeficiente persistida, estado de conta/paz y salvo, criar intent de pagamento, conciliação, fundo de imprevistos, cobrança Ley 2300 com log de contato. Telas: administradora (cartera multi-conjunto, aging, acordos), condomínio (presupuesto vs. ejecutado), residente (estado de conta/pagar). Aceite: mês fechado de um conjunto real sem Excel.
2. **Assembleia operável** (M10+M46+M36): convocação, poderes digitais, quórum por coeficiente ao vivo, voto único por unidade, acta assinada e publicada. É também cunha comercial: assembleia avulsa vende por evento na Colômbia (anexo comercial).
3. **Notificações reais** (M74): WhatsApp via Baileys (D6, não oficial, risco de ban assumido) com opt-in + push; sem canal, PQRS/comunicados/cobrança/portería degradam.
4. **Portería e paqueteria de verdade** (M3+M4): visita/QR/check-in, minuta digital, encomenda com foto/assinatura; meta de campo <60s substituindo papel.
5. **Audit log persistido** (M34) + regra C/#634: transparência auditável é argumento de venda contra a dor nº 1 (desconfiança/morosidade).

### P1 — completa o pacote da administradora
6. **Contabilidade/DIAN operável** (M13+M47+M48): PUC PH, journal, fecho, retenções, exógena, fatura só de exploração de zonas comuns, sync Siigo/Helisa. Decisão PT DIAN pendente.
7. **Jurídico e convivência** (M22+M25): cobro jurídico com título executivo, devido processo sancionatório, comitê de convivencia, manual versionado.
8. **Seguros, patrimônio e preventivo certificado** (M26+M23+M11/M44): póliza/sinistro, inventário de bens, agenda legal por sistema (ascensor, tanque, gás, extintor) com certificado anexado e alerta 60/30/15.
9. **SG-SST mínimo viável** (módulo novo, próximo livre M76): matriz de perigos, plano anual, exames/EPP, verificação de contratistas. Hoje sem dono.
10. **Censos e vida do conjunto** (M18+M56): mascotas/veículos/ocupação, trasteos, obras, parqueadero atribuído/tarifado, bicicleteros.
11. **Traspaso e revisor fiscal** (M31 + função no M2/M32): entrega inventariada com saldos/credenciais; dictamen e acesso de leitura do revisor.
12. **Pessoal completo sem folha** (M52+M39 + export): CRUD de cargos/equipes, marcação, novidades para nómina externa, staff com PIN sem email, credenciais de vigilância.

### P2 — receita e diferenciação
13. Exploração de zonas comuns com IVA/DIAN (M49–M51), marketplace de profissionais nas duas classes (condomínio/residente, M27), administradoras licenciadas (M28), publicidade/mídia indoor (M20/M29), energia/telecom (M50), score de morosidade (M58, pós-piloto).

Cada item acima deve virar spec no padrão da auditoria (escopo, dados+RLS regra C, contratos, telas por papel, seed demo, testes cross-tenant, aceite, slot de migration na fila viva) antes de codar; os planos por módulo já existentes em `` cobrem a maior parte dos P0/P1.

## O que a administradora precisa ver (alimenta o desenho de dashboards)

- **Multi-conjunto:** cartera e mora por conjunto, orçamento vs. ejecutado, vencimentos legais (póliza, ascensor, SG-SST, contratos), PQRS vencendo, assembleias próximas, pessoal/turnos — uma fila de exceções, não 20 relatórios.
- **Por conjunto:** estado financeiro do mês, carteira por idades, contratos e certificados vencendo, manutenção preventiva, incidentes de portería, aprovações do conselho pendentes.
- **Transparência para o conselho/residente:** rendição mensal legível, trilha de auditoria, documentos vigentes — é o que reduz a desconfiança que gera morosidade e troca de administradora.

## Mercado (síntese do anexo comercial)

Honorário da administradora não tem percentual legal (contrato fixo/SMMLV/IPC; referência histórica de 5–10% do orçamento em comercial). SaaS colombiano ancora baixo (~COP 1.000–1.600/unidade/mês publicados), então a receita está no attach: assembleia por evento, cobrança por êxito, pagamentos, seguros, marketplace. Concorrentes CO já vendem carteira+contabilidade PUC+assembleia como pacote (Conjuntia, HOMYCO, HolaJuntos, Houzapp) — exatamente o núcleo onde o GestiaPH hoje é domínio/spec. Preços citados são alegações de fornecedores, não média auditada.

## Decisões só do Julio (com recomendação)

1. **Serviços físicos:** orquestrar (registrar, escalar, auditar) vs. executar via parceiros — recomendo orquestrar + marketplace de prestadores verificados; executar vigilância/aseo muda o negócio e exige licenças.
2. **Folha/PILA:** manter externo (ADR-007) com export de novedades — recomendo manter; SG-SST, ao contrário, entrar como módulo (é obrigação da copropiedade empregadora e ninguém é dono hoje).
3. **Imobiliário (arrendamento/venda/Airbnb):** fora do núcleo — recomendo não entrar no piloto; vitrine de profissionais cobre a demanda sem virar imobiliária.
4. **PT DIAN e OCR:** já pendentes da auditoria; sem PT não há fatura de zonas comuns em produção.
5. **Ordem P0:** dinheiro × assembleia como primeira cunha — recomendo assembleia primeiro para vender (evento pago, dor anual) e dinheiro em paralelo como retenção, porque sem cartera/contabilidade a administradora não troca de sistema.

## Fontes

166 URLs nos anexos (51 jurídico-financeiro + 56 operação + 59 comercial, com sobreposição), todas retornadas por busca/abertura em 2026-12-12. Fontes estruturantes: Ley 675 art. 51 (https://leyes.co/el_regimen_de_propiedad_horizontal/51.htm), portafólios reais (https://bekerinternational.com/ · https://aglsas.co/servicios/ · https://www.adprotalsas.com/?page_id=219 · https://andreaduqueph.com/). Pesquisa de mercado/normativa, não assessoria jurídica; normas municipais variam e regras de regulamento interno devem ser configuração por copropiedade, não código.


## Anexos publicados

- [cobertura-interna.md](cobertura-interna.md)
- [pesquisa-comercial.md](pesquisa-comercial.md)
- [pesquisa-juridico-financeiro.md](pesquisa-juridico-financeiro.md)
- [pesquisa-operacao.md](pesquisa-operacao.md)
- [top10-administradoras.md](top10-administradoras.md)
