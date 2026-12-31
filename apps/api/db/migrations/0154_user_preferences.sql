-- 0154 user_preferences (ADR-055 seção 9.1, fatia 1; issue #962).
-- Preferências pessoais da conta: pertencem ao usuário, não ao condomínio, por isso não têm coproperty_id
-- (mesmo modelo de vendor_accounts, 0092). Self-only: a linha é do próprio auth user (app.user_id).
-- Regra C (#634): policy nasce TO gestiaph_app. RF-161: FORCE RLS (tabela pública sem exceção documentada).
-- Grants mínimos: SELECT, INSERT, UPDATE (sem DELETE; a linha sai pelo cascade do usuário).
-- idioma só es-CO: AGENTS.md define o frontend em es-CO; não há troca de idioma na UI.
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"idioma" text DEFAULT 'es-CO' NOT NULL,
	"atajo_envio" text DEFAULT 'enter' NOT NULL,
	"sonido" boolean DEFAULT true NOT NULL,
	"notificaciones" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_preferences_idioma_check" CHECK ("user_preferences"."idioma" in ('es-CO')),
	CONSTRAINT "user_preferences_atajo_check" CHECK ("user_preferences"."atajo_envio" in ('enter', 'ctrl-enter'))
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "user_preferences" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "user_preferences_self" ON "user_preferences" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("user_preferences"."user_id" = current_setting('app.user_id', true)) WITH CHECK ("user_preferences"."user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "user_preferences" TO gestiaph_app;
