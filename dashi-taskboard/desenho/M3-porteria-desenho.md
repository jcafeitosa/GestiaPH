Âncora: c188989a4 (main, data 2026-12-17)

Desenho de sistema do módulo M3 (Portaria e acesso). Fonte de verdade: commit c188989a4, lido só com `git show` e `git grep` nesse commit. Toda citação segue o formato `c188989a4:caminho:linha`. Testes não foram executados nesta análise. Nenhum arquivo fora deste desenho foi escrito.

## 1. Fluxo

```mermaid
flowchart LR
  A["Entrada HTTP POST /v1/porteria/visits - c188989a4:apps/api/src/app.ts:835"] --> B["Gate de papel portaria ou admin_ph - c188989a4:apps/api/src/modules/operations/handlers.ts:1276"]
  B -->|"papel negado"| X["403 forbiddenRole - c188989a4:apps/api/src/modules/operations/handlers.ts:1277"]
  B -->|"papel permitido"| C["Regras puras de janela, motivo e documento - c188989a4:apps/api/src/modules/operations/visitor-policy.ts:152"]
  C --> D["Persistência dentro de withTenantContext - c188989a4:apps/api/src/modules/operations/porteria-store.ts:121"]
  D --> E["visitor_log, visits e visit_events com RLS FORCE e bitácora append-only - c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:140"]
  E --> F["Consulta de abertas GET /v1/porteria/visits/open - c188989a4:apps/api/src/openapi/catalog.ts:1581"]
  F --> G["Check-out POST /v1/porteria/visits/:id/check-out - c188989a4:apps/api/src/openapi/catalog.ts:1588"]
  E -.->|"LACUNA: nenhum evento ADR-034 para visitas - c188989a4:apps/api/src/modules/operations/porteria-store.ts:160"| H["Event store M73 sem fatos de visita"]
  E -.->|"LACUNA: sem registro SAC das exceções D21 - c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:26"| I["SAC M33"]
  J["Desbloqueio POST /v1/access/doors/:id/unlock - c188989a4:apps/api/src/app.ts:756"] --> K["Gate supervisor_seguridad - c188989a4:apps/api/src/access/door-unlock-handlers.ts:48"]
  K --> L["Evento access.door_command.requested.v1 gravado - c188989a4:apps/api/src/access/door-unlock-handlers.ts:76"]
  L -.->|"LACUNA: sem publicação MQTT nesta PR - c188989a4:apps/api/src/access/door-unlock-rules.ts:2"| M["Broker MQTT com allow_anonymous false - c188989a4:infra/mqtt/mosquitto.conf:19"]
```

Leitura do fluxo: o caminho de visitas está implementado de ponta a ponta no servidor, com RLS. O caminho de desbloqueio grava o comando mas não chega à porta. Três ligações com outros módulos estão sem código.

## 2. Integrações

