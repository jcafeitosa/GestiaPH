# M30 Catálogo de parceiros (app residente): spec técnica
Status: `spec-only`. Evidência: não há tabela, rota ou handler de parceiros ou listings. `grep` de `partner|parcero` em `apps/api/src` e `packages/contracts/src` não retorna módulo. O stub `apps/api/src/modules/procurement/handlers.ts` é de M43, não de M30.
Gates:
- G-MARKETPLACE: aberto, bloqueia GA de listados M30 (`docs/programa/critico-consolidado.md:67`).
- G-ADS: aberto, bloqueia M29 e patrocínio pago em M30 (linha 68).
- G-LEGAL-OPS: aberto, contratos tipo.
- G-TENANT (linhas 25 e 80) e G-LEGAL-MSA (linha 28): pré-requisitos de GA do conjunto, não listados como dependência direta de G-MARKETPLACE.
Fontes: [modulo-catalogo-parceiros-app](../../product/modulo-catalogo-parceiros-app.md), [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 67 define M30 = catálogo de parceiros; linha 283 em outra tabela define M30 = dashboard integrado Admin; ver Riscos).

## Escopo
Entra: ficha de parceiro (nome, categoria, descrição, logo, T&C, vigência, cupom ou deep link allowlisted); moderação pelo admin PH; catálogo aprovado no app residente; gestão do conjunto (Ativos, Pendentes, Vencidos, Rejeitados); renovação automática desligada por padrão; expiración automática no fim de vigência.
Não entra: revenue share (Capa C, depende de criterio CFO); banner home antes de adoção de 60 % (meta CMO, salvo waiver); redes programáticas.
Público: P-RES (apenas catálogo aprovado do próprio `coproperty_id`), P-ADM (gestão e relatórios). Shell: App Residente (DB-E) e DB-B.

## Atores e permissões
- Papéis reais: `admin_ph`, `residente`, `copropietario` (`apps/api/src/auth/roles.ts:6-19`).
- RBAC real para M30: nenhum. Não há rota.
- Planejado: `admin_ph` modera; consejo aprova se monto ou exclusividade (opcional); parceiro propõe via M27 ou contrato direto; residente lê e resgata.

## Capacidades (testáveis)
1. Criar listing com texto, imagem, vigência e cupom opcional, em estado `pendiente`.
2. Aprovar ou rejeitar listing por admin PH, com histórico exportável em PDF.
3. Publicar listing aprovado no catálogo do conjunto; residente vê só listings do próprio `coproperty_id`.
4. Expirar listing automaticamente no fim de vigência.
5. Suspender listing por queixas repetidas, com vínculo opcional a M25.
6. Bloquear banner home enquanto adoção < 60 % (salvo waiver registrado).
7. Publicar listing somente após pagamento M29 ou cota convenida.

## Modelo de dados
Sem tabela. `apps/api/src/db/schema.ts` tem apenas `managementCompanies`, `coproperties`, `memberships`. Entidades planejadas: `partner_listing` (com `coproperty_id`, `status`, `valid_from`, `valid_to`), `partner_moderation_decision`, `partner_coupon`. Sem fixture em `dev-fixtures.ts`.

## API e contratos
Não implementado. Nenhuma rota `/v1/partners*` ou `/v1/marketplace*` em `apps/api/src/app.ts`. Sem contrato em `packages/contracts/src/`.

## Integrações e eventos
- M29 (publicidad): não implementado; G-ADS aberto.
- M27 (vitrine): não implementado; ligação por ficha de profissional.
- M22 (contrato), M8 (cobrança de cota convenida), M6 (push de novo parceiro), M25 (suspensão): não implementado.
- Eventos planejados: `partner.listing.submitted|approved|rejected|expired`.

## Estado real no repo (evidência)
- Nenhum código, fixture ou teste de parceiros.
- O único endpoint público de «vendor» (`apps/api/src/app.ts:174`) é M43 (proveedor cotiza), não listing de residente.
- `docs/product/modulo-catalogo-parceiros-app.md` tem `status: draft`.

## Critérios de aceite para desenvolvimento
1. Residente de `coproperty_id` A não vê listing de `coproperty_id` B: teste de RLS e de leitura cruzada.
2. Listing `pendiente` ou `rechazado` não aparece no catálogo residente: teste de filtro.
3. Listing vencido sai do catálogo na data de `valid_to`: teste com relógio controlado.
4. Banner home não é renderizado com adoção < 60 %: teste de flag.
5. Rejeição exige motivo registrado no histórico: teste de payload.

## Riscos e dependências (máx 5)
1. Divergência de identidade do módulo: M30 = parceiros (`catalogo-modulos.md:67`) vs M30 = dashboard integrado Admin (linha 283). Resolver antes de planejar épica.
2. G-MARKETPLACE e G-ADS bloqueiam GA; sem eles, só catálogo sem patrocínio pode avançar, e isso precisa de decisão CCO.
3. Revenue share depende de criterio fiscal CFO (fora de escopo).
4. Copy de cupom e «parte do benefício apoya al conjunto» sem aprovação de G-LEGAL-MKT.
5. Dependência de M27 e M29 não implementados.

## Fora de escopo nesta fase
Revenue share (Capa C); patrocínio pago (M29); redes programáticas; banner home antes de adoção de 60 %; ad server.

## Backlog (IDs `M30-<n>`)
- M30-1: decisão de identidade do módulo (parceiros vs dashboard admin) registrada no catálogo. E6. Bloqueante de planejamento.
- M30-2: modelo `partner_listing` com RLS e estados. E6 ext. G-MARKETPLACE.
- M30-3: fluxo de moderação admin PH com histórico e expiración. E6 ext. G-MARKETPLACE.
- M30-4: catálogo residente com filtro por `coproperty_id` no app. E6 ext. G-MARKETPLACE, G-TENANT.
- M30-5: integração M29 (pago antes de publicar). E6 ext. G-ADS.
- M30-6: flag de banner home por adoção. E6 ext. Depende de métrica de adoção (CMO).
