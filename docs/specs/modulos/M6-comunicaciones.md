# M6 Comunicaciones: spec técnica
Status: `spec-only`. Nenhuma implementação de avisos, circulares, outbox ou canal existe. Evidência: não há rota `/v1/announcements` nem similar em `apps/api/src/app.ts`; o schema não tem tabela de mensagens (`apps/api/src/db/schema.ts`); a WhatsApp e a plataforma de eventos estão só em documentação (`docs/engineering/integracion-comunicaciones-whatsapp.md`, `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`, status `proposed` / `accepted` na parte de WhatsApp).
Gates:
- G-LEGAL-PQRS: abierto/en progreso; M6 está condicionado a E1 (`docs/programa/critico-consolidado.md:149`).
- G-OPS: en progreso; condiciona E1 (`critico-consolidado.md:33`, `:149`).
- G-COMMS-EMAIL-SMS: abierto; escolha de provedor pendente (`critico-consolidado.md:76`).
- G-COMMS-RETENCION: abierto; bloqueia GA CM-2 (`critico-consolidado.md:78`).
- G-LEGAL-COMMS-HORARIO: abierto; bloqueia avisos de crise (`critico-consolidado.md:77`).
- G-LEGAL-WHATSAPP: abierto; bloqueia GA da promessa "WhatsApp incluido" (`critico-consolidado.md:51`).
- G-LEGAL-MKT: en progreso; sem claims normativos nas peças públicas (`critico-consolidado.md:27`).
- G-TENANT: abierto; bloqueia GA E1–E6.

Fontes:
- [Comunicaciones conjunto](../../product/modulo-comunicaciones-conjunto.md) (accepted)
- [Comunicaciones](../../product/modulo-comunicaciones.md) (accepted)
- [Plataforma de comunicaciones, notificaciones y eventos](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (status `proposed`)
- [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (`proposed`, 2026-12-08)
- [Integração WhatsApp](../../engineering/integracion-comunicaciones-whatsapp.md) (accepted)
- [ADR-010 WhatsApp Baileys](../../architecture/adr/ADR-010-whatsapp-baileys.md) (accepted)

## Escopo
- Entra: avisos e circulares ao conjunto por canal in-app, push, e-mail e WhatsApp, com entrega rastreada.
- Não entra: chat humano em tempo real (M33), inbox de IA (M19), encuestas (M17).
- Público: P-ADM (publicar), P-COP (publicar como consejo), residente (receber). Shell: web admin e canais.

## Atores e permissões
- RBAC real: nenhum. Não há rota de publicação.
- RBAC planejado: publicação por `admin_ph` e `presidente_consejo`; leitura por todos os papéis da copropiedade.
- Não existe papel de comunicação em `apps/api/src/auth/roles.ts`.

## Capacidades
1. Criar aviso com título, corpo e público (torre, unidad, todos). Não implementado.
2. Preferências de canal por persona com opt-out registrado. Não implementado.
3. Entrega in-app com marcação de leitura. Não implementado.
4. Entrega por WhatsApp via sessão Baileys por `coproperty_id` (ADR-010). Não implementado.
5. Janela horária de contacto e exceção `crisis` (dependente de G-LEGAL-COMMS-HORARIO). Não implementado.
6. Limite de ritmo de envio por tenant. Não implementado.
7. Recibo de entrega por canal e reintento idempotente. Não implementado.

## Modelo de dados
- Sem tabela. Planejado na especificação: `domain_event`, `notification_request`, `delivery_attempt` (`docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md` §4), e `whatsapp_session` (`integracion-comunicaciones-whatsapp.md`). Nenhuma existe em `apps/api/src/db/schema.ts`.

## API e contratos
- Não implementado: não há rota de comunicação em `apps/api/src/app.ts`. Não há contrato em `packages/contracts/src/`.

## Integrações e eventos
- Planejado: NATS JetStream com outbox (ADR-020), canal WhatsApp via `integrations/whatsapp` (Baileys 7.1.1 fixado, por ADR-010). Nenhuma integração presente no código.
- Busca por `baileys`, `whatsapp`, `announcement`: sem resultados em `apps/` e `packages/`.

## Estado real no repo (evidência)
- Sem código de comunicação. Sem tabela, sem rota, sem contrato.
- Único vínculo: o catálogo (`docs/programa/catalogo-modulos.md`, M6 P0, E1–E2) e o PQRS que menciona avisos.
- Fixture: nenhuma.

## Critérios de aceite para desenvolvimento
- Teste: aviso publicado em `DEV_COPROPERTY_A` não é entregue a residentes de `DEV_COPROPERTY_B`.
- Teste: opt-out de WhatsApp impede envio, mesmo quando a sessão está ativa.
- Teste: envio fora da janela horária é bloqueado, exceto `crisis` (após dictamen).
- Teste: reenvio do mesmo evento não duplica entrega (idempotência).
- Teste: nenhum texto de WhatsApp sai com claim jurídico não aprovado.

## Riscos e dependências
1. Baileys não é canal oficial da Meta; ToS e Habeas opt-in pendentes (G-LEGAL-WHATSAPP).
2. Horário de contacto e Ley 2300 sem dictamen (G-LEGAL-COMMS-HORARIO).
3. Provedor de e-mail e SMS não escolhido (G-COMMS-EMAIL-SMS).
4. Retenção de logs sem prazo verificado (G-COMMS-RETENCION).
5. Depende de G-TENANT para isolamento entre conjuntos.

## Fora de escopo nesta fase
- Chat humano (M33), inbox multicanal com IA (M19), mídia indoor (M20), publicidade (M29).
- Copy pública: nenhuma copy aprovada; `copy-marketing-interino-es-co.md` está vencido e não pode ser usado.

## Backlog
- M6-1: tabela de avisos com RLS e migration. Épica E1. Depende de G-TENANT.
- M6-2: publicação in-app com preferências e opt-out. Épica E1. Depende de G-LEGAL-PQRS apenas para o fluxo de PQRS.
- M6-3: outbox e relay de `domain_event` (ADR-020). Épica E1.
- M6-4: canal WhatsApp via Baileys por `coproperty_id`. Épica E2. Depende de G-LEGAL-WHATSAPP.
- M6-5: janela horária e exceção `crisis`. Épica E2. Depende de G-LEGAL-COMMS-HORARIO.
- M6-6: retenção de entregas e logs. Épica E2. Depende de G-COMMS-RETENCION.
