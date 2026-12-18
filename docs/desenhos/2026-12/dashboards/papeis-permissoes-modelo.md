# GestiaPH — Mapa de papéis, tenants, permissões e modelo de vínculos

> **Auditoria B (2026-12-12):** matriz abaixo é snapshot de 74 módulos; catálogo vigente 77 + M79 ocupação proposto, M54/M58 absorvidos pelo M8 — linhas novas pendentes do dono C. IDs D1–D8 abaixo são locais.

**Frente:** desenho de dashboards (paralela, material local — sem PR).
**Assinatura:** Segurança C + Banco de Dados C (coordenação: Lume, centro do círculo).
**Data:** 2026-12-12. **Base:** `gestiaph-time-papeis.md`, `gestiaph-modulos-relatorio.md`,
grupos M1–M75 em `` (74 módulos, M1–M75 sem M41),
`gestiaph-arquitetura.md` e clone `GestiaPH` (snapshot local, migrations até
`0100`; merges conhecidos até 0105 — re-checar head vivo antes de executar).
**Idiomas:** conversa pt-BR; identificadores de código em inglês; copy de produto es-CO.

> **Tese central (Segurança C + Banco de Dados C):** o GestiaPH tem hoje **um** eixo de
> isolamento forte (copropiedad, via RLS + GUC) e **nenhum** eixo de isolamento por papel,
> unidade ou classe profissional dentro do tenant. Dashboards por persona sobre essa base
> vazam por desenho: qualquer membership válida coloca a transação dentro do condomínio
> inteiro no banco, e só o código da rota separa residente de cartera alheia. Este mapa
> define os eixos que faltam — administradora multi-condomínio, unidade, profissional
> classe C × classe R, delegação e break-glass — antes de qualquer tela nova.

## Números crus

```
Módulos cobertos na matriz papel × módulo ......... 74/74 (M1–M75, sem M41)
Papéis canônicos hoje (auth/roles.ts) .............. 18 (5 plataforma + 13 tenant)
Papéis persistíveis em memberships (check SQL) ..... 13  ← supervisor_seguridad FORA (P0)
Papéis propostos neste mapa ........................ 34 (18 atuais + 16 novos/sub-papéis)
Classes de vínculo ................................. 6 (plataforma, administradora,
                                                      condomínio, unidade, prof. C, prof. R)
Tabelas Drizzle hoje ............................... 80 (73 schema.ts + 7 auth-schema.ts)
Policies nas migrations ............................ 160 CREATE POLICY · 156 TO public · 3 TO gestiaph_app
GUCs de tenant hoje ................................ 3 (app.user_id, app.coproperty_id,
                                                      app.management_company_id)
GUCs propostos ..................................... +4 (scope_type, engagement_id,
                                                      delegation_id, support_session_id)
Lacunas classificadas .............................. 18 (5 P0 · 7 P1 · 6 P2)
Testes cross-tenant/cross-papel exigidos ........... 24 cenários nomeados (§4.4)
Decisões só do Julio ............................... 8, todas com recomendação (§7)
```

---

## 1. Hierarquia de tenants e catálogo de papéis

### 1.1 Hierarquia

```
PLATAFORMA (GestiaPH SaaS — L0: M59–M63, M37, M42, M64, M73)
│   tenant zero: não é copropiedad; opera contas, billing SaaS, CRM, suporte
│
├── ADMINISTRADORA (management_company) ── vínculo de gestão, não dono do dado
│   │   uma administradora gere N condomínios; um condomínio tem 0..1 administradora
│   │   ativa (autogestão é caso válido) e histórico de trocas (M31)
│   │
│   └── CONDOMÍNIO (coproperty) ── O tenant de isolamento (RLS por coproperty_id)
│       │   pessoa jurídica própria (PH): o dado é do condomínio, não da administradora
│       │
│       ├── UNIDADES (unit: apartamento, casa, local, parqueadero, depósito)
│       │     └── RESIDENTES (copropietario, residente/arrendatario, familiar,
│       │                    autorizado, trabalhador da unidade M72)
│       ├── GOVERNO (consejo, revisor fiscal, tesorero, secretario)
│       └── OPERAÇÃO (admin_ph, portería, supervisor, staff, contador)
│
├── PROFISSIONAL CLASSE C — atende o CONDOMÍNIO (transversal, por contrato)
│     abogado del conjunto, contador externo, revisor fiscal contratado, empresa de
│     seguridad/aseo, técnico de mantenimiento, corredor de seguros, proveedor M24/M43.
│     Vínculo = engagement com a copropiedad (ou com a administradora p/ vários
│     condomínios). Vê dado do condomínio NO ESCOPO do contrato. Nunca dado privado
│     de unidade além do necessário ao serviço.
│
└── PROFISSIONAL CLASSE R — atende o RESIDENTE (transversal, por mandato do residente)
      abogado del residente, contador del residente, corredor imobiliário, prestador
      da vitrine M27 (plomero, electricista, niñera, paseador), profissional de saúde
      domiciliar, trabalhador da unidade. Vínculo = engagement com a UNIDADE/residente.
      NUNCA membership da copropiedad. Nunca vê cartera, atas internas, PQRS alheia,
      câmeras ou diretório completo do condomínio.
```

**Regras estruturais (não negociáveis, Segurança C):**

1. **O tenant de isolamento é a copropiedad**, não a administradora. Trocar de
   administradora (M31) não move dado; muda o vínculo de gestão.
2. **Administradora é vínculo, não pai.** Condomínio autogestionado (sem administradora)
   e condomínio em traspaso são estados válidos; residente/consejo nunca perdem acesso
   porque o vínculo de gestão caiu (hoje perdem — §5, P0-2).
3. **Classe C e classe R são universos separados.** A mesma pessoa física pode ser as
   duas (ex.: abogado do conjunto num condomínio e do residente noutro — ou até no
   mesmo, com conflito de interesse declarado), mas cada atuação é um *engagement*
   distinto, com escopo, GUC e auditoria próprios. Nenhuma sessão mistura as classes.
4. **Papel ≠ pessoa ≠ login.** Uma identidade única (login) acumula vínculos; cada
   requisição atua em **um** vínculo ativo (contexto), escolhido explicitamente e
   auditado na troca.
5. **Plataforma não é super-usuário do tenant.** Operador vê metadado de conta (L0);
   dado de condomínio só via support session / break-glass com motivo, prazo e trilha
   (§4.3). Impersonation de residente é proibida por desenho (§4.3).

### 1.2 Catálogo completo de papéis e sub-papéis

Legenda: **●** existe hoje em `apps/api/src/auth/roles.ts` · **○** proposto neste mapa ·
escopo = onde o vínculo vive.

#### A. Plataforma (escopo: global; grant em `platform_role_grant`, MFA obrigatório)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Operador de plataforma | `platform_operator` ● | hoje | Ops L0, onboarding, support session. Sem leitura livre de tenant |
| Soporte | `platform_support` ● | hoje | SAC nível 3 (M33), support session somente-leitura |
| Finanzas plataforma | `platform_finance` ● | hoje | Billing SaaS (M60), sem dado de condomínio |
| Cumplimiento | `platform_compliance` ● | hoje | Auditoria de support sessions, M34 plataforma, habeas data |
| Equipo comercial | `platform_sales` ● | hoje | CRM (M61), leads; sem acesso a tenant ativo |
| Aprovador break-glass | `platform_breakglass_approver` ○ | sub-papel (capability sobre operator/compliance) | Segunda pessoa que aprova escrita emergencial em tenant (§4.3) |

