-- Better Auth jwt plugin key store (runtime tokens, SSO for the agent runtime, #588).
-- The plugin signs runtime JWTs with the asymmetric key in this table; rotation adds rows and expires old ones.
-- private_key is encrypted by the plugin with BETTER_AUTH_SECRET before it is written (default, not disabled).
-- Same access model as the other better-auth tables (0015): only the auth server connection role reads and writes
-- it. RLS is on with no policy, and gestiaph_app has no grant, so the runtime role cannot read signing keys.
CREATE TABLE "jwks" (
	"id" text PRIMARY KEY NOT NULL,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"expires_at" timestamp,
	"alg" text,
	"crv" text
);
--> statement-breakpoint
ALTER TABLE "jwks" ENABLE ROW LEVEL SECURITY;
