CREATE TABLE "payment_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"amount_in_cents" bigint NOT NULL,
	"currency" text DEFAULT 'COP' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_intents_reference_unique" UNIQUE("coproperty_id","reference"),
	CONSTRAINT "payment_intents_amount_check" CHECK ("payment_intents"."amount_in_cents" > 0),
	CONSTRAINT "payment_intents_currency_check" CHECK ("payment_intents"."currency" = 'COP'),
	CONSTRAINT "payment_intents_status_check" CHECK ("payment_intents"."status" in ('pending','approved','declined','voided','error'))
);
--> statement-breakpoint
ALTER TABLE "payment_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_intents" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "payment_intents_tenant_isolation" ON "payment_intents" AS PERMISSIVE FOR ALL TO public USING ("payment_intents"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("payment_intents"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "payment_intents" TO gestiaph_app;