#### B. Administradora (escopo: `management_company` — **não existe hoje**; ver §3.2)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Director(a) da administradora | `director` ● (hoje preso à copropiedad) | mover escopo | Vê carteira inteira de condomínios, dashboards agregados, M28/M31 |
| Gerente de cartera | `portfolio_manager` ○ | novo | Subconjunto de condomínios da administradora (atribuição explícita) |
| Auxiliar administrativo | `management_assistant` ○ | novo | Operação multi-condomínio sem financeiro sensível |
| Contador da administradora | `management_accountant` ○ | novo | Financeiro dos condomínios atribuídos; ≠ contador da copropiedad |
| Agente SAC | `sac_agent` ○ | novo | M33 níveis 1–2, tickets dos condomínios atribuídos |
| Jurídico da administradora | `management_legal` ○ | novo | M22/M54 dos condomínios atribuídos |

#### C. Condomínio — governo e operação (escopo: copropiedad, via `memberships`)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Administrador PH (representante legal) | `admin_ph` ● | hoje | Admin do tenant; convida, configura, responde PQRS. Pode ser pessoa da administradora ou autogestão |
| Presidente del consejo | `presidente_consejo` ● | hoje | Governo; aprova (M36), abre propostas (M43) |
| Consejero | `consejero` ● | hoje | Governo; leitura ampla, voto em aprovações |
| Tesorero del consejo | `tesorero_consejo` ● | hoje | Fiscaliza dinheiro (M8/M35/M45), co-aprova |
| Secretario del consejo | `secretario_consejo` ● | hoje | Atas (M10/M46/M57), co-abre propostas |
| Revisor fiscal | `revisor_fiscal` ● | hoje | **Somente leitura fiscal**; independência: nunca escrita financeira |
| Contador da copropiedad | `accountant` ● | hoje | Escrita contábil (M13/M35); pode ser classe C contratado |
| Portería | `porteria` ● | hoje | M3/M4/M21 operação; **zero financeiro** |
| Supervisor de seguridad | `supervisor_seguridad` ● (não persistível — P0-1) | corrigir check | Destrava porta, rondas, vídeo; zero financeiro |
| Personal (staff) | `staff` ● | hoje | Guarda-chuva; sub-papéis por cargo M52 ↓ |
| ↳ Técnico / mantenimiento | `staff_maintenance` ○ | sub-papel M52 | Ordens M11 atribuídas |
| ↳ Aseo / jardinería / salvavidas / todero | `staff_operations` ○ | sub-papel M52 | Tarefas e marcação (M39); acesso mínimo a dado de residente |

#### D. Unidade / residente (escopo: unidade, via `unit_membership` — hoje só 2 valores)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Copropietario | `copropietario` ● | hoje | Dono: vota (M10), cartera da unidade, delega poder |
| Residente / arrendatario | `residente` ● | hoje | Mora: serviços, reservas, PQRS; voto só com poder; cartera conforme contrato |
| Familiar / habitante | `household_member` ○ | novo | Mora sem ser titular: acesso, citofonía, paquetería; sem financeiro/voto |
| Autorizado da unidade | `unit_authorized` ○ | novo, temporário | Visita recorrente, hóspede, corretor em visita; prazo obrigatório |
| Apoderado | (delegação, não papel) ○ | §3.4 | Age em nome do copropietario no escopo do poder (assembleia etc.) |
| Trabajador da unidade | `unit_worker` ○ | M72 | Empregada doméstica, niñera fixa, cuidador: acesso físico registrado, app mínimo |

#### E. Profissional classe C — atende o condomínio (escopo: engagement com copropiedad/administradora)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Proveedor (empresa) | `vendor` (hoje `vendor_accounts`, sem papel) | formalizar | M24/M43: propostas, contratos, faturas próprias |
| Membro de proveedor | `vendor_member` ○ | novo | Pessoa dentro da empresa fornecedora (hoje 1 login = 1 empresa) |
| Abogado del conjunto | `coproperty_legal` ○ | novo | M22/M25/M54 lado condomínio |
| Contador externo / auditor | `accountant` ● via engagement | reusar | M13/M35/M47 no escopo do contrato |
| Empresa de seguridad/aseo (supervisor externo) | `service_supervisor` ○ | novo | Escala M39/M52 da equipe contratada, sem dado financeiro |
| Técnico externo | `external_technician` ○ | novo | M11/M12/M68 ordem atribuída, janela temporal |
| Corredor / aseguradora | `insurance_broker` ○ | novo | M26 apólices e sinistros do conjunto |

#### F. Profissional classe R — atende o residente (escopo: engagement com unidade/residente)

| Papel | ID | Origem | Função / limite |
|---|---|---|---|
| Abogado del residente | `resident_legal` ○ | novo | Defesa M25, negociação M54, caso M22 do cliente |
| Contador del residente | `resident_accountant` ○ | novo | Cartera/documentos da unidade do cliente, com consentimento |
| Corredor imobiliário | `real_estate_agent` ○ | novo | M18/M27: visita, mudanza, anúncio da unidade |
| Prestador vitrine | `marketplace_provider` ○ | M27 | Serviço pontual contratado pelo residente; acesso físico temporário |
| Profissional domiciliar | `home_professional` ○ | novo | Saúde, cuidado, aulas: acesso temporário à unidade |

#### G. Principais não-humanos (escopo: credencial própria, nunca sessão de pessoa)

| Principal | ID | Origem | Função / limite |
|---|---|---|---|
| Agente IA | `agent` (existe `principalKind: "agent"` em `tenant/types.ts`, sem credencial) | formalizar | M19/M42/M64: age em nome de um vínculo humano, escopo ⊆ do mandante, auditado |
| Dispositivo edge / IoT | `edge_device` (existe `edge_devices`) | hoje | M12/M68/M71: publica telemetria do próprio condomínio, sem leitura de dado pessoal |
| Integração externa | `integration` ○ | novo | DIAN, Wompi, Bre-B, ERP: webhook/escopo mínimo por integração |

**Total: 34 papéis/sub-papéis nomeados** (18 atuais, dos quais 1 muda de escopo e 1 precisa
de correção de persistência; 16 novos). Papel novo só entra com: escopo, matriz (§2),
policy (§3.5) e teste cross-papel (§4.4) no mesmo PR.

---

## 2. Matriz papel × módulo (74 módulos)

Colunas agrupam papéis com o mesmo teto de acesso; **exceções nomeadas** vêm logo abaixo
de cada faixa e valem sobre a célula. Níveis:

- **—** nenhum acesso · **L** leitura · **E** escrita (criar/editar no próprio escopo) ·
  **A** admin (configurar, aprovar, gerir outros, publicar em nome do coletivo)
- Sufixos de escopo: **ᵘ** só a própria unidade · **ᵖ** só o próprio registro/caso ·
  **ᵗ** temporário (janela do contrato/visita) · **ᵐ** agregado multi-condomínio ·
  **ˢ** somente via support session/break-glass auditado (§4.3)

Colunas: **PLAT** plataforma (operator/support; finance/sales/compliance nas exceções) ·
**ADM** administradora + admin_ph · **GOV** consejo + revisor fiscal · **OPE** portería +
supervisor + staff · **RES** copropietario/residente · **PRO-C** profissional classe C ·
**PRO-R** profissional classe R.

### 2.1 M1–M14 — núcleo do condomínio

