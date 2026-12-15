---
title: Guia de módulos por público
status: draft
locale: pt-BR
last_updated: 2026-12-14
owner: CEO
---

# Guia de módulos por público

Este guia explica o núcleo M1–M53 (sem M41) para cada público. O catálogo vigente vai até M79 (78 módulos, sem M41) e o estado atual vem do [índice único de módulos](../modulos/README.md); os contadores da §1 são o snapshot de 2026-12-09 de `docs/specs/README.md`. O escopo, as regras e os bloqueios vêm da spec de cada módulo em `docs/specs/modulos/`; os nomes vêm do índice único (o catálogo antigo é o snapshot arquivado em `docs/archive/2026-12/programa/catalogo-modulos.md`).

## 1. Como ler este guia

Regra principal: só um módulo com status `real`, ou `parcial` com persistência, pode ser apresentado como disponível. Um módulo `fixture` usa dados em memória, que se perdem a cada reinício. Um módulo `spec-only` é só planejado.

| Status | Significado (fonte: `docs/specs/README.md`) |
| --- | --- |
| `real` | Implementado com persistência e testes. Hoje há 0 módulos `real`. |
| `parcial` | Parte implementada; o resto está só na spec. Hoje há 11. |
| `fixture` | Rotas existem, mas os dados ficam em memória e não há tabela no banco. Hoje há 4. Não está disponível. |
| `spec-only` | Não há código. Hoje há 37. Não está disponível. |

Cuidados:

- "Disponível" quer dizer que existe código com dados persistidos em ambiente de desenvolvimento. Os 52 módulos estão com preparo `bloqueado` (`docs/specs/README.md`, linha de estado). Nenhum módulo está liberado para produção com dados reais (GA).
- Um módulo `parcial` faz só uma parte do escopo. Em cada módulo abaixo, "Ainda não faz" lista o que falta.
- Siglas de público na tabela da seção 4: **ADM** administradoras; **CON/RES** consejo de administración e residentes; **CONT** contadores; **ABO** abogados e asesores jurídicos; **PORT** porteros e portería; **PROV** proveedores; **PLAT** plataforma e operadores internos.

## 2. Módulos disponíveis hoje (status `parcial`)

Nenhum módulo está `real`. Os 11 módulos abaixo estão `parcial`. Um módulo pode servir a mais de um público; ele aparece completo no público principal e citado nos outros.

### 2.1 Administradoras de propiedad horizontal

