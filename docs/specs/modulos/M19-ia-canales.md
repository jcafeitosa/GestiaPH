# M19 IA y canales: spec técnica
Status: `spec-only`. Não há inbox, Portero IA nem assistente no código. Evidência: nenhuma rota de IA ou inbox em `apps/api/src/app.ts`; `apps/api/src/integrations/openbot/tools.ts` existe mas é integração de OpenBot com dados fixos (`delinquent_units: 0`, `tools.ts:35`), não M19.
Gates:
- G-IA: abierto/en progreso; grounding, human-in-the-loop e ADR de proveedor pendentes; bloqueia GA IA-02+ (`docs/programa/critico-consolidado.md:35`, `:90`, `:116`, `:138`).
- G-LEGAL-WHATSAPP: abierto; bloqueia canal WhatsApp do inbox (`critico-consolidado.md:51`).
- G-LEGAL-MKT: en progreso; sem claims nas peças públicas (`critico-consolidado.md:27`).
- G-TENANT: abierto; bloqueia GA.

Fontes:
- [IA y canales multicanal](../../product/modulo-ia-canales-multicanal.md) (status draft; decisão D3 em aberto)
- [ADR-008 IA assistants](../../architecture/adr/ADR-008-ia-assistants.md) (`proposed`)
- [Integração WhatsApp](../../engineering/integracion-comunicaciones-whatsapp.md)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (M19 = IA y canales, P2 stub Capa A, E6+ transversal, G-IA)

## Escopo
- Entra: inbox unificado de WhatsApp, e-mail e Telegram; respostas sugeridas com revisão humana; assistente de portería ("Portero IA") como stub.
- Não entra: resposta automática sem revisão, decisiones jurídicas, cobrança automatizada.
- Público: P-ADM (operador do inbox), staff de portería (stub), residente (canal).

## Atores e permissões
- RBAC real: nenhum.
- RBAC planejado: operador de inbox por `admin_ph` e `staff`; nenhuma resposta sai sem aprovación humana.

## Capacidades
1. Receber mensagem de canal externo e registrar en inbox por `coproperty_id`. Não implementado.
2. Sugerir resposta com citación de fuente do tenant (RAG por tenant). Não implementado.
3. Exigir aprovación humana antes de enviar (human-in-the-loop). Não implementado.
4. Registrar cada chamada de IA em log auditável (`AiRun`, G-AGENT-OS). Não implementado.
5. Stub de portería com resposta fixa, sem IA. Não implementado.

## Modelo de dados
- Sem tabela. Planejado: `inbox_thread`, `inbox_message`, `ai_run`. Nenhuma existe em `apps/api/src/db/schema.ts`.

## API e contratos
- Não implementado. Nenhuma rota de inbox ou IA em `apps/api/src/app.ts`; nenhum contrato em `packages/contracts/src/`.

## Integrações e eventos
- Planejado: WhatsApp via Baileys (ADR-010), e-mail e Telegram (sem decisão de provedor), e ADR-013 (agent-os) para runtime. Nenhuma integração presente.
- O OpenBot de `apps/api/src/integrations/openbot/tools.ts` não é inbox M19.

## Estado real no repo (evidência)
- Sem código de M19. Sem tabela, sem rota, sem contrato.
- `apps/api/src/integrations/openbot/tools.ts:35` retorna dados fixos (`delinquent_units: 0`): não é grounding real.

## Critérios de aceite para desenvolvimento
- Teste: resposta sugerida não é enviada sem ação humana registrada.
- Teste: resposta sugerida cita fonte do mesmo `coproperty_id`; nenhuma fonte de outro tenant aparece.
- Teste: cada chamada de IA gera registro de auditoria com entrada, saída e usuário.
- Teste: texto de canal externo não contém claim jurídico ou de cobrança não aprovado.

## Riscos y dependencias
1. Proveedor de IA não escolhido (ADR-008 `proposed`); sem eval offline (G-IA).
2. Canal WhatsApp sem dictamen de ToS e Habeas (G-LEGAL-WHATSAPP).
3. Vazamento entre tenants se o RAG não for isolado por tenant (G-TENANT).
4. Decisão D3 em aberto no documento de produto.

## Fora de escopo nesta fase
- IA com envio automático, Sophi-like, cobrança por IA, decisiones de PQRS sem humano.

## Backlog
- M19-1: escolha de proveedor de IA e ADR aceito. Épica E6+. Depende de G-IA.
- M19-2: tabelas `inbox_thread`, `inbox_message`, `ai_run` com RLS. Épica E6+. Depende de G-TENANT.
- M19-3: inbox de WhatsApp via M6. Épica E6+. Depende de G-LEGAL-WHATSAPP.
- M19-4: RAG por tenant com citação e eval offline. Épica E6+. Depende de G-IA.
- M19-5: aprovação humana obrigatória antes de envio. Épica E6+. Depende de G-IA.