| Módulo | PLAT | ADM | GOV | OPE | RES | PRO-C | PRO-R |
|---|---|---|---|---|---|---|---|
| M1 Directorio y onboarding | Lˢ | A | L | L | Lᵘ | Lᵗ | — |
| M2 Acceso y roles | A | A | L | — | Lᵖ | — | — |
| M3 Portería y acceso | Lˢ | A | L | E | Eᵘ | Eᵗ | Eᵗ |
| M4 Paquetería | Lˢ | A | L | E | Eᵘ | — | — |
| M5 PQRS | Lˢ | A | E | E | Eᵖ | Eᵗ | — |
| M6 Comunicaciones | Lˢ | A | E | L | L | Lᵗ | — |
| M7 Reservas | Lˢ | A | L | E | Eᵘ | — | Eᵗ |
| M8 Cartera | — | A | L | — | Lᵘ | Eᵗ | Lᵘ |
| M9 Pagos en línea | — | A | L | — | Eᵘ | Lᵗ | Eᵘ |
| M10 Asambleas | Lˢ | A | E | L | Eᵘ | Eᵗ | Eᵗ |
| M11 Mantenimiento | Lˢ | A | L | E | Eᵖ | Eᵗ | — |
| M12 IoT / MQTT | A | A | L | E | Lᵘ | Eᵗ | — |
| M13 Fiscal / contabilidad / DIAN | — | A | L | — | L | Eᵗ | — |
| M14 Dashboards ejecutivos | Lᵐ | Aᵐ | L | L | Lᵘ | Lᵗ | — |

Exceções M1–M14: **M2** — PLAT só grants de plataforma; ADM convida papéis de tenant mas
nunca `director`/plataforma (anti-escalada, §5 P1). **M8/M9/M13** — PLAT sem leitura nem
em support session sem mascaramento (valor individual é dado financeiro sensível);
tesorero lê, revisor fiscal lê, demais consejeros só agregado de mora sem nome quando o
regulamento assim exigir (decisão D6). **M10** — voto é do copropietario (ou apoderado);
residente/arrendatario lê e participa sem voto salvo poder. **M14** — PLAT só agregado
anonimizado entre tenants; OPE só KPI operacional (sem dinheiro).

### 2.2 M15–M30 — comunicação, governo e marketplace

| Módulo | PLAT | ADM | GOV | OPE | RES | PRO-C | PRO-R |
|---|---|---|---|---|---|---|---|
| M15 Citofonía y VoIP | Lˢ | A | — | E | Eᵘ | Eᵗ | Eᵗ |
| M16 Documentos y contratos | Lˢ | A | E | L | L | Eᵗ | Lᵗ |
| M17 Encuestas | Lˢ | A | E | Eᵖ | Eᵖ | — | — |
| M18 Mudanzas y censos | Lˢ | A | L | E | Eᵘ | — | Eᵗ |
| M19 IA y canales | A | A | L | E | Eᵖ | Eᵗ | Eᵗ |
| M20 Medios indoor | A | A | L | L | L | Eᵗ | Eᵗ |
| M21 Seguridad del conjunto | Lˢ | A | L | E | Eᵖ | Eᵗ | — |
| M22 Gestión jurídica | — | A | E | — | Lᵖ | Eᵗ | Eᵗ |
| M23 Patrimonio y activos | Lˢ | A | E | L | L | Eᵗ | — |
| M24 Proveedores | Lˢ | A | L | L | L | Eᵖ | — |
| M25 Convivencia y sanciones | — | E | A | E | Eᵖ | Eᵗ | Eᵗ |
| M26 Seguros y riesgos | Lˢ | A | E | L | Eᵘ | Eᵗ | Eᵗ |
| M27 Vitrine de profissionais | A | L | L | — | Eᵖ | Eᵖ | Eᵖ |
| M28 Administradoras licenciadas | A | Eᵖ | E | — | L | — | — |
| M29 Publicidad (Ads) | A | E | L | — | L | Eᵗ | Eᵗ |
| M30 Catálogo de parceiros | A | L | L | — | Eᵖ | Eᵖ | Eᵖ |

Exceções M15–M30: **M16** — contrato com valor só ADM/GOV/PRO-C parte; RES lê documentos
publicados (regulamento, atas aprovadas, estados financieros publicados). **M22/M25** —
PRO-C e PRO-R atuam em lados opostos: o caso do condomínio e a defesa do residente são
registros separados, sem leitura cruzada nem do mesmo advogado em outro engagement.
**M27/M28/M30** — catálogo público opt-in é a única leitura cross-tenant por desenho
(perfil publicado, nunca dado de tenant); contato só com consentimento e rate-limit.
**M28** — quem busca é o GOV (consejo), não o RES.

### 2.3 M31–M45 — governo, compliance e plataforma (sem M41)

| Módulo | PLAT | ADM | GOV | OPE | RES | PRO-C | PRO-R |
|---|---|---|---|---|---|---|---|
| M31 Cambio de administradora | E | E | A | L | L | Eᵗ | — |
| M32 Rendición y licitaciones | Lˢ | E | A | — | L | Eᵗ | — |
| M33 SAC multinivel | E | E | L | E | Eᵖ | Eᵗ | — |
| M34 Compliance y auditoría | A | E | L | Lᵖ | Lᵖ | Lᵗ | Lᵗ |
| M35 Finanzas y conciliación | — | A | L | — | L | Eᵗ | — |
| M36 Aprobaciones y firma | Lˢ | E | A | — | Eᵖ | Eᵗ | Eᵗ |
| M37 Observabilidad y dashboards | A | L | L | — | — | — | — |
| M38 Google Workspace | A | A | E | — | L | Eᵗ | — |
| M39 Control de asistencia | Lˢ | A | L | Eᵖ | — | Eᵗ | — |
| M40 Cliente de escritorio | A | E | L | E | — | — | — |
| M42 Agent OS (GAOS) | A | E | L | E | Eᵖ | — | — |
| M43 Portal proveedor | Lˢ | A | E | — | — | Eᵖ | — |
| M44 Calendario de obligaciones | Lˢ | A | L | L | L | Eᵗ | Lᵗ |
| M45 Tesorería del consejo y fondos | — | E | A | — | L | Eᵗ | — |

Exceções M31–M45: **M34** — `platform_compliance` é o único PLAT com leitura de trilha
entre tenants; ninguém edita/apaga audit (append-only). **M36** — quem solicita não
aprova (segregação); PRO-R assina só com delegação vigente registrada. **M39** — dado
laboral/biométrico: GOV só agregado de cumprimento, nunca marcação individual de staff.
**M43** — proposta selada invisível até abertura em dupla (já existe; manter).
**M45** — tesorero aprova, ADM executa, revisor lê: três pessoas distintas.

### 2.4 M46–M58 — assembleia, ERP e receita de bem comum

| Módulo | PLAT | ADM | GOV | OPE | RES | PRO-C | PRO-R |
|---|---|---|---|---|---|---|---|
| M46 Secretaría de asamblea | Lˢ | E | A | — | L | Eᵗ | Lᵗ |
| M47 ERP Siigo/Helisa | A | A | L | — | — | Eᵗ | — |
| M48 OCR facturas proveedor | Lˢ | E | L | — | — | Eᵖ | — |
| M49 Concesiones y autoservicio | Lˢ | A | E | L | Eᵖ | Eᵗ | — |
| M50 Infraestructura, energía, telecom | L | A | L | E | Lᵘ | Eᵗ | — |
| M51 Locación de espacios ociosos | Lˢ | A | E | E | Eᵖ | Eᵗ | Eᵗ |
| M52 Equipo operativo y administrativo | Lˢ | Aᵐ | L | Lᵖ | L | Eᵗ | — |
| M53 Anti-fraude | A | E | L | Lᵖ | Lᵖ | Lᵗ | — |
| M54 Cobranza Ley 2300 | — | A | L | — | Eᵖ | Eᵗ | Eᵗ |
| M55 Pagos y conciliación Bre-B | — | A | L | — | Eᵘ | Lᵗ | Eᵘ |
| M56 Parqueadero tarifado | Lˢ | A | L | E | Eᵘ | Eᵗ | Eᵗ |
| M57 Actas asistidas por IA | Lˢ | E | A | — | L | Eᵗ | Lᵗ |
| M58 Score de morosidad | A | E | L | — | Lᵖ | Lᵗ | Lᵗ |

