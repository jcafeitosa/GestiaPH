# Padrão de especificação de módulo (pronto para desenvolvimento)

Cada arquivo `M<n>-<slug>.md` segue esta estrutura. "Pronto para desenvolvimento" = documentação completa e sem lacuna técnica. Não significa liberação: a liberação de código depende do gate indicado em **Bloqueios**.

Um arquivo por ID: o `modulo:` do frontmatter (ou, sem frontmatter, o prefixo `M<n>-` do nome) é único nesta pasta e igual ao prefixo do nome. Anexo de um módulo usa `M<n>-anexo-<slug>.md` e não ocupa ID novo. `bun run docs:check` falha em ID duplicado ou divergente (`scripts/docs-check.mjs`).

## Estados

| Estado de evidência | Significado |
| --- | --- |
| `real` | Código e testes no repo, com `path:line`. |
| `parcial` | Parte implementada, com `path:line`. |
| `fixture` | Só dados de fixture ou stub; não é produto. |
| `spec-only` | Sem código. |

| Estado de preparação | Critério |
| --- | --- |
| `documentado` | Todas as seções obrigatórias abaixo preenchidas; sem `TBD`; escopo completo do módulo (sem recorte de MVP). |
| `pronto` | `documentado`, debate de 15 papéis registrado na seção 11, e zero decisões pendentes bloqueantes. Só `pronto` é aceito para desenvolvimento por agentes. |
| `bloqueado` | `documentado`, mas com decisão CEO ou asesor legal pendente (listada com dono). |

## Regra de escopo: sistema completo, não MVP

- O GestiaPH é um sistema completo. Nenhum módulo ou funcionalidade é especificado como MVP, primeira fase ou "post-MVP".
- Uma spec só é aceita para desenvolvimento quando está `pronto`. Módulo incompleto ou sem documentação não entra em backlog de agentes.
- Recorte de escopo só existe como decisão `D-<n>` com dono e estado (`pendente CEO` ou `aceita`). Sem `D-<n>`, "fase", "MVP" e "fora de escopo nesta fase" são proibidos.
- Rótulos de fase de fontes antigas (`catalogo-modulos.md`, debates) são citados como fonte, não como limite de escopo.
- Toda funcionalidade nova passa pelo debate com a equipe completa (15 papéis, seção 11) antes de virar spec.

## Seções obrigatórias