| Módulo vizinho | Direção | Evento ADR-034 | Estado no código em c188989a4 |
|---|---|---|---|
| M1 directorio (unidade e FK) | M1 para M3 | não aplicável, é dado | PRESENTE. Chave `visits_unit_fk` em c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:46 e `visitor_log_unit_fk` em c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:107. |
| M2 acceso y roles (memberships e papéis) | M2 para M3 | não aplicável | PRESENTE. CHECK de roles em c188989a4:apps/api/src/db/schema.ts:148 e c188989a4:apps/api/src/db/schema.ts:149. Gate em c188989a4:apps/api/src/modules/operations/visitor-policy.ts:250. Ver L-02 para o papel supervisor. |
| M12 IoT/MQTT (comando de porta) | M3 para M12 | `access.door_command.requested.v1`, segue a convenção de c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:25 | PARCIAL. Evento gravado em c188989a4:apps/api/src/access/door-unlock-handlers.ts:76. LACUNA de publicação MQTT, ver c188989a4:apps/api/src/access/door-unlock-rules.ts:2 e c188989a4:apps/api/src/access/door-unlock-rules.ts:3. Broker presente em c188989a4:infra/mqtt/mosquitto.conf:19 e c188989a4:infra/mqtt/mosquitto.conf:21. |
| M73 eventos de domínio (ADR-034) | M3 para M73 | obrigatório para visit.*, nomes a definir | LACUNA para visitas. Gravação em c188989a4:apps/api/src/modules/operations/porteria-store.ts:160, c188989a4:apps/api/src/modules/operations/porteria-store.ts:240, c188989a4:apps/api/src/modules/operations/porteria-store.ts:261 e c188989a4:apps/api/src/modules/operations/porteria-store.ts:458 sem `appendEvent`. ADR-034 está `proposed` em c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:3. |
| M33 SAC (exceções de portaria, D21) | M3 para M33 | não aplicável, é registro SAC | LACUNA. A decisão em c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:26 manda registrar exceções de portaria no SAC, com gate G-SAC. Nenhuma chamada a SAC no código de visitas: a faixa que vai de c188989a4:apps/api/src/modules/operations/handlers.ts:1270 até o fim do arquivo, c188989a4:apps/api/src/modules/operations/handlers.ts:1597, não tem referência. |
| M8 cartera e M13 fiscal | M3 para M8 e M13 | não aplicável | LACUNA. A spec declara consumo em c188989a4:docs/specs/modulos/M3-porteria.md:84 e c188989a4:docs/specs/modulos/M3-porteria.md:85. Busca por visitor_log e visits nos módulos finance, fiscal, cartera, billing, analytics e attendance não retorna nada. Donos no índice: c188989a4:docs/modulos/README.md:57 e c188989a4:docs/modulos/README.md:62. |
| M35 finanzas e conciliação | M3 para M35 | não aplicável | LACUNA, mesma razão. A spec declara em c188989a4:docs/specs/modulos/M3-porteria.md:86. Dono no índice: c188989a4:docs/modulos/README.md:96. |
| M39 (asistencia) | M2 e M3 para M39 | não aplicável | Dependência do papel supervisor. Uso em c188989a4:apps/api/src/modules/attendance/handlers.ts:41 e c188989a4:apps/api/src/modules/attendance/handlers.ts:43. A spec chama M39 de "analitica-reportes" em c188989a4:docs/specs/modulos/M3-porteria.md:87, mas o índice diz "Control de asistencia" em c188989a4:docs/modulos/README.md:100. |
| Papel supervisor_seguridad em livekit | M2 para M12 | não aplicável | Uso em c188989a4:apps/api/src/livekit/rooms.ts:83. Depende de L-02. |
| Retenção e auditoria (M34) | M3 para M34 | não aplicável | PRESENTE. `visitor_log` está na lista de categorias em c188989a4:apps/api/src/db/schema.ts:833. |
| País (CO) | M3 consome country pack | não aplicável | PRESENTE. Tipos de documento CO em c188989a4:country_packs/CO/document_types.json:5 (CC), c188989a4:country_packs/CO/document_types.json:13 (NIT) e c188989a4:country_packs/CO/document_types.json:21 (CE). Tipos MX em c188989a4:country_packs/MX/document_types.json:5 (RFC) e c188989a4:country_packs/MX/document_types.json:13 (CURP). Observação, sem lacuna: o cabeçalho de c188989a4:country_packs/MX/README.md:1 ainda diz "Country Pack: Colombia (CO)", cópia não ajustada. |

Observação: as rotas de visitas em c188989a4:apps/api/src/app.ts:832 a c188989a4:apps/api/src/app.ts:841 não usam `runInRequestTx`, ao contrário de c188989a4:apps/api/src/app.ts:756. Não é lacuna de isolamento: as funções de persistência usam `withTenantContext` (c188989a4:apps/api/src/modules/operations/porteria-store.ts:2 e c188989a4:apps/api/src/modules/operations/porteria-store.ts:121).

## 3. Inventário de rotas

A spec M3 em c188989a4 não declara nenhuma rota `/v1`: `git show` do arquivo de spec no commit c188989a4, com `grep '/v1'`, sai com rc=1 e sem linhas. O inventário abaixo cruza o catálogo do commit (apps/api/src/openapi/catalog.ts, lido com git show) com os requisitos da spec. Chaves no formato exato do catálogo.