Exceções M46–M58: **M52** — ADM multi-condomínio é o caso que exige vínculo de
administradora (§3.2); equipe terceirizada é gerida pelo `service_supervisor` (PRO-C),
não vira staff do condomínio. **M53** — alerta antifraude sobre uma pessoa não é visível
para ela além do devido processo; GOV lê padrão, não dossiê individual sem registro.
**M54/M58** — contato de cobrança e score são dado sensível: PRO-C só carteira atribuída,
PRO-R só com consentimento do residente, RES sempre vê e contesta o próprio score.
**M49/M51** — concessionário/locatário comercial é classe C na prática, mesmo se também
for residente.

### 2.5 M59–M75 — plataforma L0, eventos e propostas

| Módulo | PLAT | ADM | GOV | OPE | RES | PRO-C | PRO-R |
|---|---|---|---|---|---|---|---|
| M59 Clientes L0 (contas) | A | Lᵖ | — | — | — | — | — |
| M60 Billing/finanças SaaS L0 | A | Eᵖ | L | — | — | — | — |
| M61 CRM de vendas L0 | A | Eᵖ | Eᵖ | — | — | — | — |
| M62 Onboarding de cliente L0 | E | E | E | L | Lᵖ | — | — |
| M63 Operações L0 | A | L | L | — | L | — | — |
| M64 Barramento de agentes | A | E | L | E | Eᵖ | Eᵗ | Eᵗ |
| M65 LiveKit tempo real | Lˢ | A | E | E | Eᵘ | Eᵗ | Eᵗ |
| M66 Sensores do celular | Lᵐ | L | L | Eᵖ | Eᵖ | — | — |
| M67 Tipologias/modelo espacial | Lˢ | A | L | L | Lᵘ | Lᵗ | Lᵗ |
| M68 Sensores fixos | A | A | L | E | L | Eᵗ | — |
| M69 Intranet residente | Lˢ | E | E | L | Eᵖ | Lᵗ | Eᵗ |
| M70 Wi-Fi áreas comuns | Lˢ | A | L | E | Eᵘ | Eᵗ | Eᵗ |
| M71 Vídeo edge (Frigate/MediaMTX) | L | A | L | E | Lᵖ | Eᵗ | — |
| M72 Trabalhadores por unidade | — | L | — | E | Aᵘ | — | Eᵖ |
| M73 Eventos de domínio | A | L | — | — | — | — | — |
| M74 Notificaciones | A | E | E | Eᵖ | Eᵖ | Eᵖ | Eᵖ |
| M75 Analytics visão 360 | Aᵐ | Aᵐ | L | L | Lᵘ | Lᵗ | Lᵗ |

Exceções M59–M75: **M59–M63** — sub-papéis PLAT separam: sales não vê billing, finance
não vê CRM além da conta, support não altera plano. **M65** — gravação só com consentimento
de todos (já há `recording_consent`); walkie é OPE/ADM, nunca RES. **M66** — sensor do
celular é opt-in revogável da pessoa; ADM/GOV só agregado. **M71** — PLAT opera o edge sem
ver imagem; GOV vê imagem só sob aprovação registrada (incidente); RES só evento da própria
unidade. **M72** — ADM lê registro mínimo p/ portería (nome, unidade, vigência), nunca
salário/contrato do trabalhador doméstico. **M75** — benchmark entre tenants só
anonimizado com k-mínimo (decisão D7).

**Leitura da matriz (números):** PRO-R tem acesso em 34/74 módulos, sempre ᵘ/ᵖ/ᵗ e nunca
A de coletivo; OPE tem zero acesso financeiro (M8/M9/M13/M35/M45/M54/M55 = —); PLAT tem
leitura de tenant só ˢ em 32 módulos e **nenhuma** em dinheiro individual (M8/M9/M13/
M22/M25/M35/M45/M54/M55/M72 = —). Se uma tela de dashboard pedir mais que a célula,
a célula vence até decisão registrada em contrário.

---

## 3. Modelo de dados de vínculos

### 3.1 Identidade única × memberships (princípio)

```
user (Better Auth)            1 login por pessoa, global. Email verificado = chave de convite.
  │
  ├─ platform_role_grant      papel de plataforma (existe)
  ├─ management_membership    papel na administradora (NOVO — §3.2)
  ├─ memberships              papel na copropiedad (existe; evoluir — §3.2)
  ├─ person (por copropiedad) cadastro local: documento, contato (existe; person.user_id liga)
  │    └─ unit_membership     vínculo pessoa↔unidade (existe; expandir papéis — §3.3)
  ├─ professional_profile     identidade profissional global (NOVO — §3.3)
  │    └─ professional_engagement   classe C ou R, escopo e prazo (NOVO)
  ├─ vendor_member            pessoa dentro de empresa fornecedora (NOVO)
  └─ delegation               poder/mandato recebido (NOVO — §3.4)
```

Decisões de modelagem (Banco de Dados C):

- **`user` é a única identidade de login.** Nunca criar login por condomínio, por classe
  profissional ou por empresa. Quem é residente num conjunto, consejero noutro e abogado
  classe R num terceiro usa um login e troca de **contexto** (vínculo ativo).
- **`person` continua por copropiedad** (documento e contato são dado do condomínio,
  Ley 1581/habeas data; o mesmo humano pode ter cadastros distintos e o condomínio A não
  enxerga o cadastro do B). O elo é `person.user_id`, preenchido no aceite do convite
  (já existe). Não criar `person` global: viraria diretório cross-tenant de PII.
- **Vínculo tem ciclo de vida**: `status` (invited/active/suspended/ended), `valid_from`,
  `valid_to`, `granted_by`, `source` (invitation/onboarding/platform/delegation).
  Papel sem prazo é exceção (copropietario), não regra: consejo tem mandato, staff tem
  contrato, profissional tem engagement, autorizado tem janela.
- **Contexto ativo é explícito por requisição** (hoje: header `X-Coproperty-Id` validado
  contra membership). Generalizar para `X-Context` tipado: `{scope_type, scope_id}` —
  platform | management | coproperty | unit | engagement. O servidor resolve o vínculo,
  confere vigência e só então seta GUCs. Troca de contexto gera audit (hoje já gera
  `coproperty.switch` em `access_audit_log`).

### 3.2 Administradora multi-condomínio e evolução de `memberships`

Hoje não há vínculo pessoa↔administradora: `director`/`admin_ph` são linhas de
`memberships` repetidas por copropiedad, e toda membership carrega
`management_company_id NOT NULL`. Consequências: dashboard da administradora (agregado
ᵐ) é impossível sob GUC de uma copropiedad; autogestão é irrepresentável; residente
depende do vínculo de gestão para logar (§5 P0-2).

Proposta (incremental, respeitando a fila de migrations — um turno por vez):

