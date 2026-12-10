-- ADR-030 / M67 S2: catálogo de tipos de unidad (unit_kind) y migración de datos (G-DATA).
-- unit_kind es catálogo global (no contiene datos de tenant): sin coproperty_id, sin RLS.
-- unit.kind_code se rellena desde unit_type (identidad para los 5 valores heredados) y se verifica
-- con conteo antes de fijar NOT NULL. Si el conteo no cuadra, la migración aborta.
CREATE TABLE "unit_kind" (
	"code" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"domain" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unit_kind_domain_check" CHECK ("unit_kind"."domain" in ('residencial', 'comercial', 'oficina', 'industrial', 'parqueadero', 'turistico')),
	CONSTRAINT "unit_kind_code_check" CHECK ("unit_kind"."code" ~ '^[a-z][a-z_]{1,39}$')
);
--> statement-breakpoint
GRANT SELECT ON "unit_kind" TO gestiaph_app;--> statement-breakpoint
INSERT INTO "unit_kind" ("code", "label", "domain", "sort") VALUES
	('apartamento', 'Apartamento', 'residencial', 10),
	('casa', 'Casa', 'residencial', 20),
	('lote', 'Lote', 'residencial', 30),
	('parcela', 'Parcela', 'residencial', 40),
	('deposito', 'Depósito', 'residencial', 50),
	('local', 'Local comercial', 'comercial', 60),
	('local_ancla', 'Local ancla', 'comercial', 70),
	('oficina', 'Oficina', 'oficina', 80),
	('bodega', 'Bodega', 'industrial', 90),
	('parqueadero', 'Parqueadero', 'parqueadero', 100),
	('habitacion_turistica', 'Habitación turística', 'turistico', 110),
	('apartamento_turistico', 'Apartamento turístico', 'turistico', 120)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "kind_code" text;--> statement-breakpoint
UPDATE "unit" SET "kind_code" = "unit_type" WHERE "kind_code" IS NULL;--> statement-breakpoint
DO $$
DECLARE
	bad bigint;
BEGIN
	SELECT count(*) INTO bad FROM "unit" WHERE "kind_code" IS NULL OR "kind_code" <> "unit_type";
	IF bad > 0 THEN
		RAISE EXCEPTION 'unit_kind backfill: % unit rows without a matching kind', bad;
	END IF;
END $$;--> statement-breakpoint
ALTER TABLE "unit" ALTER COLUMN "kind_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_kind_fk" FOREIGN KEY ("kind_code") REFERENCES "public"."unit_kind"("code") ON DELETE no action ON UPDATE no action;