| Rota (chave exata) | Estado | Evidência |
|---|---|---|
| `GET /v1/porteria/visitors` | PRESENTE no código, não declarada na spec | c188989a4:apps/api/src/openapi/catalog.ts:1471; rota em c188989a4:apps/api/src/app.ts:832; handler em c188989a4:apps/api/src/modules/operations/handlers.ts:1270 |
| `POST /v1/porteria/visits` | PRESENTE no código, não declarada na spec | c188989a4:apps/api/src/openapi/catalog.ts:1572; rota em c188989a4:apps/api/src/app.ts:835; handler em c188989a4:apps/api/src/modules/operations/handlers.ts:1305 |
| `GET /v1/porteria/visits/open` | PRESENTE no código, não declarada na spec | c188989a4:apps/api/src/openapi/catalog.ts:1581; rota em c188989a4:apps/api/src/app.ts:838; handler em c188989a4:apps/api/src/modules/operations/handlers.ts:1590 |
| `POST /v1/porteria/visits/:id/check-out` | PRESENTE no código, não declarada na spec | c188989a4:apps/api/src/openapi/catalog.ts:1588; rota em c188989a4:apps/api/src/app.ts:841; handler em c188989a4:apps/api/src/modules/operations/handlers.ts:1549 |
| `POST /v1/access/doors/:id/unlock` (M12, usada pelo M3) | PRESENTE no código, não declarada na spec | c188989a4:apps/api/src/openapi/catalog.ts:1186; rota em c188989a4:apps/api/src/app.ts:756; handler em c188989a4:apps/api/src/access/door-unlock-handlers.ts:44 |
| `POST /v1/porteria/visits/:id/revoke` | AUSENTE | Exigida pelo requisito "revogar autorizaciones" em c188989a4:docs/specs/modulos/M3-porteria.md:74 e c188989a4:docs/specs/modulos/M3-porteria.md:77. Chave ausente no catálogo (grep sem resultado, rc=1). |
| Rota de edição de visitante (nome a definir, ex. `PATCH /v1/porteria/visitors/:id`) | AUSENTE | Exigida por "crear/editar visitantes" em c188989a4:docs/specs/modulos/M3-porteria.md:77. Nenhuma chave `PATCH /v1/porteria` no catálogo. |
| `GET /v1/units/export` | AUSENTE, retirada do escopo de M3 | Sem chave no catálogo (grep sem resultado, rc=1), sem menção nos documentos do commit (git grep sem resultado, rc=1) e sem menção na spec M3. Não é rota de M3. |

Ponto de atenção: o estado "revoked" e o tipo de evento `revoked` existem em c188989a4:apps/api/src/modules/operations/visitor-policy.ts:29 e c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:69. Falta só a rota.

## 4. Lacunas

Legenda de donos, definida no próprio commit. O commit nomeia papéis, não pessoas.
- SD-C (System Design, nível C): c188989a4:docs/time/README.md:16. Assinatura do C em c188989a4:docs/time/README.md:35. Dono declarado da spec: c188989a4:docs/specs/modulos/M3-porteria.md:5 e c188989a4:docs/specs/modulos/M3-porteria.md:9.
- ARQ-C (Arquiteto, nível C): c188989a4:docs/time/README.md:17.
- DB-C (Banco de dados, nível C): c188989a4:docs/time/README.md:19.
- SEG-C (Segurança, nível C): c188989a4:docs/time/README.md:20.
- INT-C (Integrações/API, nível C): c188989a4:docs/time/README.md:21.
- Julio (decisor de produto e de risco jurídico): c188989a4:docs/time/README.md:9, c188989a4:docs/time/README.md:39 e c188989a4:docs/time/README.md:47.
- Códigos SD, ARQ, DB, SEG, INT são os times do índice: c188989a4:docs/modulos/README.md:41 e c188989a4:docs/modulos/README.md:42.

### Verificação das premissas do pedido