```sql
-- NOVO: vínculo pessoa ↔ administradora (escopo management)
management_membership(
  id uuid PK, management_company_id uuid FK, user_id text FK user,
  role text CHECK (role IN ('director','portfolio_manager','management_assistant',
                            'management_accountant','sac_agent','management_legal')),
  status text CHECK (status IN ('invited','active','suspended','ended')),
  valid_from timestamptz, valid_to timestamptz, granted_by text, created_at,
  UNIQUE (management_company_id, user_id, role) WHERE status = 'active')

-- NOVO: atribuição de condomínios dentro da administradora (portfolio_manager, SAC…)
management_membership_coproperty(
  management_membership_id uuid FK, coproperty_id uuid FK,
  PRIMARY KEY (management_membership_id, coproperty_id))
-- director = todos os condomínios com coproperty_management ACTIVE; demais papéis =
-- só os atribuídos. A atribuição nunca cria acesso sozinha: exige link ACTIVE.

-- EVOLUIR memberships (copropiedad):
ALTER memberships ADD id uuid, status, valid_from, valid_to, granted_by, source;
ALTER memberships ALTER management_company_id DROP NOT NULL;  -- autogestão + residente
-- check de roles: incluir 'supervisor_seguridad'; remover 'platform_operator'
-- (plataforma nunca é membership de tenant) e 'director' após migrar p/ management.
```

- **Fonte única do vínculo de gestão:** `coproperty_management` (com status
  PENDING_ONBOARDING/ACTIVE/SUSPENDED/TRANSFERRING/TERMINATED, já existe) manda;
  `coproperties.management_company_id` vira coluna derivada/legado e sai numa migration
  posterior. Duas fontes = divergência silenciosa em traspaso (M31).
- **Leitura agregada da administradora** (dashboard ᵐ) não pode ser "GUC de uma
  copropiedad em loop" nem policy permissiva nova em toda tabela. Padrão: views/funções
  `SECURITY DEFINER` estreitas por KPI (cartera vencida por condomínio, PQRS abertas,
  ocupação), que conferem `management_membership` ativa + link ACTIVE e devolvem
  agregado sem linha de residente. Cada view é revisada por Segurança C como superfície
  cross-tenant (é o ponto mais sensível do desenho).
- **Escrita da administradora num condomínio** continua sendo transação de tenant
  (GUC da copropiedad), autorizada por: management_membership ativa + link ACTIVE +
  papel compatível — conferido no guard e, para tabelas críticas, em policy (§3.5).

### 3.3 Residente multi-unidade e profissional nas duas classes

Residente multi-unidade já é representável (`unit_membership` pessoa↔unidade, com
`valid_from/valid_to` e um copropietario ativo por unidade) — falta papel e escopo:

```sql
-- EVOLUIR unit_membership: papéis e ciclo de vida
role CHECK (role IN ('copropietario','residente','household_member',
                     'unit_authorized','unit_worker'))
+ status, granted_by, source
-- unit_authorized/unit_worker: valid_to obrigatório (check). household_member: sem
-- financeiro/voto por matriz, não por ausência de linha.
```

Profissional (as duas classes) é o modelo que **não existe** e precisa nascer certo:

```sql
-- NOVO: perfil profissional global (opt-in, público só no que publicar — M27/M30)
professional_profile(
  id uuid PK, user_id text FK user UNIQUE, display_name, profession text,
  license_ref text,            -- tarjeta profesional / OAB-equivalente CO, verificável
  verified_at timestamptz, verified_by text,   -- verificação pela plataforma (M28-like)
  public_opt_in boolean DEFAULT false, created_at)

-- NOVO: engagement = o vínculo que concede acesso. Classe é coluna, não convenção.
professional_engagement(
  id uuid PK, professional_profile_id uuid FK,
  class text CHECK (class IN ('coproperty','resident')),     -- C | R
  role text,                    -- coproperty_legal, resident_accountant, marketplace_provider…
  coproperty_id uuid,           -- obrigatório se class='coproperty'; contexto se 'resident'
  unit_id uuid,                 -- obrigatório se class='resident'
  client_user_id text,          -- residente mandante, se class='resident'
  management_company_id uuid,   -- engagement via administradora p/ N condomínios (classe C)
  capabilities text[],          -- subconjunto da matriz §2 (ex.: {cartera.read, pqrs.respond})
  status text CHECK (status IN ('invited','active','suspended','ended')),
  valid_from timestamptz, valid_to timestamptz,   -- valid_to obrigatório nas duas classes
  contract_ref text, granted_by text, created_at,
  CHECK ((class='coproperty') = (unit_id IS NULL)),
  CHECK (valid_to IS NOT NULL))
```

- **Classe R nunca gera `memberships`.** O acesso do abogado/contador do residente é
  leitura/escrita **da unidade do cliente** via engagement + delegação (§3.4), em
  transação sem GUC de copropiedad (§3.5). Se um dia ele for contratado pelo conjunto,
  nasce um engagement classe C separado — e o sistema sinaliza conflito de interesse
  se os dois coexistirem no mesmo condomínio (decisão D3).
- **Classe C via administradora** (contador que atende 12 conjuntos da mesma
  administradora): um engagement com `management_company_id` + lista de copropiedades
  atribuídas (mesmo padrão de `management_membership_coproperty`), sempre condicionado
  ao link ACTIVE de cada uma.
- **Vendor (M24/M43) é organização, não pessoa:** manter `vendor_accounts`, adicionar
  `vendor_member(vendor_account_id, user_id, role)` e tratar vendor como classe C
  organizacional. Hoje `vendor_accounts.auth_user_id UNIQUE` força 1 login por empresa
  — quebra qualquer fornecedor com equipe.
- **Trabalhador da unidade (M72)** é vínculo de unidade (`unit_worker`), não engagement
  profissional: quem autoriza é o residente (Aᵘ na matriz), portería só verifica.

### 3.4 Delegações: poder, familiar e mandato profissional

Hoje `proxy-power/domain.ts` é domínio puro órfão (sem tabela/rota). Delegação é uma
tabela só, com tipos — porque o mecanismo de segurança é o mesmo: **agir em nome de
outro, em escopo menor ou igual, com prazo, revogável e auditado com dupla identidade**
(ator real + mandante em toda escrita).

```sql
-- NOVO
delegation(
  id uuid PK,
  kind text CHECK (kind IN ('assembly_proxy',      -- poder p/ assembleia (M10/M46)
                            'household',           -- familiar age pela unidade
                            'professional_mandate',-- classe R age pelo residente
                            'unit_access')),       -- autorizado/trabalhador: só acesso físico
  grantor_user_id text FK, grantee_user_id text FK,
  coproperty_id uuid, unit_id uuid,
  capabilities text[],          -- ex.: {assembly.vote}, {cartera.read, pagos.pay}
  valid_from timestamptz, valid_to timestamptz NOT NULL,
  document_ref text,            -- poder assinado / contrato (M16/M36)
  status text CHECK (status IN ('pending','active','revoked','expired')),
  granted_by text, revoked_at timestamptz, revoked_by text, created_at,
  CHECK (grantor_user_id <> grantee_user_id))
```

Regras: capability de delegação ⊆ capability do mandante (nunca amplia); sem
subdelegação salvo `assembly_proxy` quando o regulamento permitir (parâmetro de
jurisdição, como o domínio atual já prevê para limite de poderes por apoderado);
revogação tem efeito imediato (checada na transação, não em cache); toda ação delegada
grava `actor_user_id` + `on_behalf_of_user_id` + `delegation_id` no audit (M34) e no
`event_store` (`actorUserId` já existe; falta o par).

### 3.5 Convites, GUCs e policies (regra C)

**Convites.** Hoje: `membership_invitation` (email, papéis, token SHA-256, 7 dias, só
`admin_ph` cria) e `vendor_invitations` (link por convocatoria). Generalizar o conceito
sem fundir as tabelas de imediato: todo convite declara **escopo + papel/engagement +
capabilities + prazo**, é de uso único, expira, e o aceite exige identidade verificada
compatível (email verificado hoje; telefone/PIN para staff sem email é lacuna FDE,
decisão D5). Quem convida nunca concede papel acima do próprio teto: `admin_ph` não
convida `director`/plataforma; residente convida classe R só para a própria unidade;
consejo convida classe C só com aprovação M36 quando houver gasto. Token cru nunca volta
na resposta HTTP (hoje volta — §5 P1): só por email/canal do convidado.