**M2 Acceso y roles** (`docs/specs/modulos/M2-acceso-roles.md`)
- O que faz: login com e-mail e senha (mínimo de 12 caracteres); sessão de 24 horas renovada com o uso (RF-172, #444); catálogo de papéis por copropiedad; troca da copropiedad ativa; isolamento de dados por copropiedad (RLS) nas tabelas de administradora, copropiedad e membresia; convites por e-mail, verificação de e-mail e MFA conforme a spec auditada.
- Ainda não faz: remover membership; grant L0 por endpoint; flags por plano/tenant. Papéis de plataforma (L0) dependem de G-PLATFORM-ADMIN.
- Bloqueio: G-TENANT e G-STAGING (sem dados reais em E0); G-PLATFORM-ADMIN para papéis L0. O teste de RLS só roda com `TEST_DATABASE_URL`.

**M5 PQRS** (`docs/specs/modulos/M5-pqrs.md`)
- O que faz: radicar e listar PQRS da copropiedad; encaminhar o caso por tipo e assunto (por exemplo, assunto de manutenção vai para M11). A tela de administração lista e cria PQRS.
- Ainda não faz: calcular vencimento ou plazo; histórico de mudanças; estados com permissão por papel; anexos; exportação; aviso ao consejo; eventos.
- Bloqueio: G-LEGAL-PQRS (matriz de tipos e plazos sem dictamen do asesor); G-TENANT; G-IA (resposta assistida exige aprovação humana).

**M7 Reservas de zonas comunes** (`docs/specs/modulos/M7-reservas.md`)
- O que faz: listar zonas comuns e reservas; criar reserva com checagem de aforo e de sobreposição de horário. Há tela em `/admin/reservas`.
- Ainda não faz: estados (pendente, confirmada, rejeitada, cancelada); aprovação manual; cancelamento; avisos; regras de antecedência e duração; cobro. A spec registra lacunas: a unidade não é vinculada a quem reserva, e as datas não são validadas.
- Bloqueio: G-TENANT, G-OPS; cobro depende de D-1, G-PAY e G-FISC.

**M9 Pagos en línea** (`docs/specs/modulos/M9-pagos-en-linea.md`)
- O que faz: rotas de configuração do comercio Wompi, firma de checkout e verificação do checksum do webhook.
- Ainda não faz: criar intenção de pagamento; liquidar transação; aplicar pagamento à cartera; emitir comprovante. As rotas não têm controle por papel. Persistência: a spec se contradiz (o cabeçalho diz que o webhook não persiste; a seção 9 cita gravação em `wompi_webhook_events`). Não há tabela de pagamentos.
- Bloqueio: G-PAY (contrato e KYC piloto Wompi, titular NIT); G-TENANT (cobro real NO-GO); G-FISC (comprovante não é factura electrónica).

**M11 Mantenimiento** (`docs/specs/modulos/M11-mantenimiento.md`)
- O que faz: listar tarefas de manutenção e mudar o estado de uma tarefa, com dados persistidos. A tela de administração lista tarefas, mas não muda o estado.
- Ainda não faz: ordens de trabalho; histórico de atividade; tarefa criada a partir de PQRS; preventivos; integração com sensores (MQTT).
- Bloqueio: G-TENANT; G-OPS e G-HW-OEM para MQTT; decisões D-1 a D-12 do CEO.

**M33 SAC multinivel** (`docs/specs/modulos/M33-sac.md`)
- O que faz: listar tickets do nível L2 (conjunto para residente), persistidos. A tela de administração mostra a lista.
- Ainda não faz: criar ticket; escalar; SLA; base de conhecimento; CSAT; filas L0 e L1.
- Bloqueio: G-SAC-TIER, G-TENANT, G-OPS, G-PLATFORM-ADMIN; acta do plantão SAC-L0 sem nomes nem firmas.

**M44 Calendario de obligaciones** (`docs/specs/modulos/M44-calendario-obligaciones.md`)
- O que faz: ler o calendário de obrigações da copropiedad (admin PH, consejo, revisor fiscal e contador).
- Ainda não faz: criar obrigação; anexar evidência; fechar obrigação; lembretes. Fora de escopo: cálculo automático de plazos legais (D-6).
- Bloqueio: G-TENANT, G-LEGAL-COMMS-HORARIO (lembretes), G-OBS-DASHBOARD.

Também servem à administradora: M3, M4 e M21 (ver 2.3) e M36 (ver 2.2).

### 2.2 Consejo de administración e residentes

**M36 Aprobaciones y firma electrónica** (`docs/specs/modulos/M36-firma-aprobaciones.md`)
- O que faz: listar aprovações e votar (papéis do consejo). Aprovações e votos ficam no banco, com um voto por votante.
- Ainda não faz: criar aprovação pela API (só há dados de semente); envelope de firma; OTP; selo e pacote de evidência.
- Bloqueio: G-LEGAL-ESIGN (validade da firma nativa), G-LEGAL-ASM, G-LEGAL-OPS.

Também servem a este público:
- M5 PQRS: a API aceita PQRS criada por residente (teste citado na spec); o consejo lista. Tela própria do residente: não verificado.
- M44: o consejo lê o calendário em `/consejo/calendario`.
- M7: não há tela de reserva para residente (a spec confirma).

### 2.3 Porteros e portería

**M3 Portería y acceso** (`docs/specs/modulos/M3-porteria.md`)
- O que faz: listar visitantes registrados, com dados persistidos, na tela de portería.
- Ainda não faz: autorização de visita pelo residente; registro de visitante na hora; check-in e check-out; revogação; bitácora; QR; abertura remota; leitura de eventos de leitor e fechadura. Biometria fica desligada por padrão.
- Bloqueio: G-TENANT, G-OPS, G-DPA-BIO, G-HW-OEM (laboratório de hardware não montado).

**M4 Paquetería** (`docs/specs/modulos/M4-paqueteria.md`)
- O que faz: listar pacotes pendentes (só leitura) na tela de portería.
- Ainda não faz: registrar entrada de pacote; avisar residente; entregar com OTP ou firma; devolução; estados; foto.
- Bloqueio: decisões pendentes do CEO (D-1, D-2, D-3 e outras); G-DPA-BIO para foto; G-OPS.

**M21 Seguridad del conjunto** (`docs/specs/modulos/M21-seguridad-conjunto.md`)
- O que faz: listar e registrar incidentes de segurança, com dados persistidos; a portería registra pela tela de portería.
- Ainda não faz: botão de pânico; rondas; referência a CCTV; planos de emergência; indicadores. Fora de escopo: despacho automático a autoridades.
- Bloqueio: G-TENANT, G-HW-OEM, G-DPA-BIO, G-OPS, G-LEGAL-MKT (copy de pânico).

### 2.4 Contadores

Nenhum módulo próprio do contador está disponível. O contador usa:
- M2: o papel `accountant` existe no catálogo de papéis.
- M44: leitura do calendário de obrigações.

### 2.5 Abogados e asesores jurídicos

Nenhum módulo disponível. M22 Gestión jurídica e M25 Convivencia y sanciones estão `spec-only` (seção 3).

### 2.6 Proveedores

Nenhum módulo disponível. M43 Portal proveedor está `fixture`; M24 Proveedores está `spec-only` (seção 3).

### 2.7 Plataforma e operadores internos

- M2: base de login, papéis e isolamento por copropiedad. O papel `platform_operator` existe, mas não há rota `/v1/platform/*` nem papéis L0 (G-PLATFORM-ADMIN).
- M33: o nível L0 (GestiaPH para administradora) ainda não existe; só a lista L2.

## 3. Módulos planejados (não disponíveis)

Nenhum módulo desta seção pode ser apresentado como disponível. Tipo de bloqueio: **jurídico** (gates G-LEGAL-*, G-DPA-*, dictamen de asesor), **negócio** (decisão do CEO, contrato ou modelo comercial pendente), **técnico** (infraestrutura, isolamento, hardware). Os gates de cada módulo estão em `docs/specs/README.md`.

### 3.1 `fixture` (dados em memória)

| Módulo | Público | O que seria | Bloqueio | Fonte |
| --- | --- | --- | --- | --- |
| M14 Dashboards ejecutivos | ADM, CON/RES, CONT, PORT, PLAT | Painéis por público; hoje só um resumo do painel do consejo em memória | Técnico: G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-TENANT | `docs/specs/modulos/M14-dashboards.md` |
| M32 Rendición de cuentas y licitaciones | ADM, CONT, CON/RES | Rendição de contas e licitações; hoje rendição e aprovações em memória, licitação sem handler | Jurídico: G-LEGAL-ASM, G-LEGAL-ESIGN; negócio: G-ACCOUNTABILITY, D-1 a D-7 | `docs/specs/modulos/M32-rendicion-licitaciones.md` |
| M35 Finanzas y conciliación | ADM, CONT, PLAT | Conciliação banco, Wompi e contabilidade; hoje um fechamento de mês fixo | Negócio e fiscal: G-FISC, G-PAY; técnico: G-BANK-MCP | `docs/specs/modulos/M35-finanzas-conciliacion.md` |
| M43 Portal proveedor | PROV, ADM, CON/RES | Convocatória por link com token e proposta em envelope fechado; hoje um stub | Jurídico: G-LEGAL-ESIGN; técnico: G-TENANT; defeito G-VENDOR-PII (o stub expõe `coproperty_id`) | `docs/specs/modulos/M43-portal-proveedor.md` |

### 3.2 `spec-only` (sem código)

| Módulo | Público | O que seria | Bloqueio | Fonte |
| --- | --- | --- | --- | --- |
| M1 Directorio y onboarding | ADM, CON/RES | Unidades, copropietarios, residentes, coeficientes, carga inicial | Técnico: G-TENANT, G-STAGING; jurídico: regra de coeficiente sem fonte jurídica. Ver divergência na seção 6 | `docs/specs/modulos/M1-directorio.md` |
| M6 Comunicaciones | ADM, CON/RES | Avisos ao conjunto | Jurídico: G-LEGAL-WHATSAPP, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT; técnico: G-COMMS-PLATFORM | `docs/specs/modulos/M6-comunicaciones.md` |
| M8 Cartera | ADM, CON/RES, CONT | Cuotas e estados de conta | Jurídico: G-LEGAL-COBRANZA; negócio: G-PAY, D-1 (CEO e contador) | `docs/specs/modulos/M8-cartera.md` |
| M10 Asambleas | CON/RES, ADM | Convocatória, quórum, votação, ata | Jurídico: G-LEGAL-ASM sem dictamen, G-LEGAL-ESIGN | `docs/specs/modulos/M10-asambleas.md` |
| M12 IoT / MQTT | PORT, ADM | Portas, sensores, automação | Técnico: G-HW-OEM, G-STAGING, G-OPS-02; jurídico: G-DPA-BIO | `docs/specs/modulos/M12-iot-mqtt.md` |
| M13 Fiscal, contabilidad, DIAN | CONT | Livro contábil, factura electrónica via proveedor tecnológico, exógena | Negócio e fiscal: G-FISC (proveedor tecnológico não contratado) | `docs/specs/modulos/M13-fiscal-contabilidad.md` |
| M15 Citofonía y VoIP | PORT, CON/RES | Chamadas entre portería e residente | Jurídico: G-DPA-REC, G-DPA-BIO; técnico: G-HW-OEM, G-MOBILE-STORE | `docs/specs/modulos/M15-citofonia-voip.md` |
| M16 Documentos y contratos | ADM, CON/RES | Repositório de documentos e atas | Jurídico: G-LEGAL-ESIGN, G-LEGAL-ASM; técnico: G-GOOGLE-WORKSPACE | `docs/specs/modulos/M16-documentos-contratos.md` |
| M17 Encuestas | CON/RES | Votação leve, fora de assembleia | Jurídico: G-LEGAL-ASM (disclaimer depende de Legal) | `docs/specs/modulos/M17-encuestas.md` |
| M18 Mudanzas y censos | ADM, CON/RES, PORT | Mudanças, mascotas, veículos | Jurídico: G-LEGAL-OPS; negócio: D-1 a D-6 | `docs/specs/modulos/M18-mudanzas-censos.md` |
| M19 IA y canales | ADM, CON/RES, PORT | Caixa de entrada multicanal e assistentes | Jurídico: G-LEGAL-WHATSAPP; técnico: G-IA, G-AGENT-OS | `docs/specs/modulos/M19-ia-canales.md` |
| M20 Medios indoor | ADM, CON/RES, PLAT | Cartelería digital em áreas comuns | Negócio: G-MEDIA, G-ADS; técnico: G-HW-OEM | `docs/specs/modulos/M20-medios-indoor.md` |
| M22 Gestión jurídica | ABO, ADM, CON/RES | Expedientes, centro jurídico, cobranza L1/L2 | Jurídico: G-LEGAL-OPS, G-LEGAL-COBRANZA, G-LEGAL-MSA sem dictamen | `docs/specs/modulos/M22-gestion-juridica.md` |
| M23 Patrimonio y activos | ADM, CONT, CON/RES | Inventário de bens comuns | Negócio: D-2 a D-12; técnico: G-TENANT | `docs/specs/modulos/M23-patrimonio.md` |
| M24 Proveedores | PROV, ADM, CONT | Cadastro de proveedores, ordens de compra | Negócio: D-2 a D-15; fiscal: G-FISC, G-PAY | `docs/specs/modulos/M24-proveedores.md` |
| M25 Convivencia y sanciones | ADM, CON/RES | Manual, comparendos, multas via ata | Jurídico: G-LEGAL-OPS, G-LEGAL-PQRS | `docs/specs/modulos/M25-convivencia.md` |
| M26 Seguros y riesgos | ADM, CONT, CON/RES | Pólizas, sinistros, renovações | Negócio: D-2 (comissão de corretagem); jurídico: G-LEGAL-OPS, Q-2 | `docs/specs/modulos/M26-seguros.md` |
| M27 Vitrine de profesionales | PROV, ADM, CON/RES | Perfil público opt-in de prestadores | Negócio: G-MARKETPLACE; jurídico: Q-1 a Q-4 com asesor | `docs/specs/modulos/M27-vitrine.md` |
| M28 Directorio de administradoras | ADM, CON/RES, PLAT | Diretório B2B de administradoras | Negócio: G-MARKETPLACE, G-ADS; jurídico: G-LEGAL-MSA, G-LEGAL-MKT | `docs/specs/modulos/M28-directorio-administradoras.md` |
| M29 Plataforma de publicidad (Ads) | PROV (anunciantes), ADM | Campanhas pagas no conjunto | Negócio: G-ADS, G-MARKETPLACE; jurídico: G-LEGAL-MKT | `docs/specs/modulos/M29-ads.md` |
| M30 Catálogo de parceiros | CON/RES, ADM | Ofertas de parceiros no app do residente | Negócio: D-1, D-2 (comissão), G-MARKETPLACE, G-ADS | `docs/specs/modulos/M30-parceiros.md` |
| M31 Cambio de administradora | ADM, CONT, CON/RES | Traspaso com consentimento de três partes e migração | Negócio e técnico: G-MIGRATION-ADMIN, D-1 a D-15 | `docs/specs/modulos/M31-cambio-administradora.md` |
| M34 Compliance y auditoría | ADM, CON/RES, CONT, PLAT | Checklists, log de auditoria, privacidade | Jurídico: G-COMPLIANCE-AUDIT, G-DPA-BIO | `docs/specs/modulos/M34-compliance.md` |
| M37 Observabilidad de dashboards | PLAT | Uso, saúde técnica e SLA dos painéis | Técnico: G-OBS-DASHBOARD, G-PLATFORM-ADMIN | `docs/specs/modulos/M37-observabilidad.md` |
| M38 Google Workspace | ADM, CONT | Gmail, Calendar e Drive por âmbito | Técnico: G-GOOGLE-WORKSPACE; jurídico: G-LEGAL-MSA | `docs/specs/modulos/M38-google-workspace.md` |
| M39 Control de asistencia | PORT (colaboradores), ADM | Marcação de ponto, turnos, novedades | Jurídico: G-RH-LABORAL, G-DPA-BIO-STAFF, G-DPA-GEO; técnico: G-RH-TIME-ENGINE, G-HW-OEM | `docs/specs/modulos/M39-asistencia.md` |
| M40 Cliente de escritorio | ADM | App de escritorio | Técnico: G-DESKTOP-CLIENT, G-AGENT-OS | `docs/specs/modulos/M40-escritorio.md` |
| M42 Agent OS (GAOS) | ADM, PLAT | Filas, workers e auditoria de agentes | Técnico: G-AGENT-OS, G-IA, G-PLATFORM-ADMIN | `docs/specs/modulos/M42-agent-os.md` |
| M45 Tesorería del consejo | CON/RES, CONT | Sub-ledger do tesoureiro do consejo | Negócio e fiscal: G-FISC, G-PAY, G-FIN-RECON | `docs/specs/modulos/M45-tesoreria-consejo.md` |
| M46 Secretaría de asamblea | CON/RES | Painel do secretário (M10, M16, M38, M36) | Jurídico: G-LEGAL-ASM, G-LEGAL-ESIGN | `docs/specs/modulos/M46-secretaria-asamblea.md` |
| M47 ERP Siigo / Helisa | CONT | Sincronização contábil | Fiscal: G-FISC; regras `[PENDENTE-CONTADOR]` | `docs/specs/modulos/M47-erp-siigo-helisa.md` |
| M48 OCR de facturas | CONT, ADM | Leitura de factura de proveedor para conta a pagar em rascunho | Fiscal: G-FISC; técnico: G-IA | `docs/specs/modulos/M48-ocr-facturas.md` |
| M49 Concesiones y autoservicio | ADM, CONT, CON/RES | Concessões de espaços e serviços | Negócio: ID provisório pendente CEO; G-PAY, G-FISC | `docs/specs/modulos/M49-concesiones-autoservicio.md` |
| M50 Infraestructura, energía y telecom | ADM, CON/RES, CONT | Antenas, eletroterminais, solar | Negócio: ID provisório; jurídico: G-LEGAL-OPS, Q-1 a Q-8 | `docs/specs/modulos/M50-infraestructura-energia-telecom.md` |
| M51 Locación de espacios ociosos | ADM, CON/RES, CONT | Aluguel de espaços comuns ociosos | Negócio: ID provisório, D-1 a D-20; jurídico: G-LEGAL-ESIGN | `docs/specs/modulos/M51-locacion-espacios-ociosos.md` |
| M52 Equipo operativo y administrativo | ADM, PORT, CON/RES | Pessoal operativo do conjunto | Jurídico: G-RH-LABORAL, G-DPA-GEO, G-DPA-BIO-STAFF; negócio: D-1 a D-39 | `docs/specs/modulos/M52-equipo-operativo.md` |
| M53 Anti-fraude | ADM, CONT, CON/RES | Prevenção e detecção de fraude | Negócio: ID provisório pendente CEO; jurídico e técnico: 17 gates | `docs/specs/modulos/M53-anti-fraude.md` |

## 4. Resumo: módulo × público × status

| Módulo | ADM | CON/RES | CONT | ABO | PORT | PROV | PLAT | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 Directorio y onboarding | x | x | | | | | | spec-only |
| M2 Acceso y roles | x | x | x | | x | | x | parcial |
| M3 Portería y acceso | x | | | | x | | | parcial |
| M4 Paquetería | x | | | | x | | | parcial |
| M5 PQRS | x | x | | | | | | parcial |
| M6 Comunicaciones | x | x | | | | | | spec-only |
| M7 Reservas | x | x | | | | | | parcial |
| M8 Cartera | x | x | x | | | | | spec-only |
| M9 Pagos en línea | x | x | x | | | | | parcial |
| M10 Asambleas | x | x | | | | | | spec-only |
| M11 Mantenimiento | x | | | | | | | parcial |
| M12 IoT / MQTT | x | | | | x | | | spec-only |
| M13 Fiscal, contabilidad, DIAN | | | x | | | | | spec-only |
| M14 Dashboards ejecutivos | x | x | x | | x | | x | fixture |
| M15 Citofonía y VoIP | | x | | | x | | | spec-only |
| M16 Documentos y contratos | x | x | | | | | | spec-only |
| M17 Encuestas | | x | | | | | | spec-only |
| M18 Mudanzas y censos | x | x | | | x | | | spec-only |
| M19 IA y canales | x | x | | | x | | | spec-only |
| M20 Medios indoor | x | x | | | | | x | spec-only |
| M21 Seguridad del conjunto | x | | | | x | | | parcial |
| M22 Gestión jurídica | x | x | | x | | | | spec-only |
| M23 Patrimonio y activos | x | x | x | | | | | spec-only |
| M24 Proveedores | x | | x | | | x | | spec-only |
| M25 Convivencia y sanciones | x | x | | | | | | spec-only |
| M26 Seguros y riesgos | x | x | x | | | | | spec-only |
| M27 Vitrine de profesionales | x | x | | | | x | | spec-only |
| M28 Directorio de administradoras | x | x | | | | | x | spec-only |
| M29 Publicidad (Ads) | x | | | | | x | | spec-only |
| M30 Catálogo de parceiros | x | x | | | | | | spec-only |
| M31 Cambio de administradora | x | x | x | | | | | spec-only |
| M32 Rendición y licitaciones | x | x | x | | | | | fixture |
| M33 SAC multinivel | x | x | | | | | x | parcial |
| M34 Compliance y auditoría | x | x | x | | | | x | spec-only |
| M35 Finanzas y conciliación | x | | x | | | | x | fixture |
| M36 Aprobaciones y firma electrónica | x | x | | | | | | parcial |
| M37 Observabilidad de dashboards | | | | | | | x | spec-only |
| M38 Google Workspace | x | | x | | | | | spec-only |
| M39 Control de asistencia | x | | | | x | | | spec-only |
| M40 Cliente de escritorio | x | | | | | | | spec-only |
| M42 Agent OS (GAOS) | x | | | | | | x | spec-only |
| M43 Portal proveedor | x | x | | | | x | | fixture |
| M44 Calendario de obligaciones | x | x | x | | | | | parcial |
| M45 Tesorería del consejo | | x | x | | | | | spec-only |
| M46 Secretaría de asamblea | | x | | | | | | spec-only |
| M47 ERP Siigo / Helisa | | | x | | | | | spec-only |
| M48 OCR de facturas | x | | x | | | | | spec-only |
| M49 Concesiones y autoservicio | x | x | x | | | | | spec-only |
| M50 Infraestructura, energía y telecom | x | x | x | | | | | spec-only |
| M51 Locación de espacios ociosos | x | x | x | | | | | spec-only |
| M52 Equipo operativo | x | x | | | x | | | spec-only |
| M53 Anti-fraude | x | x | x | | | | | spec-only |

A coluna de público vem da linha "Público" de cada spec ou, quando a spec não tem essa linha, da coluna "Superficie" do catálogo. Para M9, M14 e M33 o público planejado é mais amplo que o que existe hoje (ver seção 2).

## 5. Limites transversais

- **Plazos legais:** o sistema não calcula plazos legais. Em M5, a matriz de tipos e plazos está sem dictamen do asesor (`docs/specs/modulos/M5-pqrs.md`, G-LEGAL-PQRS). Em M44, o cálculo automático de plazos legais está fora de escopo (`docs/specs/modulos/M44-calendario-obligaciones.md`, D-6). Prazos e regras sem fonte aparecem nas specs como `[PENDENTE-ASESOR]`.
- **Contador e abogado:** a GestiaPH não substitui contador nem abogado. M44 não substitui revisor fiscal nem inspeção SST. M47 e M48 deixam regras contábeis como `[PENDENTE-CONTADOR]`. M22 e M25 estão bloqueados por gates jurídicos sem dictamen.
- **Facturación electrónica DIAN:** não está nesta versão. M13 está `spec-only`, bloqueado por G-FISC (proveedor tecnológico não contratado). O catálogo exclui a factura electrónica como promessa de produto terminado (`docs/programa/catalogo-modulos.md`, "Exclusiones explícitas"). O comprovante de pagamento de M9 não é factura electrónica.
- **Asambleas e firma:** M10 e M46 estão `spec-only`. M36 não tem envelope de firma. Validade de assembleia e de firma depende de G-LEGAL-ASM e G-LEGAL-ESIGN e da asesoría jurídica do conjunto.
- **Hardware e biometria:** abertura remota, QR e eventos de leitor dependem de G-HW-OEM; o laboratório de hardware não está montado (`docs/specs/modulos/M3-porteria.md`). Biometria fica desligada por padrão (G-DPA-BIO).
- **Copy:** qualquer texto ao cliente segue `docs/product/copy-marketing-interino-es-co.md` (lista P1 a P6 de afirmações proibidas).

## 6. Divergências de status encontradas

O README é a fonte de status deste guia. Divergências com as specs, a resolver pelo dono de cada spec:

1. **M1:** a spec diz `parcial` (tabelas com RLS, teste e rotas `/v1/units`, `/v1/persons`, `/v1/coefficients/*`); o README diz `spec-only`. A spec de M1 também chama M2 de `spec-only`, mas o README diz `parcial`.
2. **M36:** o cabeçalho da spec e o README dizem `parcial` (tabelas `approval` e `approval_vote`); a seção 9 da mesma spec termina com "Estado de evidência: `fixture`" e diz que `approval_vote` não existe. A spec de M10 também descreve as aprovações como fixture em memória.
3. **Seção 9 desatualizada em módulos `parcial`:** M5 diz "Dados: `fixture`… perda total a cada reinício"; M11 diz "sin persistencia"; M33 diz que não há tabela `sac_ticket`; M21 diz que a tabela de incidentes não existe; M44 diz que a tabela `obligations` é inexistente. Os cabeçalhos e o README dizem `parcial` com persistência. M9 também se contradiz sobre a persistência do webhook.