- Premissa 1 (M1 com 171 linhas e L-01 commitada): 171 linhas CONFIRMADAS, com rodapé em c188989a4:docs/specs/modulos/M1-directorio.md:171. A regressão L-01 citada no pedido não foi reproduzida: `git grep 'L-01'` nos documentos do commit c188989a4 não acha nenhuma definição de regressão. Os IDs L-01 a L-11 deste desenho são próprios e não reproduzem essa numeração. Este desenho não depende da regressão.
- Premissa 2 (M2 com 126 linhas, "truncada"): 126 linhas CONFIRMADAS, com rodapé em c188989a4:docs/specs/modulos/M2-acceso-roles.md:126. Correção: o arquivo não está cortado no fim, está incompleto. Cabeçalhos presentes em c188989a4:docs/specs/modulos/M2-acceso-roles.md:33, c188989a4:docs/specs/modulos/M2-acceso-roles.md:71, c188989a4:docs/specs/modulos/M2-acceso-roles.md:81, c188989a4:docs/specs/modulos/M2-acceso-roles.md:94, c188989a4:docs/specs/modulos/M2-acceso-roles.md:101 e c188989a4:docs/specs/modulos/M2-acceso-roles.md:107. Faltam §6 e §8 a §15 do padrão em c188989a4:docs/templates/modulo-spec.md:27 a c188989a4:docs/templates/modulo-spec.md:182.
- Premissa 3 (constraint omite seis papéis): a omissão é literal e CONFIRMADA em c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81, que é a única migration que define `memberships_roles_check`. Correção: só `supervisor_seguridad` é lacuna de M3, porque tem escopo coproperty em c188989a4:apps/api/src/auth/roles.ts:105. Os cinco papéis de plataforma (`platform_support`, `platform_finance`, `platform_compliance`, `platform_sales`, `support_break_glass`) têm tabela própria `platform_role_grant` com CHECK em c188989a4:apps/api/src/db/schema.ts:63, e escopo platform em c188989a4:apps/api/src/auth/roles.ts:91 a c188989a4:apps/api/src/auth/roles.ts:95. A ausência deles em memberships é desenho, não defeito.
- Premissa 4 (`GET /v1/units/export` não existe): CONFIRMADA. Ver §3.
- Não verificado: números de suíte "455 pass, 0 fail, 7 skip" da spec, em c188989a4:docs/specs/modulos/M3-porteria.md:98. Não há execução de testes nesta análise.

### Lacunas

