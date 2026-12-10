-- M52-14: plantão por copropiedad. Os contatos de plantão do conjunto são configuração do tenant (nome, telefone,
-- horário e ordem de escalonamento). Telefones ficam neste banco, nunca no repositório nem em atas.
-- Só admin_ph escreve (checado na API, tenant/guard). Cada alteração grava uma linha em oncall_contact_audit.
-- Numeração: 0028 é reservada ao rate_limit de auth (#103) quando a pilha for empilhada; por isso 0029.
CREATE TABLE "oncall_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"schedule" text NOT NULL,
	"escalation_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_contact_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "coproperties"("id") ON DELETE restrict,
	CONSTRAINT "oncall_contact_order_unique" UNIQUE ("coproperty_id", "escalation_order"),
	CONSTRAINT "oncall_contact_name_check" CHECK (char_length(btrim("full_name")) BETWEEN 1 AND 200),
	CONSTRAINT "oncall_contact_phone_check" CHECK (char_length(btrim("phone")) BETWEEN 1 AND 40),
	CONSTRAINT "oncall_contact_schedule_check" CHECK (char_length(btrim("schedule")) BETWEEN 1 AND 200),
	CONSTRAINT "oncall_contact_order_check" CHECK ("escalation_order" BETWEEN 1 AND 10)
);--> statement-breakpoint
CREATE TABLE "oncall_contact_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"action" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_contact_audit_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "coproperties"("id") ON DELETE restrict,
	CONSTRAINT "oncall_contact_audit_action_check" CHECK ("action" in ('create', 'update', 'delete'))
);--> statement-breakpoint
CREATE INDEX "oncall_contact_audit_coproperty_occurred_idx" ON "oncall_contact_audit" ("coproperty_id", "occurred_at");--> statement-breakpoint
ALTER TABLE "oncall_contact" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "oncall_contact" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "oncall_contact_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "oncall_contact_audit" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "oncall_contact_tenant_isolation" ON "oncall_contact" AS PERMISSIVE FOR ALL TO public USING ("oncall_contact"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("oncall_contact"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "oncall_contact_audit_tenant_isolation" ON "oncall_contact_audit" AS PERMISSIVE FOR ALL TO public USING ("oncall_contact_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("oncall_contact_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- La auditoría es de solo anexado para la aplicación: sin UPDATE ni DELETE para gestiaph_app.
GRANT SELECT, INSERT, UPDATE, DELETE ON "oncall_contact" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "oncall_contact_audit" TO gestiaph_app;
