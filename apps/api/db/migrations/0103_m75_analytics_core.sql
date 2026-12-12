-- M75 Visión 360, núcleo analítico (migration 0103, queue turn after 0102_m69_intranet_event).
-- Journal e snapshot gerados por drizzle-kit (meta/0103_snapshot.json).
-- Decisões: docs/architecture/adr/ADR-035-analytics-vision-360.md e docs/specs/propostas/M75-vision-360-analytics-prediccion.md §4 e §11.
-- Sem PII: nenhuma coluna guarda nome, documento, placa, MAC, IP, person_id ou unit_id.

-- Catálogo global de métricas (sem tenant). Escrito só pelo seed versionado (owner), lido pela app.
CREATE TABLE "analytics_metric_def" (
	"metric_key" text NOT NULL,
	"version" integer NOT NULL,
	"domain" text NOT NULL,
	"unit" text NOT NULL,
	"kind" text NOT NULL,
	"agg" text NOT NULL,
	"sensitivity" text DEFAULT 'normal' NOT NULL,
	"min_cell" integer DEFAULT 5 NOT NULL,
	"audience_min_role" text NOT NULL,
	"owner_module" text NOT NULL,
	"source_of_truth" text NOT NULL,
	"dims" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "analytics_metric_def_pk" PRIMARY KEY ("metric_key", "version"),
	CONSTRAINT "analytics_metric_def_unit_check" CHECK ("unit" in ('count', 'minor', 'bps', 'seconds', 'days', 'gauge_count', 'ratio_x100', 'bytes')),
	CONSTRAINT "analytics_metric_def_kind_check" CHECK ("kind" in ('flow', 'gauge', 'rate')),
	CONSTRAINT "analytics_metric_def_agg_check" CHECK ("agg" in ('sum', 'last', 'ratio', 'hist', 'sketch')),
	CONSTRAINT "analytics_metric_def_sensitivity_check" CHECK ("sensitivity" in ('normal', 'sensitive')),
	CONSTRAINT "analytics_metric_def_source_check" CHECK ("source_of_truth" in ('event', 'snapshot')),
	CONSTRAINT "analytics_metric_def_min_cell_check" CHECK ("min_cell" >= 5)
);
--> statement-breakpoint
GRANT SELECT ON "analytics_metric_def" TO gestiaph_app;
--> statement-breakpoint

-- Fato diário por copropiedad. Particionado por mês em `day` (desde o início, não depois).
-- Valores aditivos: soma em `value` com `denominator` e `n` separados. Razões e percentis não se somam: ver `agg`.
CREATE TABLE "analytics_fact_daily" (
	"coproperty_id" uuid NOT NULL,
	"metric_key" text NOT NULL,
	"day" date NOT NULL,
	"dim_key" text DEFAULT '' NOT NULL,
	"value" bigint DEFAULT 0 NOT NULL,
	"denominator" bigint,
	"n" bigint DEFAULT 0 NOT NULL,
	"source" text NOT NULL,
	"def_version" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_fact_daily_pk" PRIMARY KEY ("coproperty_id", "metric_key", "day", "dim_key"),
	CONSTRAINT "analytics_fact_daily_dim_check" CHECK ("dim_key" ~ '^[a-z0-9_:.=,\-]{0,64}$'),
	CONSTRAINT "analytics_fact_daily_source_check" CHECK ("source" in ('event', 'snapshot', 'reconcile')),
	CONSTRAINT "analytics_fact_daily_n_check" CHECK ("n" >= 0)
) PARTITION BY RANGE ("day");
--> statement-breakpoint
ALTER TABLE "analytics_fact_daily" ADD CONSTRAINT "analytics_fact_daily_coproperty_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_default" PARTITION OF "analytics_fact_daily" DEFAULT;
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2026_12" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_01" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_02" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-02-01') TO ('2027-03-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_03" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-03-01') TO ('2027-04-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_04" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-04-01') TO ('2027-05-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_05" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-05-01') TO ('2027-06-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_06" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-06-01') TO ('2027-07-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_07" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-07-01') TO ('2027-08-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_08" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-08-01') TO ('2027-09-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_09" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-09-01') TO ('2027-10-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_10" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-10-01') TO ('2027-11-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_11" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-11-01') TO ('2027-12-01');
--> statement-breakpoint
CREATE TABLE "analytics_fact_daily_2027_12" PARTITION OF "analytics_fact_daily" FOR VALUES FROM ('2027-12-01') TO ('2028-01-01');
--> statement-breakpoint
ALTER TABLE "analytics_fact_daily" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_fact_daily" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Último valor por métrica e dimensão: lido pelo overview sem varrer o fato. Mantido no mesmo upsert do projetor.
CREATE TABLE "analytics_metric_latest" (
	"coproperty_id" uuid NOT NULL,
	"metric_key" text NOT NULL,
	"dim_key" text DEFAULT '' NOT NULL,
	"day" date NOT NULL,
	"value" bigint NOT NULL,
	"denominator" bigint,
	"n" bigint NOT NULL,
	"def_version" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_metric_latest_pk" PRIMARY KEY ("coproperty_id", "metric_key", "dim_key"),
	CONSTRAINT "analytics_metric_latest_dim_check" CHECK ("dim_key" ~ '^[a-z0-9_:.=,\-]{0,64}$')
);
--> statement-breakpoint
ALTER TABLE "analytics_metric_latest" ADD CONSTRAINT "analytics_metric_latest_coproperty_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint

-- Idempotência dos projetores: um evento aplicado uma vez por projetor. Purga de 90 dias fica no job de retenção.
CREATE TABLE "analytics_applied_event" (
	"coproperty_id" uuid NOT NULL,
	"projector" text NOT NULL,
	"event_id" uuid NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_applied_event_pk" PRIMARY KEY ("coproperty_id", "projector", "event_id")
);
--> statement-breakpoint
ALTER TABLE "analytics_applied_event" ADD CONSTRAINT "analytics_applied_event_coproperty_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint

-- Cobertura: `sin_datos` nunca vira zero. `suprimido` é aplicado na leitura, não gravado.
CREATE TABLE "analytics_coverage" (
	"coproperty_id" uuid NOT NULL,
	"metric_key" text NOT NULL,
	"day" date NOT NULL,
	"state" text NOT NULL,
	"reason" text,
	CONSTRAINT "analytics_coverage_pk" PRIMARY KEY ("coproperty_id", "metric_key", "day"),
	CONSTRAINT "analytics_coverage_state_check" CHECK ("state" in ('ok', 'partial', 'sin_datos')),
	CONSTRAINT "analytics_coverage_reason_check" CHECK ("reason" is null or "reason" in ('no_emitter', 'collector_failed', 'window_open', 'late_event'))
);
--> statement-breakpoint
ALTER TABLE "analytics_coverage" ADD CONSTRAINT "analytics_coverage_coproperty_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint

-- Dead letter dos projetores: um evento inválido não trava a fila dos demais tenants.
CREATE TABLE "analytics_projector_dlq" (
	"coproperty_id" uuid NOT NULL,
	"projector" text NOT NULL,
	"event_id" uuid NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"error" text NOT NULL,
	"failed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_projector_dlq_error_check" CHECK (length("error") <= 500),
	CONSTRAINT "analytics_projector_dlq_pk" PRIMARY KEY ("coproperty_id", "projector", "event_id")
);
--> statement-breakpoint
ALTER TABLE "analytics_projector_dlq" ADD CONSTRAINT "analytics_projector_dlq_coproperty_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint

-- Carteira: vínculos ativos da administradora em `app.management_company_id`. Só existe com `app.portfolio_scope = 'on'`,
-- que só o contexto de carteira (`withPortfolioContext`, rota /director) seta. Fora dele devolve vazio (fail closed).
-- SECURITY DEFINER com search_path fixo. O dono da função tem FORCE RLS em coproperty_management: a leitura só devolve
-- linhas porque a política de administradora aceita management_company_id = app.management_company_id. Se essa política
-- mudar, a carteira esvazia (falha segura, mas silenciosa): o teste de regressão do PR da rota cobre isso.
-- Filtra por status ACTIVE e ended_at nulo. Não recebe coproperty_id de parâmetro.
CREATE FUNCTION "analytics_portfolio_ids"() RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.portfolio_scope', true), '') IS DISTINCT FROM 'on' THEN ARRAY[]::uuid[]
    -- Sessão de copropiedad nunca ativa a carteira, mesmo com GUC forjado: a carteira exige app.coproperty_id vazio.
    WHEN nullif(current_setting('app.coproperty_id', true), '') IS NOT NULL THEN ARRAY[]::uuid[]
    ELSE coalesce(
      (SELECT array_agg(cm.coproperty_id)
         FROM public.coproperty_management cm
        WHERE cm.management_company_id = nullif(current_setting('app.management_company_id', true), '')::uuid
          AND cm.status = 'ACTIVE'
          AND cm.ended_at IS NULL),
      ARRAY[]::uuid[])
  END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION "analytics_portfolio_ids"() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "analytics_portfolio_ids"() TO gestiaph_app;