| ID | Severidade | Evidência | Dono | PR |
|---|---|---|---|---|
| L-01 | ALTA | Spec não segue o padrão. Cobre só §1 a §5 e tem um §4 repetido em c188989a4:docs/specs/modulos/M3-porteria.md:93 e c188989a4:docs/specs/modulos/M3-porteria.md:106. Faltam §6 a §15 do padrão em c188989a4:docs/templates/modulo-spec.md:27 a c188989a4:docs/templates/modulo-spec.md:182. Sem RN nem AC. Artefato `20|` em c188989a4:docs/specs/modulos/M3-porteria.md:18 e texto em italiano em c188989a4:docs/specs/modulos/M3-porteria.md:78. A marca "auditado, 100%" em c188989a4:docs/specs/modulos/M3-porteria.md:4 e c188989a4:docs/specs/modulos/M3-porteria.md:17 não bate com o conteúdo. O índice diz parcial, 20%, defasada: c188989a4:docs/modulos/README.md:52. | SD-C | PR-1 |
| L-02 | ALTA | Papel `supervisor_seguridad` fora do CHECK de memberships: c188989a4:apps/api/src/db/schema.ts:148 e c188989a4:apps/api/db/migrations/0008_hardening_indexes.sql:81. A rota de desbloqueio exige o papel: c188989a4:apps/api/src/access/door-unlock-rules.ts:5 e c188989a4:apps/api/src/access/door-unlock-handlers.ts:48. O teste de 201 usa o dev store, que diz "no DB membership yet": c188989a4:apps/api/src/tenant/dev-store.ts:17 e c188989a4:apps/api/src/tenant/dev-store.ts:86. Efeito: nenhuma membership real aceita o papel. Afeta M12 e M39 (c188989a4:apps/api/src/modules/attendance/handlers.ts:41) e livekit (c188989a4:apps/api/src/livekit/rooms.ts:83). | DB-C, com aprovação de SEG-C | PR-2 e PR-3 |
| L-03 | ALTA | Desbloqueio sem publicação MQTT. O evento é gravado em c188989a4:apps/api/src/access/door-unlock-handlers.ts:76, mas a publicação `gestiaph/{coproperty_id}/command/...` fica para PR posterior: c188989a4:apps/api/src/access/door-unlock-rules.ts:2 e c188989a4:apps/api/src/access/door-unlock-rules.ts:3. Broker já está restrito em c188989a4:infra/mqtt/mosquitto.conf:19 e c188989a4:infra/mqtt/mosquitto.conf:21. Efeito: a porta não abre. | INT-C; M12 é SD no índice, c188989a4:docs/modulos/README.md:61 | PR-4 |
| L-04 | MÉDIA | Visitas sem evento de domínio. Gravação sem `appendEvent` em c188989a4:apps/api/src/modules/operations/porteria-store.ts:160, c188989a4:apps/api/src/modules/operations/porteria-store.ts:240, c188989a4:apps/api/src/modules/operations/porteria-store.ts:261 e c188989a4:apps/api/src/modules/operations/porteria-store.ts:458. ADR-034 está `proposed`: c188989a4:docs/architecture/adr/README.md:39. M73 é de ARQ: c188989a4:docs/modulos/README.md:146. Nenhum módulo de domínio emite evento: c188989a4:docs/architecture/adr/ADR-035-analytics-vision-360.md:15. | ARQ-C | PR-5 |
| L-05 | ALTA | Revogação e edição sem rota. A spec exige "revogar autorizaciones" e "crear/editar visitantes": c188989a4:docs/specs/modulos/M3-porteria.md:74, c188989a4:docs/specs/modulos/M3-porteria.md:77. O catálogo só tem as quatro chaves de porteria, em c188989a4:apps/api/src/openapi/catalog.ts:1471, c188989a4:apps/api/src/openapi/catalog.ts:1572, c188989a4:apps/api/src/openapi/catalog.ts:1581 e c188989a4:apps/api/src/openapi/catalog.ts:1588. O teste de revogação cobre só a regra pura: c188989a4:apps/api/src/modules/operations/visitor-policy.test.ts:85. | INT-C (rotas); SD-C (contrato na spec) | PR-6 |
| L-06 | MÉDIA | Papel vigilancia divergente. A spec dá a vigilancia o direito de criar e editar visitantes: c188989a4:docs/specs/modulos/M3-porteria.md:78. O código exclui: c188989a4:apps/api/src/modules/operations/visitor-policy.ts:249 e c188989a4:apps/api/src/modules/operations/visitor-policy.ts:250, com o teste de 403 em c188989a4:apps/api/src/modules/operations/visitor-routes.test.ts:38. A decisão está em aberto (Q-11). | Julio decide; SD-C registra | PR-7 |
| L-07 | ALTA | Revisão jurídica pendente. O desenho de documento e retenção está marcado como provisório: c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:3 ("[RESOLVIDO-PROVISORIO, revisao juridica pendente]") e c188989a4:docs/seguranca/revisao-privacidade-m3-porteria.md:12. Os números de artigo estão "a confirmar" na mesma fonte. A retenção de 90 dias é proposta, não prazo legal: c188989a4:docs/seguranca/revisao-privacidade-m3-porteria.md:32. Risco jurídico deve ser sinalizado, não executado: c188989a4:docs/time/README.md:39. | Julio | PR-7 (gate G-JUR antes de GO de produção) |
| L-08 | MÉDIA | CHECK de documento aceita só `CC`: c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:109. A spec diz CC, NIT e CE em c188989a4:docs/specs/modulos/M3-porteria.md:43, e o pacote CO define os três em c188989a4:country_packs/CO/document_types.json:5, c188989a4:country_packs/CO/document_types.json:13 e c188989a4:country_packs/CO/document_types.json:21. A spec marca M3-1 como Concluído em c188989a4:docs/specs/modulos/M3-porteria.md:112. | DB-C; depende de L-07 | PR-7 |
| L-09 | MÉDIA | Consumidores declarados sem código: M8, M13 e M35 (c188989a4:docs/specs/modulos/M3-porteria.md:84, c188989a4:docs/specs/modulos/M3-porteria.md:85, c188989a4:docs/specs/modulos/M3-porteria.md:86). Nenhum código de consumo em c188989a4. Divergência do M39, descrita em §2. | SD-C corrige a spec; donos de consumo: SD para M8 e M13 (c188989a4:docs/modulos/README.md:57 e c188989a4:docs/modulos/README.md:62), SEG para M35 (c188989a4:docs/modulos/README.md:96) | PR-1 (spec) e PR-9 (consumo) |
| L-10 | MÉDIA | Rastreabilidade quebrada. O código cita RN-1, RN-2, RN-4, RN-6, US-3, T-3, T-4, Q-11 e RF-149, que a spec em c188989a4 não define: c188989a4:apps/api/src/modules/operations/visitor-routes.test.ts:45, c188989a4:apps/api/src/modules/operations/visitor-policy.test.ts:28, c188989a4:apps/api/src/modules/operations/visitor-policy.test.ts:67, c188989a4:apps/api/src/modules/operations/visitor-log-tenant.test.ts:49, c188989a4:apps/api/src/modules/operations/visitor-walkin.test.ts:110. A spec tem só "T-1 through T-10", sem definição: c188989a4:docs/specs/modulos/M3-porteria.md:95. | SD-C | PR-1 |
| L-11 | MÉDIA | Exceções de portaria sem registro SAC (D21 exige). Gate G-SAC antes de prometer validade: c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:26. Código sem chamada: ver §2. SAC é de SEG no índice: c188989a4:docs/modulos/README.md:94. | SEG-C (M33) com SD-C (M3) | PR-8 |

