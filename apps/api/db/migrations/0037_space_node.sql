-- M67 / ADR-029 S1: árvore espacial configurável por copropiedad (torre, bloque, manzana, etapa, piso...).
-- A raiz é a própria copropiedad (sem linha). Pai e filho pertencem à mesma copropiedad (FK composta):
-- a árvore não pode cruzar tenants. Profundidade máxima 6. RLS com FORCE (G-TENANT, migração 0020).
-- unit.node_id é nulo até a copropiedad configurar a árvore; unit_type ganha 'casa' (T3, conjunto de casas).
CREATE TABLE "space_node" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"parent_id" uuid,
	"kind" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"depth" integer NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "space_node_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "space_node_kind_check" CHECK ("space_node"."kind" in ('etapa', 'agrupacion', 'torre', 'bloque', 'manzana', 'sector', 'piso', 'nivel', 'zona')),
	CONSTRAINT "space_node_depth_check" CHECK ("space_node"."depth" between 1 and 6),
	CONSTRAINT "space_node_code_check" CHECK (char_length(btrim("space_node"."code")) between 1 and 40),
	CONSTRAINT "space_node_name_check" CHECK (char_length(btrim("space_node"."name")) between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "space_node" ADD CONSTRAINT "space_node_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "space_node" ADD CONSTRAINT "space_node_parent_coproperty_fk" FOREIGN KEY ("coproperty_id","parent_id") REFERENCES "public"."space_node"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "space_node_sibling_code_unique" ON "space_node" USING btree ("coproperty_id",coalesce("parent_id", '00000000-0000-0000-0000-000000000000'::uuid),"code");--> statement-breakpoint
ALTER TABLE "space_node" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "space_node" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "space_node_tenant_isolation" ON "space_node" AS PERMISSIVE FOR ALL TO public USING ("space_node"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("space_node"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "space_node" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "unit" DROP CONSTRAINT "unit_type_check";--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "node_id" uuid;--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_node_coproperty_fk" FOREIGN KEY ("coproperty_id","node_id") REFERENCES "public"."space_node"("coproperty_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_type_check" CHECK ("unit"."unit_type" in ('apartamento', 'casa', 'local', 'parqueadero', 'deposito'));
