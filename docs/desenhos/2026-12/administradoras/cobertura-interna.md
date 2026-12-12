# GestiaPH — Cobertura interna da plataforma para serviços de administradoras

**Papel:** System Designer nível A · **Data:** 2026-12-12 · **Tipo:** inventário interno (não é material comercial)
**Fontes:** `gestiaph-modulos-relatorio.md`, `grupo-m01-m14.md`, `grupo-m15-m30.md`, `grupo-m31-m45.md`, `grupo-m46-m58.md`, `grupo-m59-m75-transversal.md`, `gestiaph-arquitetura.md` e clone `GestiaPH` (só leitura, snapshot main até migration 0100 + merges conhecidos até 0105).

## Como ler (honestidade do inventário)

- **74 módulos** (M1–M75, sem M41), **0 completos**, completude média **≈27%** do escopo das specs. Parcial não é completo; "domínio" = lógica pura testada **sem tabela, rota, tela ou seed** — não opera serviço nenhum.
- O % é contra o escopo completo da spec do módulo (dados+RLS, API, telas, seed, testes, integrações), não contra um slice de demo.
- Estado usado aqui: **operável parcial** (há tabela+rota e algum uso real), **domínio/fixture** (código que não sustenta o serviço), **spec** (só documento, 0–8%), **inexistente** (nenhum módulo cobre; verificado por busca no clone).
- M59–M63 (clientes/billing/CRM/onboarding/operações L0) e M60 são da **plataforma GestiaPH**, não serviço da administradora ao condomínio — citados só onde encostam. M27–M30/M49–M51 são marketplace/receita acessória, não obrigação da administradora.
- Gargalo transversal: **M74 notificações 25%** (WhatsApp e FCM/APNs zerados, push solto) e **apps nativas com zero código** — todo serviço que depende de avisar residente/guarda está degradado, mesmo quando o módulo dono parece razoável.

## Resumo por área

| Área | Melhor módulo | Estado honesto da área |
|---|---|---|
| Governança | M16 documentos 75%, M2 roles 75% | Assembleia (o ato central) é domínio 15% sem tabela/rota/tela |
| Financeiro | M9 pagos 40% | Cartera/contabilidade/tesouraria são domínio sem persistência; dinheiro não fecha ponta a ponta |
| Jurídico | — | M22 0%, M25 0%, M54 15% (regra pura); área praticamente vazia |
| Operação | M7 reservas 65%, M11 manutenção 45% | Portería 20% e paquetería 15% só listam; preventivo incompleto |
| Segurança | M65 LiveKit 60%, M70 Wi-Fi 60% | M21 35% sem pânico/rondas; vídeo edge 35% sem UI/clipes |
| Comunicação | M17 encuestas 55% (backend), M69 intranet 40% | Sem WhatsApp; M6 35% sem entrega por canal nem recibo |
| Residentes | M1 directorio 70%, M7 65% | PQRS 45% sem SLA/resposta; censos/mudanzas 0% |
| Pessoal | M52 equipo 30% | Sem folha/PILA (decisão), sem SG-SST, marcação 12% fora da main |
| Prestadores | M43 portal proveedor 70%, M16 contratos 75% | M24 proveedores 20% domínio; seguros M26 0% |
| Compliance | M53 anti-fraude 40% (sem tela) | M34 sem `audit_log` persistido; revisor fiscal é só papel/role |

---

## 1. Governança (asamblea, consejo, actas, rendición, traspaso)