### Gates bloqueantes

- G-JUR: revisão jurídica de documento e retenção (L-07). Bloqueia GO de produção.
- G-SAC: registro das exceções de portaria no SAC antes de prometer validade (c188989a4:docs/desenhos/2026-12/blueprint/07-decisoes.md:26).
- Decisão Q-11 sobre vigilancia (L-06).
- G-TENANT está marcado como cumprido em c188989a4:docs/specs/modulos/M3-porteria.md:23. Não bloqueia.

### Ordem de PRs

Cada PR tem dono e fecha lacunas. Nenhum módulo é entregue cortado: o conjunto inteiro é a entrega de M3.
1. PR-1 (SD-C): reescrever a spec no padrão de 15 seções, com RN, AC e T-n definidos, rotas declaradas, M39 corrigido, texto em espanhol consistente e marca de auditoria retirada até o fechamento. Fecha L-01, L-09 (spec) e L-10.
2. PR-2 (DB-C): migration que inclui `supervisor_seguridad` em `memberships_roles_check`, com teste de constraint. Fecha parte de L-02.
3. PR-3 (DB-C, aprovação SEG-C): caminho real de membership para o supervisor, sem depender do dev store, e teste de desbloqueio com banco. Fecha L-02. Depende de PR-2.
4. PR-4 (INT-C): publicação MQTT a partir do evento gravado, com teste de ACL por coproperty. Fecha L-03. Depende de PR-3.
5. PR-5 (ARQ-C): ADR-034 aceito e catálogo de eventos `visit.*`, com nome e payload no mesmo PR (c188989a4:docs/architecture/adr/ADR-034-eventos-dominio-catalogo.md:43), emitidos na mesma transação de persistência. Fecha L-04.
6. PR-6 (INT-C): rotas de revogação e de edição de visitante, com RLS e teste cross-tenant. Fecha L-05.
7. PR-7 (Julio decide; DB-C executa): gates G-JUR e Q-11, e alinhamento do CHECK de documento. Fecha L-06, L-07 e L-08.
8. PR-8 (SEG-C, com SD-C): registro SAC das exceções de portaria. Fecha L-11.
9. PR-9 (donos de M8, M13, M35 e M39): consumo dos eventos de visita pelos módulos consumidores. Fecha L-09 (consumo). É dependência entregue pelos donos, não escopo cortado de M3.

### Riscos

- R1, isolamento: RLS com FORCE em c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:127, c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:129, c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:131 e c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:134, com policies para `gestiaph_app` em c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:135 a c188989a4:apps/api/db/migrations/0124_porteria_visits.sql:137. Risco residual baixo. Testes em c188989a4:apps/api/src/modules/operations/visits-db.test.ts:284 e c188989a4:apps/api/src/modules/operations/visitor-log-tenant.test.ts:63, com skip sem `DB_TESTS`.
- R2, dados pessoais: documento cifrado, blind index e canário (c188989a4:apps/api/src/modules/operations/visitor-privacy-db-canary.test.ts:42). Risco jurídico em L-07.
- R3, desbloqueio inoperante: L-02 e L-03.
- R4, spec divergente do código: L-01 e L-10. Enquanto a spec estiver como "auditado 100%", o desenho pode ser lido como entregue.

## 5. Testes

