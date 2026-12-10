-- M69 intranet del residente, fatia 1: novedades, comunicados y utilidades publicadas por la administración.
-- Solo admin_ph escribe (checado en la API). Cada cambio escribe una fila de auditoría de solo anexado.
-- Numeración: bloque 0060 reservado a M69 (otras hebras usan 0053-0057 y 0065+ en ramas sin fusionar).
CREATE TABLE "intranet_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"audience" text DEFAULT 'all' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"author_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "intranet_post_kind_check" CHECK ("intranet_post"."kind" in ('news', 'notice', 'utility')),
	CONSTRAINT "intranet_post_audience_check" CHECK ("intranet_post"."audience" in ('all', 'owners')),
	CONSTRAINT "intranet_post_status_check" CHECK ("intranet_post"."status" in ('draft', 'published', 'archived')),
	CONSTRAINT "intranet_post_title_check" CHECK (char_length(btrim("intranet_post"."title")) between 1 and 200),
	CONSTRAINT "intranet_post_body_check" CHECK (char_length(btrim("intranet_post"."body")) between 1 and 20000),
	CONSTRAINT "intranet_post_published_check" CHECK (("intranet_post"."status" = 'published') = ("intranet_post"."published_at" is not null) or "intranet_post"."status" = 'archived'),
	CONSTRAINT "intranet_post_expiry_check" CHECK ("intranet_post"."expires_at" is null or "intranet_post"."published_at" is null or "intranet_post"."expires_at" > "intranet_post"."published_at")
);
--> statement-breakpoint
ALTER TABLE "intranet_post" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "intranet_post_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"post_id" uuid NOT NULL,
	"action" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "intranet_post_audit_action_check" CHECK ("intranet_post_audit"."action" in ('create', 'update', 'publish', 'archive'))
);
--> statement-breakpoint
ALTER TABLE "intranet_post_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "intranet_post" ADD CONSTRAINT "intranet_post_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intranet_post_audit" ADD CONSTRAINT "intranet_post_audit_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "intranet_post_feed_idx" ON "intranet_post" USING btree ("coproperty_id","status","pinned" DESC NULLS LAST,"published_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "intranet_post_audit_coproperty_occurred_idx" ON "intranet_post_audit" USING btree ("coproperty_id","occurred_at");--> statement-breakpoint
CREATE POLICY "intranet_post_tenant_isolation" ON "intranet_post" AS PERMISSIVE FOR ALL TO public USING ("intranet_post"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("intranet_post"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "intranet_post_audit_tenant_isolation" ON "intranet_post_audit" AS PERMISSIVE FOR ALL TO public USING ("intranet_post_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("intranet_post_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "intranet_post" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "intranet_post_audit" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- La auditoría es de solo anexado para la aplicación: sin UPDATE ni DELETE para gestiaph_app.
GRANT SELECT, INSERT, UPDATE ON "intranet_post" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "intranet_post_audit" TO gestiaph_app;