| Serviço da administradora | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Directorio de unidades/propietarios/coeficientes, onboarding do conjunto | M1 70%, M67 tipologías 35% | Operável parcial | grupo-m01-m14 §M1: unidades/personas/coeficientes/import reais | Vínculo persona-unidad por API, export, leitura do próprio copropietario, regra de soma de coeficientes por jurisdição |
| Roles e acesso (administrador, consejo, revisor, residente, guarda) | M2 75% | Operável parcial (o mais forte da área) | grupo-m01-m14 §M2: auth+RBAC+RLS+convites+MFA | Remover/suspender membership (ex-funcionário não perde acesso), grant L0 por endpoint, flags por plano/tenant |
| Convocatoria, quórum por coeficientes, poderes, votação em asamblea | M10 15% domínio, M65 LiveKit 60% | **Não operável** | grupo-m01-m14 §M10: domínio quórum/voto + LiveKit acesso/gravação; sem tabela/rota/tela de assembleia | Tudo: `assembly*`, presença, poder digital, voto único por unidad, acta do dia |
| Secretaría: acta, registro, arquivo, firma | M46 15%, M57 actas IA 8%, M16 75%, M36 45% | Spec + peças adjacentes | grupo-m46-m58 §M46: shell M10+M16+M38+M36, sem tabela própria nem `/v1/secretaria/*`; M57 proposta, IA não ligada | Fluxo de acta ponta a ponta; M36 não tem rota de **criar** aprovação (#536) e firma eletrônica é spec |
| Aprobaciones del consejo (gastos, contratos) | M36 45% | Parcial quebrado na entrada | grupo-m31-m45 §M36: voto real, tabelas `approval(_vote/_consumption)` RLS, `/consejo/aprobaciones`; sem criar aprovação | Criação, envelope/OTP de firma |
| Rendición de cuentas ao consejo/asamblea | M32 15% | Fixture | grupo-m31-m45 §M32: `GET rendicion-status` → 501, página `/consejo/rendicion`, nenhuma tabela | Depende de M8/M13/M35, que não persistem |
| Licitaciones (vigilancia, aseo, seguros, obras) | M43 70% (portal), M32 15% | Parcial via portal de proveedor | grupo-m31-m45 §M32/M43: licitação vive no M43; 8 tabelas 0092, 6 rotas, selo | Processo licitatório formal da administradora (pliegos, acta de adjudicação) não é o portal |
| Cambio de administradora (traspaso, entrega de documentos/saldos) | M31 8% | Spec | grupo-m31-m45 §M31: só status `TRANSFERRING` no vínculo `coproperty_management` (M1); bloqueado D-1…D-15 | Inventário de entrega, saldos, credenciais Wompi/DIAN, prazos |
| Dashboards consejo/director multi-conjunto | M14 40%, M75 analytics 30% | Shell parcial | grupo-m01-m14 §M14: shells agregando APIs, widget real + 3 `null`; grupo-m59-m75 §M75: core 0103 sem projetores/telas | Registro de widgets/grants/layout; números de recaudo/mora dependem de M8 |
| Calendario de obligaciones (vencimentos legais/contratuais) | M44 40% | Operável parcial | grupo-m31-m45 §M44: tabela `obligation` RLS, `GET ?from&to`, `/consejo/calendario` | CRUD completo, lembretes (M6/M38 não ligados) |
| Encuestas/consultas a residentes | M17 55% | Backend parcial | grupo-m15-m30 §M17: 4 tabelas 0053, 8 rotas, eventos | Tela (desbloqueio mais barato da auditoria) |

**Não existe nesta área:** presupuesto anual aprovado em asamblea como objeto do sistema (busca `presupuesto` em `apps/`+`packages/`: **0 arquivos**), cuota extraordinaria (0 ocorrências no repo), fondo de imprevistos como conta/fluxo (só menções em spec/domínio M45), registro de reglamento de propiedad horizontal versionado com coeficientes oficiais (M25 prevê manual de convivencia versionado, 0% na main), impugnação de acta/asamblea (0 ocorrências), livro de actas com valor probatório.

## 2. Financeiro (cartera, pagos, contabilidade, tesouraria, cobrança)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Facturación de cuotas por coeficiente, estados de cuenta, aging, mora, acuerdos de pago | M8 18% domínio | **Não operável** | grupo-m01-m14 §M8: domínio puro testado (aging/alocação/mora/dunning); zero tabela/rota/tela/seed | Persistência inteira; pronto pago configurável; paz y salvo |
| Pagos en línea (PSE/Nequi/Wompi) | M9 40%, M55 Bre-B 10% | Parcial sem entrada | grupo-m01-m14 §M9: merchant/checkout/webhook + `payment_intents`; sem criar intent por API, settlement, credencial por copropiedad, UI. grupo-m46-m58 §M55: Bre-B zero | Criar intent, conciliar, credencial por NIT da copropiedad |
| Contabilidad NIIF/PUC, libros, comprobantes | M13 25% domínio | **Não operável** | grupo-m01-m14 §M13: domínio contábil + providers DIAN manual/fila; sem tabela/rota/tela `/contador` | PUC, journal, período fechado, lançamento vindo de M8/M9 |
| Facturación electrónica DIAN | M13 25%, M47 ERP 5%, M48 OCR 5% | Spec/stub | grupo-m46-m58 §M47/§M48: sem amostra oficial Siigo/Helisa, provedor OCR não escolhido; relatório-mestre: INT-DIAN stub manual | Provedor tecnológico (PT) assinado, CUFE em produção, sync com contador externo |
| Conciliación bancaria y cierre de mes | M35 22% | Motor puro + 501 | grupo-m31-m45 §M35: `GET month-close` → 501, `/consejo/finanzas`, nenhuma tabela | Extrato bancário, matching, fechamento |
| Tesorería, fondos, caja menor, pagos a proveedores | M45 18% domínio | **Não operável** | grupo-m31-m45 §M45: domínio rico (101 testes), nenhuma tabela, sem rota | Ligação M35/M36/M10; dupla assinatura real |
| Cobranza prejurídica conforme Ley 2300 | M54 15%, M58 score 3% | Regra pura | grupo-m46-m58 §M54: `contact-window` sem rota/log/plantillas, canais não ligados; M58 proposta pós-piloto | Log de contato, plantillas, canal (WhatsApp zerado) |
| Gastos/facturas de proveedores (recepción, causación) | M43 70%, M48 5%, M24 20% | Portal parcial | grupo-m31-m45 §M43; M48 OCR spec | Causación contábil (M13), retenções |
| Billing do SaaS à administradora | M60 55% | Parcial L0 | grupo-m59-m75 §M60: invoice/line/credit_note 0039, preços placeholder, sem tela nem cobrança/DIAN | Não confundir com financeiro do condomínio |

**Não existe nesta área:** paz y salvo emitido pelo sistema (só menções em domínio/teste, sem rota), información exógena, retenções na fonte/ICA/reteICA calculadas, imposto predial/valorización (0 ocorrências), nómina electrónica DIAN (fora do v1 por decisão — `docs/engineering/integracion-dian-mapa-completo.md` OUT-5), open banking/extrato automático, presupuesto vs. ejecutado.

## 3. Jurídico

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Gestión jurídica (procesos, tutelas, demandas, conceptos) | M22 0% | **Spec only** | grupo-m15-m30 §M22: 310 linhas de spec, nenhum código | Tudo |
| Cobro jurídico / proceso ejecutivo de cuotas | M22 0%, M8 18%, M54 15% | Inexistente | Busca no clone: `cobro jurídico` 0, `proceso ejecutivo` 0, `tutela` 0 arquivos | Título executivo, honorários, estado procesal |
| Convivencia: manual, debido proceso, sanciones/multas | M25 0% main | Spec (draft #232) | grupo-m15-m30 §M25: só roteamento PQRS-DEN→M25 na main | Manual versionado, descargos, sanción, recurso |
| Contratos (elaboración, firma, vigencia) | M16 75%, M36 45% | Parcial forte em documentos | grupo-m15-m30 §M16: 8 tabelas 0098, 14 rotas, web admin+residente, S3 | Firma eletrônica (M36 spec), minutas jurídicas |
| PQRS com valor legal (radicado, prazos, resposta a autoridade) | M5 45% | Parcial sem prazo | grupo-m01-m14 §M5: radicar/listar/detalhe/status; sem solicitante, SLA, histórico, resposta ao residente | Vencimento visível, export p/ alcaldía/Inspección |
| Habeas data / proteção de dados (Ley 1581) | M34 25%, M2 75% | Parcial documental | `docs/legal/politica-tratamiento-datos-personales.md` marcada revisão jurídica pendente, sem asesor | Registro de bases, direitos do titular operáveis, retenção executada |

**Não existe nesta área:** qualquer fluxo jurídico operável. É a área mais vazia da plataforma: os três módulos donos (M22, M25) estão em 0% na main e o de cobrança (M54) é regra de horário de contato sem log nem canal.

## 4. Operação (portería, paquetería, mantenimiento, zonas comunes)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Portería: visitas, domiciliarios, check-in/out, minuta | M3 20% | Só lista | grupo-m01-m14 §M3: lista `visitor_log` (nome+hora); sem criar visita, QR, check-in/out, lista negra, aviso | O fluxo inteiro; minuta digital com valor probatório |
| Paquetería/correspondencia | M4 15% | Só lista | grupo-m01-m14 §M4: lista `parcel` pendente; sem registrar/notificar/entregar/devolver | Registro, aviso (M74), entrega com código/firma |
| Mantenimiento correctivo (órdenes de trabajo) | M11 45% | Operável parcial | grupo-m01-m14 §M11: tarefas list/patch/atribuir; 0105 (#218) work-order/PQRS→task | Evidência com foto, SLA, fechamento em campo |
| Mantenimiento preventivo legal (ascensor, planta, piscina, extintores) | M11 45%, M44 40% | Incompleto | grupo-m01-m14 §M11: sem preventivos completos; M44 é calendário genérico de obrigações | Planos preventivos por ativo, datas legais, certificados |
| Reservas de zonas comunes | M7 65% | O mais operável da operação | grupo-m01-m14 §M7: ciclo completo com EXCLUDE e eventos | CRUD de áreas, blackouts, cobro/depósito, check-in/no-show |
| Patrimonio/activos e inventário de bens comuns | M23 0% main | Spec (draft #466) | grupo-m15-m30 §M23: nenhum código; só `document_asset` do M16 | Inventário, estado, baixa, entrega no traspaso |
| Mudanzas (trasteos), censos | M18 0% main | Spec (draft #243) | grupo-m15-m30 §M18: nenhum código na main | Autorização de trasteo, censo de ocupação/veículos/mascotas |
| Parqueadero (asignación, visitantes, tarifado) | M56 5%, M1/M67 parcial | Spec | grupo-m46-m58 §M56: só `unit_type=parqueadero`; busca `asignación de parqueadero` 0, `bicicletero` 0 | Atribuição/sorteo, tarifa, acesso ligado ao M3 |
| IoT/acceso (puertas, torniquetes, hardware existente) | M12 35% | Parcial sem comando | grupo-m01-m14 §M12: broker TLS+ACL, unlock enfileirado como evento; sem publicar MQTT nem adaptadores OEM | Comando confirmado no edge, heartbeat→M21 |
| Energía/telecom/concesiones/locación de espaços | M49 3%, M50 3%, M51 8% | Provisórias | grupo-m46-m58 §M49–M51: decisão CEO pendente, sem código | Tudo; são receita acessória, não obrigação |
| Leitura de medidores (água/energia por unidad), llaves, correspondência física | — | Inexistente como módulo | Busca: `medidor` 9 arquivos (menções), sem módulo dono; nenhum módulo do catálogo cobre | Sem dono no catálogo M1–M75 |

## 5. Segurança (vigilancia, CCTV, citofonía, emergências)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Incidentes, alertas, regras CCTV | M21 35% | Parcial | grupo-m15-m30 §M21: incidentes 0013, alertas 0042, regras CCTV | Botão de pânico, rondas com checkpoint, escalonamento |
| Vídeo edge (Frigate/MediaMTX), câmeras | M71 35% | Borda parcial | grupo-m59-m75 §M71: camera/edge_device/edge_event 0051, pairing/ingest; sem clipes/LPR/UI; Frigate só compose local | UI, retenção/clipes, LPR de placas |
| Citofonía/VoIP residente↔portería | M15 45%, M65 60% | Parcial forte na base | grupo-m15-m30 §M15: token LiveKit/walkie/gravação/webhook + página intercom; grupo-m59-m75 §M65: 30 arquivos, walkie 0038/0099 | App nativo (zero código) p/ residente atender; hardware de citófono |
| Wi-Fi áreas comuns/visitantes | M70 60% | Parcial forte | grupo-m59-m75 §M70: credential 0047, NAS 0052, RADIUS authorize, portal banner | Admin Wi-Fi; MikroTik/UniFi reais não evidenciados |
| Sensores (celular/fixos: fumaça, água, ruído) | M66 5%, M68 5% | Spec | grupo-m59-m75 §M66/§M68: zero código | Tudo |
| Trabalhadores por unidad (empleadas, niñeras, pase) | M72 5% | Proposta sem spec | grupo-m59-m75 §M72: zero no snapshot, só env `WORKER_DOC_MASTER_KEY`; draft #247 | Cadastro, pase, vigência de documentos |
| Empresa de vigilancia: credenciais, supervigilancia, turnos do guarda | M52 30%, M39 12% | Fragmento | Busca `supervigilancia` 3 arquivos (menções); M39 fora da main | Licença da empresa, credencial do guarda, curso 50h — sem módulo dono |

## 6. Comunicação (avisos, canales, SAC, intranet)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Avisos/circulares a residentes | M6 35%, M74 25% | Persistido sem entrega | grupo-m01-m14 §M6: avisos + evento + push desconectados; sem entrega por canal, recibo, UI. grupo-m59-m75 §M74: WhatsApp ✖, FCM/APNs ✖, email só auth | Canal real (WhatsApp oficial com opt-in), preferências, recibo de leitura |
| Intranet residente (novedades, agenda/RSVP) | M69 40% | Operável parcial | grupo-m59-m75 §M69: `intranet_post` 0083, 4 páginas, agenda/RSVP/ICS 0102 | Seed, ligação com M27 |
| SAC multinivel da administradora | M33 20% | Lista L2 | grupo-m31-m45 §M33: `sac_ticket` RLS tier só L2, `GET /v1/sac/tickets`, card em `/admin` | Níveis, canais WA/email/chat, SLA |
| IA e canais (atendimento automático) | M19 5%, M42 28%, M64 15% | Stub/mock | grupo-m15-m30 §M19: OpenBot MCP stub; grupo-m31-m45 §M42: UI `/agentes` mock, 3/5 tools 501; grupo-m59-m75 §M64: sem identidade de agente | LLM ligado, identidade, fila |
| Medios indoor (pantallas ascensor/lobby), publicidad | M20 0%, M29 0% | Spec | grupo-m15-m30 §M20/§M29: nenhum código | Tudo |
| Google Workspace (Drive/Calendar da administradora) | M38 5% | Stub de erro | grupo-m31-m45 §M38: `drive-links` → erro "não conectado", Google zero | Integração inteira |
| Desktop/portaria offline | M40 3% | Spec | grupo-m31-m45 §M40: sem Tauri/Electron | Cliente de portaria resiliente |

## 7. Residentes (directorio, PQRS, reservas, censos, vitrine)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Cadastro propietario/arrendatario/residente | M1 70% | Operável parcial | grupo-m01-m14 §M1 | Distinção completa no vínculo, leitura própria |
| PQRS | M5 45% | Parcial | grupo-m01-m14 §M5 (acima) | Solicitante, prazo/SLA, resposta, histórico |
| Reservas, encuestas, intranet | M7 65%, M17 55%, M69 40% | Parciais | §§ acima | Cobro de reserva, tela de encuestas |
| Censo de mascotas/vehículos/ocupación | M18 0% main | **Spec only** | `docs/specs/modulos/M18-mudanzas-censos.md`: censo de mascotas/vehículos/ocupación, `pet_max_per_unit`; grupo-m15-m30 §M18: 0% na main. Único resíduo em código: PQRS seed "Mascota suelta…" em `operations/store.ts` | Cadastro, vacina/foto, retenção (G-DPA-BIO aberto) |
| Vitrine de profissionais p/ residentes | M27 25% | Contrato+cliente sem backend | grupo-m15-m30 §M27: contratos Zod + cliente web; rotas "F5" inexistentes | Backend inteiro |
| Parceiros/benefícios, administradoras licenciadas (marketplace) | M28 0%, M30 0% | Spec | grupo-m15-m30 §M28/§M30 | Tudo; não é serviço obrigatório da administradora |
| Pagamento e estado de cuenta do residente | M9 40%, M8 18% | Quebrado na entrada/saída | §§ financeiro | Criar intent, estado de cuenta legível, paz y salvo |

## 8. Pessoal (equipo operativo, asistencia, folha, SG-SST)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Equipo operativo/administrativo (cargos, equipes, oncall) | M52 30% | Parcial | grupo-m46-m58 §M52: `work_task`+`oncall_contact`, staff core 0101, seed demo do catálogo; tenant real nasce vazio (#686); sem criar equipes/cargos por rota | Provisionamento em tenant real, CRUD de cargos/equipes |
| Control de asistencia/marcación, turnos | M39 12% | Fora da main | grupo-m31-m45 §M39: contrato+regras na main, nenhuma tabela; #514 no slot 0106 | Marcação, relógio, horas extras/recargos |
| **Folha de pagamento / PILA / seguridad social** | — | **Inexistente por decisão** | `docs/architecture/adr/ADR-007-colombian-labor-time-engine.md`: "Payroll liquidation (IBC, PILA) stays external"; `vistas-solucao-l0-l3.md`: "Não bloco v1: nómina/PILA substitute"; nómina electrónica DIAN out v1. Busca `cesantía` 0, `liquidación laboral` 0, `hoja de vida` 0 | Não é lacuna acidental: é escopo externo. No máximo export de novedades (doc GAP-10), sem código |
| **SG-SST** (Res. 0312/2019) | — | **Inexistente (lacuna reconhecida)** | `docs/programa/backlog-revisoes-2026-12-10.md` RF-150: "Sem requisitos SG-SST nem checklist de ingresso e retiro" (#422); M44 spec: calendário "não substitui inspeção SST". Busca `examen médico` 0 | Matriz de riscos, capacitações, EPP/dotação, exames, comitê — nenhum módulo dono |
| Contratação, seleção, avaliação, capacitação, vacaciones/licencias | M52 30% tangencial | Inexistente como fluxo | Busca: `contrato laboral` 1 arquivo, `vacaciones` 3, `incapacidad` 5 — menções, sem módulo | Ciclo de vida do funcionário inteiro |
| Staff sem email (guarda/todero com PIN) | M2 75% | Lacuna de campo | grupo-m01-m14 §5 M2: alta sem email e baixa imediata não existem | Usuário+PIN, revogação no ato |

## 9. Prestadores (proveedores, contratos, seguros)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Portal proveedor (invitación, documentos, selo, licitações) | M43 70% | O mais maduro do grupo M31–M45 | grupo-m31-m45 §M43: 8 tabelas 0092, 6 rotas, RLS restritiva, 233 casos de teste | Fechamento P1, email de convite |
| Cadastro/gestão de proveedores | M24 20% | Domínio puro | grupo-m15-m30 §M24: domínio + portal adjacente; draft #583 | Persistência, avaliação, documentos vencendo |
| Contratos e documentos de prestadores | M16 75% | Parcial forte | grupo-m15-m30 §M16 (acima) | Alertas de vencimento ligados a M44/M74 |
| Seguros y riesgos (póliza áreas comunes, siniestros) | M26 0% main | **Spec (draft #467)** | grupo-m15-m30 §M26: nenhum código na main; `póliza`/`siniestro` só em specs | Póliza, cobertura, sinistro, renovação |
| ERP do contador/prestador (Siigo/Helisa), OCR de facturas | M47 5%, M48 5% | Spec | grupo-m46-m58 §M47/§M48 | Amostra oficial, provedor OCR |

## 10. Compliance (auditoría, anti-fraude, observabilidade, dados)

| Serviço | Módulos | Estado | Evidência | O que falta |
|---|---|---|---|---|
| Auditoría/compliance (trilha de quem fez o quê) | M34 25% | Domínio sem persistência | grupo-m31-m45 §M34: hash-chain domínio + `access_audit_log`; **sem `audit_log`** | Persistir trilha; P0 transversal |
| Anti-fraude (recaudo, proveedores, aprovações) | M53 40% | Núcleo real sem tela | grupo-m46-m58 §M53: 4 tabelas `fraud_*` FORCE RLS, 5 rotas, ~120 testes; sem tela/seed; policy `TO public` | Tela, enforcement, regra C (#634) |
| Revisor fiscal | M2 role, M44/M45 spec | **Só papel, sem função** | `revisor fiscal` existe em `apps/api/src/auth/roles.ts` e locales; specs M13 Q-6 ("obrigatório por tenant" em aberto), M44 D-2 (calendário não substitui parecer), M45 US-3 (conciliar fundo — domínio sem tabela) | Dictamen, assinatura, plano de auditoria, acesso de leitura financeira real (depende M9/M32) |
| Observabilidade da plataforma | M37 30%, M63 60% L0 | Parcial técnico | grupo-m31-m45 §M37: RED/health/redação, `/health`, `/metrics` com token; sem `dashboard_event` | Uso por tenant, OTel (ADR pendente) |
| Eventos de domínio/outbox | M73 55% | Forte sem spec | grupo-m59-m75 §M73: event_store 0004, relay 0091, pii-guard; DLQ não evidenciada | Consumidor M74; ADR-034 citado não existe |
| RLS/isolamento multi-tenant | Transversal | Forte com dívida conhecida | Relatório-mestre: ~160 policies, ~156 `TO public` → varredura #634; helper ainda gera `TO public` | Regra C em módulo novo |
| SARLAFT/LAFT, habeas data operável | — | Inexistente | Busca `SARLAFT` 0 arquivos; `LAFT` 1 menção | Sem módulo dono |

---

## O que claramente NÃO existe em nenhum módulo (verificado)

1. **Folha de pagamento/PILA/seguridad social** — externo por decisão (ADR-007), não por esquecimento. Idem nómina electrónica DIAN (out v1).
2. **SG-SST** — lacuna reconhecida no backlog (RF-150/#422), sem módulo dono; M44 explicitamente não substitui.
3. **Revisor fiscal como função** — existe o role; não existe dictamen, assinatura nem trilha de revisão.
4. **Censo de mascotas/vehículos/ocupación** — spec M18, 0% na main.
5. **Jurídico operável** — M22/M25 em 0%; cobro jurídico, proceso ejecutivo, tutela, impugnação: 0 ocorrências.
6. **Seguros/sinistros** (M26 0%), **patrimônio/inventário** (M23 0%), **mudanzas** (M18 0%), **convivência/sanções** (M25 0%).
7. **Presupuesto anual, cuota extraordinaria, fondo de imprevistos como fluxo** — sem objeto no código.
8. **Paz y salvo, exógena, retenções/ICA, predial** — sem emissão/cálculo.
9. **WhatsApp e push mobile (FCM/APNs)** — zerados; apps nativas com zero código. Todo aviso ao residente/guarda hoje é, no máximo, push web solto ou email de autenticação.
10. **Ciclo de vida do funcionário** (seleção, contrato laboral, capacitação, dotação/EPP, exames, vacaciones, liquidação) e **credenciais de vigilancia/Supervigilancia**.
11. **Leitura de medidores, atribuição/sorteo de parqueadero, bicicleteros, gestão de llaves** — sem módulo dono no catálogo.
12. **SARLAFT** e registro operável de bases de dados pessoais (Ley 1581).

## Leitura final (System Designer A)

A plataforma cobre bem a **casca** da administradora — directorio/roles (M1/M2), documentos/contratos (M16), portal de proveedor (M43), reservas (M7) e base de tempo real/Wi-Fi (M65/M70) — e cobre mal ou não cobre o **núcleo fiduciário e legal** do serviço: cartera/contabilidade/tesouraria/rendición são domínio ou fixture sem persistência (M8/M13/M35/M45/M32), asamblea é domínio sem operação (M10/M46), jurídico/convivência/seguros/patrimônio estão em 0% (M22/M25/M26/M23) e pessoal para em equipo/marcação parcial, com folha e SG-SST fora. Somado ao gargalo M74 (sem WhatsApp/push) e à ausência de app nativo, hoje o GestiaPH **não substitui** a operação de uma administradora em nenhum dos dez eixos por completo; ele é vendável como parcial forte em documentos/proveedores/reservas/directorio e como promessa fundamentada (specs + domínio testado) no restante. A ordem de destrave já registrada no relatório-mestre (higiene → fila de migrations → núcleo M74 → portería/paquetería → dinheiro M8/M9 → audit_log M34) é coerente com este inventário.