**GUCs (transaction-local, `set_config(..., true)`, como hoje em `tenant/rls.ts`):**

| GUC | Hoje | Uso |
|---|---|---|
| `app.user_id` | ● | ator real (sempre) |
| `app.coproperty_id` | ● | tenant ativo (só contexto copropiedad/classe C) |
| `app.management_company_id` | ● | administradora do contexto |
| `app.scope_type` | ○ | platform/management/coproperty/unit/engagement — policy sabe o modo |
| `app.engagement_id` | ○ | engagement classe C/R ativo |
| `app.delegation_id` | ○ | delegação sob a qual se age (auditoria + policy) |
| `app.support_session_id` | ○ | break-glass ativo (policy + auditoria) |

**Modos de transação (o coração do isolamento):**

1. **Tenant** (ADM/GOV/OPE/RES/classe C): GUC de copropiedad setado **depois** de o
   guard provar membership/engagement vigente. Policies de tabela: `coproperty_id =
   app.coproperty_id` **e**, nas tabelas de unidade/dinheiro, predicado de papel/unidade
   (§4.1) — hoje só existe a primeira metade.
2. **Unidade/classe R**: **sem** `app.coproperty_id` (ou com ele nulo). Acesso só por
   policies que conferem engagement/delegação ativa para aquela unidade. Se o código
   setar GUC de copropiedad para classe R, o isolamento morre — teste T-03 trava isso.
3. **Administradora agregada**: sem GUC de copropiedad; só views KPI `SECURITY DEFINER`
   estreitas (§3.2). Escrita nunca neste modo.
4. **Plataforma**: GUCs de tenant nulos (hoje: UUID nil em `modules/platform/guard.ts`);
   dado de tenant só com `app.support_session_id` válido e policy correspondente.

**Regra C (decisão do Julio, 2026-12-12 — híbrida):** toda policy nova nasce
`TO gestiaph_app`; varredura das existentes no slot do #634 (~0107). Para este desenho
isso significa, sem exceção: helper `copropertyIsolation` corrigido para gerar
`TO gestiaph_app` (hoje gera `TO public` — cada módulo novo nasce fora da regra);
`FORCE ROW LEVEL SECURITY` em toda tabela de tenant; grants mínimos por tabela para
`gestiaph_app` (sem DELETE onde é append-only); owner (`gestiaph_owner`) só para
migration/seed; papéis especiais (`gestiaph_relay` do outbox) nomeados e fora do caminho
de requisição. GUC é **claim, não prova**: policy crítica confere a existência do vínculo
(`EXISTS membership/engagement/delegation ativo`), como já fazem as policies restritivas
de link ativo em `memberships` (migration 0085) e a leitura por support session (0025).

---

## 4. Isolamento crítico validado, ameaças e testes exigidos

### 4.1 As quatro fronteiras que precisam valer no banco (não só na rota)

| # | Fronteira | Regra | Mecanismo exigido |
|---|---|---|---|
| F1 | Classe R × condomínio | Profissional do residente nunca lê dado do conjunto (cartera alheia, atas internas, PQRS, câmeras, diretório) | Transação sem GUC de copropiedad; policy por engagement+unidade; nenhum `memberships` para classe R |
| F2 | Classe C × unidade | Profissional do conjunto nunca lê dado privado de unidade além do contrato (ex.: abogado de cobrança vê a unidade devedora atribuída, não o diretório) | Capabilities do engagement conferidas em policy nas tabelas de unidade/dinheiro |
| F3 | Administradora × outros condomínios | Só condomínios com link ACTIVE e, para papéis não-director, atribuídos | Guard + views KPI com `EXISTS link ACTIVE`; escrita só em modo tenant |
| F4 | Plataforma × tenant | Sem leitura livre; support session/break-glass com motivo, prazo, escopo e trilha; impersonation proibida | Policy por `platform_support_session_active` (existe) + escopo de módulo + notificação ao tenant |

Hoje F3/F4 têm base real (link ativo 0084/0085; support session 0022/0025/0081, TTL 4h,
motivo obrigatório, append-only). **F1/F2 não existem**: não há classe R, e dentro do
tenant o banco não distingue residente de admin — a separação é só código de rota
(~70 checagens `forbiddenRole` espalhadas pelos handlers). Um bug de rota = vazamento
intra-tenant sem rede de segurança. É a maior dívida de segurança do desenho de dashboards.

**Predicado de unidade/papel em policy (proposta para tabelas sensíveis)** — cartera,
pagos, PQRS, documentos, vídeo, score: além de `coproperty_id = GUC`, a policy confere
`EXISTS (membership ativa do app.user_id com papel em (...)) OR EXISTS (unit_membership
ativa ligando person.user_id à unidade da linha) OR EXISTS (engagement/delegação ativa
com capability)`. Custo: subquery indexada por linha; mitigação: função `STABLE` com
cache por transação e índices em `(user_id, coproperty_id, status)`. Começar pelas
tabelas de dinheiro/PII; tabelas operacionais de baixo risco podem ficar só com GUC +
rota, registradas numa lista explícita revisada (padrão do `no-rls-tables.ts` atual).

### 4.2 Ameaças (STRIDE resumido, foco em vínculo)

| Ameaça | Exemplo concreto | Mitigação neste desenho |
|---|---|---|
| Escalada por convite | `admin_ph` convida a si mesmo como `director` ou papel acima do teto | Teto de convite por papel do convidante; check SQL sem papéis de plataforma em membership |
| Confusão de classe | Abogado classe R usa engagement do cliente para ler cartera do conjunto | F1: sem GUC de tenant; capability ⊆ mandato; teste T-03/T-04 |
| Conflito de interesse | Mesmo abogado classe C e R no mesmo condomínio/caso | Sinalização automática; bloqueio no mesmo caso (D3) |
| Administradora ex-gestora | Link TERMINATED mas memberships antigas seguem válidas | Acesso condicionado a link ACTIVE em toda transação (já no guard; estender a management_membership e engagements classe C via administradora) |
| Residente refém da gestão | Traspaso derruba acesso de residente/consejo | Membership de residente/governo independe de link de gestão (P0-2) |
| IDOR intra-tenant | Residente troca `unit_id` na URL e lê cartera do vizinho | Policy de unidade (§4.1) + teste T-07; ID opaco não é controle |
| Support session abusiva | Operador abre sessão sem chamado e lê PII por 4h | Motivo+ticket, escopo de módulo, notificação ao admin_ph/consejo, compliance lê trilha, TTL menor p/ leitura sensível (D4) |
| Impersonation | Suporte "entra como" residente e paga/vota em nome dele | Proibido: act-as só leitura com dupla identidade; escrita em tenant só break-glass aprovado e auditado como operador |
| Agente IA com escopo herdado demais | Agente do admin lê tudo que o admin lê, sem prazo | Credencial própria, capability ⊆ mandante, prazo, audit com `principalKind=agent` |
| Catálogo público vazando tenant | Vitrine M27/M28 expõe telefone/dado de conjunto | Opt-in, campos publicados explícitos, consentimento habeas data, rate-limit |
| Token de convite vazado | Token volta na resposta e fica em log | Só canal do convidado; hash em repouso (já), uso único, expiração curta p/ papel alto |
| Staff sem email / PIN fraco | Portería compartilha login | Identidade individual com PIN+dispositivo (D5); nunca login compartilhado de portería |

### 4.3 Break-glass e impersonation (operador plataforma)