1. **Escopo**: entra / não entra, público, épica.
2. **Bloqueios**: gates `G-*` e ADRs que impedem a liberação, com estado e link. O estado que a spec escreve é uma **cópia datada**; o estado vigente de cada gate está em [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md). Se os dois divergirem, vale o registro canônico.
3. **Atores, permissões e matriz de partes**: matriz papel × ação (`✔`, `✖`, `✔ própria unidade`) **e** matriz de partes do ecossistema (princípio de Julio, 2026-12-12): uma linha por parte envolvida com interesses, direitos, deveres e o que vê/decide/paga/contesta. Nenhuma parte é externa ao desenho; spec sem matriz de partes não está `documentado`.
4. **Histórias e regras de negócio**: `US-<n>` (quem, quer, para quê), linha **Aceite:** verificável por `US-<n>` e `RN-<n>` (regra com fonte). Regra jurídica marcada `[PENDENTE-ASESOR]`.
5. **Modelo de dados**: tabelas com colunas (nome, tipo, nulo, PII sim/não), chave de tenant (`coproperty_id` ou `management_company_id`), `country_code` (ISO 3166-1 alpha-2, em toda entidade que carrega regra ou valor de jurisdição), índices, restrições de unicidade e idempotência. Só nomes planejados; evidência de existência com `path:line`.
6. **API**: método, caminho, papel, corpo de entrada, resposta, erros (código HTTP e código de erro), exigência de `Idempotency-Key` quando houver escrita financeira ou de pagamento.
7. **Eventos**: nome do tópico, produtor, consumidores, payload mínimo, entrega (outbox ou MQTT).
8. **Requisitos não funcionais**: retenção, auditoría, fuso (`America/Bogota` na Colômbia; por país no futuro), locale `es-CO` para textos ao usuário, moeda e formatos fiscais por jurisdição, limites de taxa quando houver API pública.
9. **Estado real no repo**: evidência com `path:line`; `fixture` rotulado como fixture.
10. **Testes**: `T-<n>` mapeado a `US-`/`RN-` e ao Aceite da história. Cada teste deve falhar com um defeito plausível de consumidor (isolamento de tenant, idempotência, permissão, valor monetário, limite legal).
11. **Debate e decisões**: debate simulado com a **equipe completa** (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Tabela com uma linha por papel (posição e objeção/condição), tabela `D-<n>` (decisão, fonte, estado: `aceita` / `pendente CEO` / `pendente asesor`) e objeções do Crítico `C-<n>`. Papel sem posição no módulo registra "sem impacto" com motivo. Debates aqui não são decisões do CEO.
12. **Perguntas abertas**: pergunta exata, dono (CEO, asesor, operação, engenharia) e prazo quando existir.
13. **Riscos e dependências** (máximo 5).
14. **Fora de escopo**: itens fora do sistema, sem recorte de fase. Cada recorte cita `D-<n>` com dono e estado.
15. **Backlog**: IDs `<ID>-<n>`, épica, dependência de gate.

## Regras de redação

- Idioma: o arquivo mantém o idioma existente (pt-BR ou es-CO). Identificadores de tabela, rota e evento em inglês.
- Não emitir parecer jurídico. Perguntas exatas vão para o asesor.
- Não usar `TBD`, `a definir` ou `MVP` sem `D-<n>` pendente associado.
- Números de negócio (plazos, porcentajes, franjas horarias) vêm de fonte citada ou ficam `[PENDENTE-ASESOR]`.
- Não repetir valores de segredo.

## Jurisdição (multi-país)

Regra de plataforma: o GestiaPH deve se adequar à legislação de cada país. Fase atual: **Colômbia (`CO`)**. Expansão prevista: **países de América Latina distintos de Brasil** (`BR`, fora do sistema, D-O1). Brasil fica fora do escopo de produto, de dados e de design; nenhuma regra, integração ou campo fiscal brasileiro entra nas specs.

- Regra legal, fiscal, de prazo, de consentimento ou de documento é **dado por jurisdição**, não constante no código. Cada regra carrega `country_code` e fonte.
- Código de domínio não contém `if (country === 'CO')` espalhado: a variação passa por configuração ou tabela de regras por país, com `CO` como única implementação nesta fase.
- Cada spec declara: jurisdição aplicável (`CO`), o que é específico da Colômbia (Ley 675, Ley 2300, DIAN, Wompi COP, `America/Bogota`) e o que seria reaproveitado em outro país.
- Moeda, identificação fiscal, documento de cobrança e autoridade de proteção de dados são variáveis por país; nenhuma spec assume COP ou NIT como universais.
- Dados de residentes de outros países: residência de dados e transferência internacional entram como pergunta de asesor por país antes de cada expansão. Estado: `[PENDENTE-ASESOR]`.
- Expansão para país novo exige ADR própria e revisão de gates legais do país. Não é liberação automática.
- Arquitetura de referência (núcleo neutro, pacote de país, adaptadores por capacidade, pagamentos, fiscal, documento, banco): [docs/architecture/multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md). Países além de `CO` entram por pacote e adaptador, nunca por ramo no núcleo.
- **M64** Barramento e registro de agentes (spec-only, bloqueado): [M64-barramento-agentes.md](M64-barramento-agentes.md). Estende M42; sem código.

## Registro canônico de módulos e fronteiras (System Designer C, 2026-12-12)

**Decisão de coordenação com a publicação da auditoria de módulos:**
este registro responde *onde cada módulo mora* (spec × API × contrato ×
web). Estado/completude por módulo é do [índice único de módulos](../../modulos/README.md)
(publicação da auditoria 2026-12) — **não duplicar tabela de estado aqui**.
Quem cria módulo novo registra a fronteira aqui e o estado lá, no mesmo PR.

### Taxonomias reconciliadas (conferido 2026-12-12)

| Camada | Contagem | Onde |
| --- | --- | --- |
| Specs de módulo | 66 IDs com spec (67 arquivos; M1 tem 2: diretório e anexo de alta) (M1–M65 + M72–M74 + M76–M79, sem M41 e sem M54–M58; M52 tem 1 arquivo) | `docs/specs/modulos/M*.md` |
| Propostas | 13 (M54–M58, M66–M71, M75×2) | `docs/specs/propostas/` |
| Docs de produto `modulo-*` | 59 | `docs/product/` — fusão nas specs em lotes (SD3..5), não é fonte de estado |
| Módulos API | 29 pastas | `apps/api/src/modules/` |
| Contratos | 28 arquivos | `packages/contracts/src/` |
| Features web | 15 | `apps/web/src/features/` |

Lacunas de numeração: **M41 não existe** (número aposentado, não reutilizar);
M54–M58 e M66–M75 vivem como proposta até debate/`pronto`; M72–M74 ganharam spec na publicação da auditoria 2026-12 (M74 é o gargalo) e M76–M79 na verificação de specs de 2026-12-12. Catálogo vigente: M1–M79 sem M41 = 78 módulos; próximo ID livre M80.

### Specs vigentes

| Módulo | Spec |
| --- | --- |
| M1 | [M1-directorio.md](M1-directorio.md) |
| M2 | [M2-acceso-roles.md](M2-acceso-roles.md) |
| M3 | [M3-porteria.md](M3-porteria.md) |
| M4 | [M4-paqueteria.md](M4-paqueteria.md) |
| M5 | [M5-pqrs.md](M5-pqrs.md) |
| M6 | [M6-comunicaciones.md](M6-comunicaciones.md) |
| M7 | [M7-reservas.md](M7-reservas.md) |
| M8 | [M8-cartera.md](M8-cartera.md) |
| M9 | [M9-pagos-en-linea.md](M9-pagos-en-linea.md) |
| M10 | [M10-asambleas.md](M10-asambleas.md) |
| M11 | [M11-mantenimiento.md](M11-mantenimiento.md) |
| M12 | [M12-iot-mqtt.md](M12-iot-mqtt.md) |
| M13 | [M13-fiscal-contabilidad.md](M13-fiscal-contabilidad.md) |
| M14 | [M14-dashboards.md](M14-dashboards.md) |
| M15 | [M15-citofonia-voip.md](M15-citofonia-voip.md) |
| M16 | [M16-documentos-contratos.md](M16-documentos-contratos.md) |
| M17 | [M17-encuestas.md](M17-encuestas.md) |
| M18 | [M18-mudanzas-censos.md](M18-mudanzas-censos.md) |
| M19 | [M19-ia-canales.md](M19-ia-canales.md) |
| M20 | [M20-medios-indoor.md](M20-medios-indoor.md) |
| M21 | [M21-seguridad-conjunto.md](M21-seguridad-conjunto.md) |
| M22 | [M22-gestion-juridica.md](M22-gestion-juridica.md) |
| M23 | [M23-patrimonio.md](M23-patrimonio.md) |
| M24 | [M24-proveedores.md](M24-proveedores.md) |
| M25 | [M25-convivencia.md](M25-convivencia.md) |
| M26 | [M26-seguros.md](M26-seguros.md) |
| M27 | [M27-vitrine.md](M27-vitrine.md) |
| M28 | [M28-directorio-administradoras.md](M28-directorio-administradoras.md) |
| M29 | [M29-ads.md](M29-ads.md) |
| M30 | [M30-parceiros.md](M30-parceiros.md) |
| M31 | [M31-cambio-administradora.md](M31-cambio-administradora.md) |
| M32 | [M32-rendicion-licitaciones.md](M32-rendicion-licitaciones.md) |
| M33 | [M33-sac.md](M33-sac.md) |
| M34 | [M34-compliance.md](M34-compliance.md) |
| M35 | [M35-finanzas-conciliacion.md](M35-finanzas-conciliacion.md) |
| M36 | [M36-firma-aprobaciones.md](M36-firma-aprobaciones.md) |
| M37 | [M37-observabilidad.md](M37-observabilidad.md) |
| M38 | [M38-google-workspace.md](M38-google-workspace.md) |
| M39 | [M39-asistencia.md](M39-asistencia.md) |
| M40 | [M40-escritorio.md](M40-escritorio.md) |
| M42 | [M42-agent-os.md](M42-agent-os.md) |
| M43 | [M43-portal-proveedor.md](M43-portal-proveedor.md) |
| M44 | [M44-calendario-obligaciones.md](M44-calendario-obligaciones.md) |
| M45 | [M45-tesoreria-consejo.md](M45-tesoreria-consejo.md) |
| M46 | [M46-secretaria-asamblea.md](M46-secretaria-asamblea.md) |
| M47 | [M47-erp-siigo-helisa.md](M47-erp-siigo-helisa.md) |
| M48 | [M48-ocr-facturas.md](M48-ocr-facturas.md) |
| M49 | [M49-concesiones-autoservicio.md](M49-concesiones-autoservicio.md) |
| M50 | [M50-infraestructura-energia-telecom.md](M50-infraestructura-energia-telecom.md) |
| M51 | [M51-locacion-espacios-ociosos.md](M51-locacion-espacios-ociosos.md) |
| M52 | [M52-equipo-operativo.md](M52-equipo-operativo.md) |
| M53 | [M53-anti-fraude.md](M53-anti-fraude.md) |
| M59 | [M59-administracion-clientes-l0.md](M59-administracion-clientes-l0.md) |
| M60 | [M60-facturacion-saas-l0.md](M60-facturacion-saas-l0.md) |
| M61 | [M61-ventas-crm-l0.md](M61-ventas-crm-l0.md) |
| M62 | [M62-onboarding-clientes-l0.md](M62-onboarding-clientes-l0.md) |
| M63 | [M63-operaciones-plataforma-l0.md](M63-operaciones-plataforma-l0.md) |
| M64 | [M64-barramento-agentes.md](M64-barramento-agentes.md) |
| M65 | [M65-comunicacion-tiempo-real-livekit.md](M65-comunicacion-tiempo-real-livekit.md) |
| M54–M58, M66–M71, M75 | propostas em [../propostas/README.md](../propostas/README.md) (estado no índice único) |
| M72 | [M72-trabajadores-por-unidad.md](M72-trabajadores-por-unidad.md) |
| M73 | [M73-eventos-dominio.md](M73-eventos-dominio.md) |
| M74 | [M74-notificaciones.md](M74-notificaciones.md) |
| M76 | [M76-sg-sst.md](M76-sg-sst.md) |
| M77 | [M77-cumplimiento-registral.md](M77-cumplimiento-registral.md) |
| M78 | [M78-gestion-ambiental.md](M78-gestion-ambiental.md) |
| M79 | [M79-ocupacion-vinculos.md](M79-ocupacion-vinculos.md) |

### Fronteiras de código (inventário, não mapa 1:1)

- API `apps/api/src/modules/`: `approvals-signature`, `assembly`, `attendance`, `audit-trail`, `cartera`, `catalog`, `communications`, `conciliacion`, `council`, `directorio`, `documents`, `domain`, `finance`, `fiscal`, `fraud`, `governance`, `intranet`, `obligations`, `oncall`, `operations`, `pagos`, `platform`, `polls`, `procurement`, `proveedores`, `spatial`, `tesoreria`, `wifi`, `workforce`.
  Nem todo módulo M tem pasta própria e nem toda pasta é um M
  (ex.: `council`/`governance` servem M14/M32/M36; `platform` serve
  M59–M63). Fronteira de código nova se registra aqui no PR que a cria.
- Contratos `packages/contracts/src/`: `access.ts`, `agents.ts`, `attendance.ts`, `calls.ts`, `communications.ts`, `council.ts`, `directorio.ts`, `documents.ts`, `edge.ts`, `errors.ts`, `finance.ts`, `fraud.ts`, `governance.ts`, `intranet.ts`, `operations.ts`, `platform-ops.ts`, `platform-sales.ts`, `polls.ts`, `procurement.ts`, `push.ts`, `reservations.ts`, `security.ts`, `session.ts`, `staff.ts`, `tenant.ts`, `vitrine.ts`, `wifi-nas.ts`, `workforce.ts`.
- Web `apps/web/src/features/`: `administracion`, `agentes`, `auth`, `consejo`, `cuenta`, `directorio`, `documentos`, `inicio`, `intercom`, `intranet`, `not-found`, `plataforma`, `porteria`, `proveedor`, `residente`.
  Feature é por persona/shell, não por módulo M.

### Regra de idioma por camada

- Pastas de engenharia: nome em inglês ou pt-BR já existente
  (`engineering/`, `specs/`, `ops/`); **nenhuma pasta nova em pt-BR**.
- Cliente/implantação: es-CO (`cliente/`, `implantacion/`, `demo/`).
- Renomear pasta existente só junto do move dela, com reescrita de links
  e contagem antes/depois (ver arquivamento SD2).
- Conteúdo: engenharia pt-BR, produto/cliente es-CO, código/commits
  inglês (AGENTS.md).