--> statement-breakpoint

-- Dependência de rota: app.portfolio_scope só pode ser setado pelo contexto de carteira (withPortfolioContext, ainda não existe).
-- O PR da rota /director precisa provar que nenhuma sessão de copropiedad seta esse GUC.
-- Políticas. Escrita: só a copropiedad do contexto (projetores). Leitura: copropiedad do contexto OU carteira ativa.
CREATE POLICY "analytics_fact_daily_tenant" ON "analytics_fact_daily" AS PERMISSIVE FOR ALL TO public
  USING ("analytics_fact_daily"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("analytics_fact_daily"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "analytics_fact_daily_portfolio_read" ON "analytics_fact_daily" AS PERMISSIVE FOR SELECT TO public
  USING ("analytics_fact_daily"."coproperty_id" = ANY (analytics_portfolio_ids()));
--> statement-breakpoint

ALTER TABLE "analytics_metric_latest" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_metric_latest" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "analytics_metric_latest_tenant" ON "analytics_metric_latest" AS PERMISSIVE FOR ALL TO public
  USING ("analytics_metric_latest"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("analytics_metric_latest"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "analytics_metric_latest_portfolio_read" ON "analytics_metric_latest" AS PERMISSIVE FOR SELECT TO public
  USING ("analytics_metric_latest"."coproperty_id" = ANY (analytics_portfolio_ids()));
--> statement-breakpoint

ALTER TABLE "analytics_coverage" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_coverage" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "analytics_coverage_tenant" ON "analytics_coverage" AS PERMISSIVE FOR ALL TO public
  USING ("analytics_coverage"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("analytics_coverage"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "analytics_coverage_portfolio_read" ON "analytics_coverage" AS PERMISSIVE FOR SELECT TO public
  USING ("analytics_coverage"."coproperty_id" = ANY (analytics_portfolio_ids()));
--> statement-breakpoint

ALTER TABLE "analytics_applied_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_applied_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "analytics_applied_event_tenant" ON "analytics_applied_event" AS PERMISSIVE FOR ALL TO public
  USING ("analytics_applied_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("analytics_applied_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint

ALTER TABLE "analytics_projector_dlq" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_projector_dlq" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "analytics_projector_dlq_tenant" ON "analytics_projector_dlq" AS PERMISSIVE FOR ALL TO public
  USING ("analytics_projector_dlq"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("analytics_projector_dlq"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint

-- Least privilege: no DELETE for the app role. Facts/latest/coverage are upserted,
-- applied_event is an append-only idempotency ledger, DLQ rows are updated on retry.
-- A future projector PR may add DELETE only where it proves the need.
GRANT SELECT, INSERT, UPDATE ON "analytics_fact_daily", "analytics_metric_latest", "analytics_coverage", "analytics_projector_dlq" TO gestiaph_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "analytics_applied_event" TO gestiaph_app;

-- Partições de analytics_fact_daily: cada uma tem coproperty_id e precisa do mesmo RLS do pai (FORCE, tenant e carteira).
-- Sem isso, o dono lê a partição sem escopo e o inventário G-TENANT falha. Partições criadas depois desta migração
-- (ex.: mensais futuras) devem receber o mesmo bloco; o teste G-TENANT pega a omissão.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname
      FROM pg_inherits i
      JOIN pg_class c ON c.oid = i.inhrelid
      JOIN pg_class p ON p.oid = i.inhparent
     WHERE p.relname = 'analytics_fact_daily'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.relname);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', r.relname);
    EXECUTE format(
      'CREATE POLICY %I ON %I AS PERMISSIVE FOR ALL TO public USING (coproperty_id = nullif(current_setting(''app.coproperty_id'', true), '''')::uuid) WITH CHECK (coproperty_id = nullif(current_setting(''app.coproperty_id'', true), '''')::uuid)',
      'analytics_fact_daily_tenant', r.relname);
    EXECUTE format(
      'CREATE POLICY %I ON %I AS PERMISSIVE FOR SELECT TO public USING (coproperty_id = ANY (analytics_portfolio_ids()))',
      'analytics_fact_daily_portfolio_read', r.relname);
  END LOOP;
END $$;