Estado atual é bom começo: `platform_support_session` (0022) com motivo 10–500 chars,
TTL máximo 4h imposto por check, append-only por trigger, policies de leitura por
sessão ativa nas tabelas de tenant (0025), guarda de inserção no banco (0081),
`platform_compliance` lê a trilha (0031), MFA obrigatório para papel de plataforma
(`modules/platform/guard.ts`). Falta para ser break-glass completo:

1. **Escopo**: sessão declara módulos/tabelas e leitura × escrita. Leitura = support
   session atual. **Escrita em tenant = break-glass**: exige aprovador
   (`platform_breakglass_approver`, pessoa distinta), ticket, janela ≤1h, e toda escrita
   auditada com operador+aprovador+motivo. Sem escrita silenciosa de suporte.
2. **Transparência**: abrir sessão notifica `admin_ph` + presidente do consejo do
   condomínio (M74) e fica visível no M34 do tenant (quem, quando, motivo, o quê leu —
   log de leitura das tabelas sensíveis, não só abertura).
3. **Mascaramento por padrão**: dinheiro individual, documento, telefone e imagem de
   câmera nascem mascarados em support session; desmascarar é ação auditada separada.
4. **Impersonation: proibida** como login-como-usuário. O substituto é *act-as leitura*
   (ver a tela como o papel vê, com banner, sem agir) para reproduzir bug. Qualquer
   ação em nome de residente (pagar, votar, assinar) só pelo próprio residente ou
   delegação registrada — nunca pela plataforma.

### 4.4 Testes cross-tenant / cross-papel exigidos (aceite do desenho)

Estender as suítes existentes (`cross-tenant-probes-g1..g6`, `rls-inventory`,
`membership-scope-rls`, `vendor-portal-rls`, `platform-support-session-ab`) — não criar
suíte paralela. Cada cenário roda em nível de banco (policy) **e** de rota (guard):