Os T-1 a T-10 da spec não estão definidos em c188989a4 (c188989a4:docs/specs/modulos/M3-porteria.md:95). A tabela abaixo propõe a ligação com os rótulos que os próprios testes carregam. Os RN e AC citados não existem na spec (L-10).

| T | Comportamento | Arquivos existentes em c188989a4 | Ligação | Estado |
|---|---|---|---|---|
| T-1 | Cross-tenant: B não lê, altera nem insere visita de A | c188989a4:apps/api/src/modules/operations/visits-db.test.ts:284, c188989a4:apps/api/src/modules/operations/visits-db.test.ts:306, c188989a4:apps/api/src/modules/operations/visitor-log-tenant.test.ts:63, c188989a4:apps/api/src/modules/operations/visitor-walkin.test.ts:171 | isolamento; sem RN na spec (L-10) | PRESENTE, com banco |
| T-2 | Walk-in exige nome antes de gravar | c188989a4:apps/api/src/modules/operations/visitor-routes.test.ts:45, c188989a4:apps/api/src/modules/operations/visitor-walkin.test.ts:54 | RN-1 (código) | PRESENTE |
| T-3 | Check-in de pré-autorizada dentro da janela | c188989a4:apps/api/src/modules/operations/visitor-policy.test.ts:67 | US-3 / T-3 (código) | PRESENTE, unitário |
| T-4 | Visita revogada recusa check-in | c188989a4:apps/api/src/modules/operations/visitor-policy.test.ts:85 | T-4 (código) | PRESENTE, unitário; rota de revogação AUSENTE (L-05) |
| T-5 | Bitácora append-only, sem UPDATE nem DELETE para o papel da app | c188989a4:apps/api/src/modules/operations/visits-db.test.ts:326, c188989a4:apps/api/src/modules/operations/visitor-log-tenant.test.ts:55, c188989a4:apps/api/src/modules/operations/visitor-retention-db.test.ts:217 | RN-4 (código) | PRESENTE, com banco |
| T-6 | Idempotência por `client_event_id` e `Idempotency-Key` | c188989a4:apps/api/src/modules/operations/visitor-walkin.test.ts:110, c188989a4:apps/api/src/modules/operations/porteria-idempotency.test.ts:31 | RN-6 (código) | PRESENTE, com banco |
| T-7 | Gate de papel: residente e vigilancia recusados | c188989a4:apps/api/src/modules/operations/visitor-routes.test.ts:32, c188989a4:apps/api/src/modules/operations/porteria-checkout-db.test.ts:349 | Q-11 (código, L-06) | PRESENTE |
| T-8 | Check-out: planned 409, checked_in ok uma vez, cross-tenant 404 | c188989a4:apps/api/src/modules/operations/porteria-checkout-db.test.ts:226, c188989a4:apps/api/src/modules/operations/porteria-checkout-db.test.ts:281, c188989a4:apps/api/src/modules/operations/porteria-checkout-db.test.ts:363 | não citado | PRESENTE, com banco |
| T-9 | Canário: nenhum documento claro em linha, resposta ou console | c188989a4:apps/api/src/modules/operations/visitor-privacy-db-canary.test.ts:42, c188989a4:apps/api/src/modules/operations/visitor-privacy-db-canary.test.ts:76 | privacidade (L-07) | PRESENTE, com banco |
| T-10 | Purge após retenção, limite de 30 a 180 dias no banco | c188989a4:apps/api/src/modules/operations/visitor-retention-db.test.ts:179, c188989a4:apps/api/src/modules/operations/visitor-retention-db.test.ts:204 | RN-9 e D-7 (c188989a4:docs/seguranca/revisao-privacidade-m3-porteria.md:32) | PRESENTE, com banco |
| M12 (fora de T-1 a T-10) | Desbloqueio: 201 para supervisor, 403 para os demais | c188989a4:apps/api/src/access/door-unlock-http.test.ts:61, c188989a4:apps/api/src/access/door-unlock-http.test.ts:136, c188989a4:apps/api/src/access/door-unlock-rules.test.ts:7 | M12 | PRESENTE; o 201 depende do dev store (L-02) |

Testes não executados nesta análise. Qualquer afirmação de "passa" depende de execução em CI com banco, que não foi feita aqui.