| ID | Cenário | Espera |
|---|---|---|
| T-01 | Membership condomínio A lê tabela de tenant com GUC de B | 0 linhas (já coberto; manter) |
| T-02 | Sem GUC / GUC vazio em conexão reutilizada do pool | 0 linhas, sem erro de cast (NULLIF já trata) |
| T-03 | Engagement classe R tenta setar GUC de copropiedad e ler `person`/cartera | 0 linhas; guard recusa contexto tenant p/ classe R |
| T-04 | Classe R lê unidade do cliente com mandato vigente; após revogar/expirar | lê; depois 0 linhas na requisição seguinte |
| T-05 | Classe C (cobrança) lê unidade não atribuída do mesmo condomínio | 0 linhas (F2) |
| T-06 | Mesma pessoa, engagements C e R no mesmo condomínio, sessões separadas | cada sessão vê só seu escopo; conflito sinalizado |
| T-07 | Residente lê/edita registro de outra unidade (IDOR) em M5/M8/M9/M16 | 403/0 linhas em rota e policy |
| T-08 | Portería/staff lê qualquer tabela de dinheiro | 403/0 linhas |
| T-09 | Revisor fiscal tenta escrita financeira | recusado (leitura fiscal é teto) |
| T-10 | Administradora lê KPI de condomínio sem link ACTIVE / não atribuído | ausente do agregado; escrita recusada |
| T-11 | Link TERMINATED: ex-administradora e seus engagements classe C | acesso cai; residente/consejo **mantêm** acesso |
| T-12 | Condomínio autogestionado (sem administradora) opera ponta a ponta | onboarding, convites, cartera, assembleia sem management_company |
| T-13 | `admin_ph` convida papel acima do teto / papel de plataforma | recusado em rota e check SQL |
| T-14 | Convite expirado/reusado/email divergente | recusado sem revelar existência (padrão atual) |
| T-15 | Delegação: apoderado vota; poder expirado/revogado; subdelegação | vota 1×; recusado; recusado salvo regra de jurisdição |
| T-16 | Familiar/autorizado/trabalhador acessa financeiro ou vota | recusado; acesso físico registrado |
| T-17 | Support session expirada/sem motivo/fora de escopo lê tenant | 0 linhas; abertura notifica tenant |
| T-18 | Break-glass escrita sem aprovador ou com aprovador = solicitante | recusado; com aprovador, audit completo |
| T-19 | Plataforma (sales/finance) lê dado de tenant | 403/0 linhas (sem herança entre papéis L0) |
| T-20 | Vendor A lê proposta/contrato do vendor B; proposta selada antes da abertura | 0 linhas; selada invisível (já coberto M43; manter) |
| T-21 | Agente IA excede capability do mandante ou age após prazo | recusado; audit com principal agent |
| T-22 | Catálogo M27/M28 sem opt-in expõe perfil/telefone | ausente; contato só com consentimento |
| T-23 | Troca de contexto (multi-vínculo) sem audit ou com vínculo suspenso | audit gravado; suspenso recusado |
| T-24 | Policy nova fora da regra C (`TO public`) ou tabela de tenant sem FORCE RLS | CI/`rls-inventory` falha (trava do #634) |

---

## 5. Confronto com o estado atual (evidência) e lacunas por severidade

Base de evidência: clone local (migrations até `0100`), auditoria de módulos 2026-12-12.
Re-checar head vivo (0101–0105 já mergeados em outras frentes) antes de executar.

**O que já está certo e deve ser preservado:** identidade única Better Auth com email
verificado e MFA para plataforma; RLS desde a migration 0001 com FORCE RLS, GUC
transaction-local e fail-closed sem contexto; guard que deriva a administradora do link
ACTIVE e não da claim da membership (0085, `tenant/guard.ts:findDbMembership`);
`coproperty_management` com ciclo de vida e escrita só do owner; support session com
TTL/motivo/append-only; proposta selada M43; convite com token hasheado e resposta que
não revela existência; suítes cross-tenant extensas; FKs compostas `(id, coproperty_id)`
impedindo referência cruzada entre tenants.

| # | Sev | Lacuna | Evidência | Dono |
|---|---|---|---|---|
| P0-1 | **P0** | `supervisor_seguridad` existe no catálogo e é exigido p/ destravar porta, mas **não cabe** no check de `memberships` nem de `membership_invitation`: em produção ninguém pode ter o papel | `auth/roles.ts:21`; check em `db/schema.ts:140` (13 papéis, sem supervisor) e `:832`; `access/door-unlock-rules.ts:5` | SEG+DB |
| P0-2 | **P0** | Residente/consejo dependem do vínculo de gestão: `memberships.management_company_id NOT NULL` + guard exige link ACTIVE p/ todos → traspaso/suspensão da administradora derruba o condomínio inteiro; autogestão irrepresentável | `db/schema.ts:122-140`; `tenant/guard.ts:findDbMembership` | DB+SEG |
| P0-3 | **P0** | Sem isolamento por papel/unidade no banco: policy é só `coproperty_id = GUC`; residente dentro do tenant só é contido por código de rota | helper `copropertyIsolation` `db/schema.ts:31-38`; ~70 `forbiddenRole` em handlers | SEG+DB |
| P0-4 | **P0** | Classe R inexistente: nenhum modelo p/ abogado/contador do residente; risco de implementarem como membership (vazamento F1) quando o dashboard pedir | ausência em schema/roles; M27 sem backend (grupo M15–M30) | SEG+SD |
| P0-5 | **P0** | Helper RLS gera `TO public`: 156/160 policies fora da regra C; módulo novo nasce errado até #634 + correção do helper | `db/schema.ts:35`; contagem nas migrations | SEG+DB |
| P1-1 | P1 | Sem vínculo pessoa↔administradora: `director` repetido por condomínio; dashboard agregado ᵐ impossível; atribuição por carteira inexistente | ausência de tabela; `memberships` é o único vínculo | DB |
| P1-2 | P1 | `memberships` sem ciclo de vida (status/prazo/quem concedeu): mandato de consejo e contrato de staff não expiram; revogar = deletar linha e perder trilha | `db/schema.ts:122-135` (só user/coproperty/company/roles) | DB+SEG |
| P1-3 | P1 | `unit_membership` só `copropietario/residente`: familiar, autorizado, trabalhador M72 e arrendatario sem representação | check `db/schema.ts:605` | DB+FDE |
| P1-4 | P1 | Delegação/poder é domínio órfão sem tabela/rota; assembleia sem poder digital persistido | `modules/directorio/proxy-power/domain.ts` (puro, sem I/O) | SD+DB |
| P1-5 | P1 | Convite: só `admin_ph` cria, pode conceder `director`/`admin_ph` (escalada), token cru volta na resposta HTTP | `tenant/invitations.ts:handleCreateInvitation` | SEG |
| P1-6 | P1 | Vendor = 1 login por empresa (`auth_user_id UNIQUE`), sem membros nem engagement; classe C organizacional incompleta | `db/schema.ts:1244-1265` | DB+INT |
| P1-7 | P1 | `access_audit_log` com lista fechada de 11 ações e sem dupla identidade (delegação/agente/break-glass); M34 sem `audit_log` geral persistido | check `db/schema.ts:860`; relatório-mestre P0 M34 | SEG+DB |
| P2-1 | P2 | Dupla fonte do vínculo de gestão: `coproperties.management_company_id NOT NULL` × `coproperty_management` | `db/schema.ts:91-121` × `:676+` | DB |
| P2-2 | P2 | `platform_operator` dentro do check de memberships de tenant (plataforma não é papel de tenant) e leitura de todas as copropiedades por policy permissiva | `db/schema.ts:140`; policy `coproperties_platform_operator_read` | SEG |
| P2-3 | P2 | Support session sem escopo de módulo, sem notificação ao tenant, sem mascaramento, sem log de leitura | migrations 0022/0025; `modules/platform/support-session.ts` (só TTL) | SEG+INT |
| P2-4 | P2 | Agente IA sem credencial própria (`principalKind` existe, fail-closed, mas não há emissão/rotação) | `tenant/types.ts:14-18` | SEG+INT |
| P2-5 | P2 | Staff sem email (PIN/dispositivo) ausente — portería real compartilha login ou fica fora | lacuna FDE relatório-mestre; convite só por email | FDE+SEG |
| P2-6 | P2 | Catálogo público cross-tenant (M27/M28/M30) sem padrão de opt-in/consentimento definido | grupo M15–M30 (M28: "exceção controlada" pendente) | SEG+SD |

## 6. Ordem de construção recomendada

Respeita a fila de migrations (um turno por vez; #514 0106 → #659 → #634 ~0107 já
anunciados) e a regra de que dashboard não antecede a fronteira que ele exibe.

1. **Higiene sem migration / migration pequena:** corrigir check de papéis (P0-1:
   `supervisor_seguridad` dentro, `platform_operator` fora), teto de convite e token
   fora da resposta (P1-5), helper `copropertyIsolation` → `TO gestiaph_app` para
   código novo (P0-5, parte código). Testes T-13/T-14/T-24.
2. **Varredura #634** no slot dela (156 policies → regra C) — antes de criar tabela
   nova de vínculo, para nascer certa.
3. **Desacoplar residente da gestão (P0-2/P2-1):** `management_company_id` nullable em
   memberships, guard só exige link ACTIVE para papéis de gestão/administradora,
   `coproperty_management` como fonte única. Testes T-11/T-12. *É pré-requisito de M31.*
4. **Ciclo de vida de membership + `management_membership`** (P1-1/P1-2) com atribuição
   de condomínios e primeiras views KPI da administradora. Testes T-10/T-23.
   *Destrava o dashboard da administradora.*
5. **Unidade completa + delegação** (P1-3/P1-4): papéis de `unit_membership`, tabela
   `delegation`, dupla identidade no audit. Testes T-15/T-16. *Destrava assembleia com
   poder e dashboard do residente multi-unidade.*
6. **Profissional duas classes** (P0-4/P1-6): `professional_profile`,
   `professional_engagement`, `vendor_member`, modo de transação classe R sem GUC de
   tenant. Testes T-03…T-06/T-20. *Destrava dashboards PRO-C/PRO-R e M27 com backend.*
7. **Policy de papel/unidade nas tabelas sensíveis** (P0-3), começando por dinheiro e
   PII (M8/M9/M13/M35, `person`), com lista explícita do que fica só com GUC+rota.
   Testes T-07/T-08/T-09. *Pode andar em paralelo a 4–6, tabela a tabela.*
8. **Audit geral M34 + break-glass completo** (P1-7/P2-3): `audit_log` append-only,
   escopo/notificação/mascaramento da support session, escrita só com aprovador.
   Testes T-17/T-18/T-19.
9. **Credencial de agente e PIN de staff** (P2-4/P2-5) com M42/M52/M39; padrão de
   catálogo opt-in (P2-6) com M27/M28.

Cada passo: seed demo do vínculo novo (regra do AGENTS.md), matriz §2 atualizada no
mesmo PR se papel/célula mudar, e os testes T-* do passo verdes em banco e rota.

## 7. Decisões só do Julio (com recomendação Segurança C + Banco de Dados C)

| # | Decisão | Recomendação |
|---|---|---|
| D1 | Condomínio autogestionado é caso de primeira classe (sem administradora)? | **Sim.** É realidade de conjuntos pequenos e pré-requisito de traspaso sem refém (P0-2). Custo é uma migration; não fazer custa M31 inteiro |
| D2 | Dashboard da administradora lê agregado via views KPI `SECURITY DEFINER` estreitas, ou policy permissiva multi-condomínio nas tabelas? | **Views estreitas.** Policy permissiva em toda tabela multiplica superfície cross-tenant e quebra F3 em silêncio |
| D3 | Mesma pessoa classe C e R no mesmo condomínio: permitir, sinalizar ou bloquear? | **Permitir com sinalização; bloquear no mesmo caso/processo** (abogado não defende residente contra o conjunto que ele assessora). Bloqueio total inviabiliza cidade pequena |
| D4 | Support session: notificar o tenant sempre, e TTL de leitura sensível menor que 4h? | **Notificar sempre** (admin_ph + presidente) e **1h** para leitura desmascarada; 4h só mascarado. Confiança é feature vendável p/ consejo |
| D5 | Staff/portaría sem email: PIN + dispositivo vinculado, ou exigir email? | **PIN + dispositivo**, identidade individual. Exigir email na portería real = login compartilhado, que é pior |
| D6 | Consejero (não-tesorero) vê mora com nome da unidade ou só agregado? | **Agregado sem nome** por padrão, nome só p/ tesorero/presidente/revisor; configurável por regulamento do condomínio. Mora com nome em dashboard é constrangimento e risco Ley 1581 |
| D7 | Benchmark M75 entre tenants: k-mínimo e opt-in do condomínio? | **Opt-in do condomínio + k≥10** conjuntos por coorte; sem isso, só tendência do próprio tenant |
| D8 | Impersonation de suporte: proibida (act-as leitura) ou permitida com aprovação? | **Proibida.** Act-as leitura + break-glass auditado cobre suporte sem destruir a trilha de quem pagou/votou/assinou |

---

**Assinatura:** Segurança C + Banco de Dados C — frente de dashboards, coordenação Lume.
Entrega local, sem PR. Próximo passo sugerido ao centro: cruzar esta matriz com as
entregas de dashboard por persona (plataforma/administradora/condomínio/residente/
profissionais) e travar qualquer tela que peça acesso acima da célula correspondente.
