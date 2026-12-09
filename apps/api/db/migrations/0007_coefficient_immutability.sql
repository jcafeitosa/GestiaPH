-- RN-3: a published coefficient version is immutable. Values can be written only while their version
-- is a draft; a version can leave draft once (to published) and then only move to superseded.
CREATE OR REPLACE FUNCTION "coefficient_value_immutable"() RETURNS trigger AS $$
DECLARE
  s text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT status INTO s FROM "coefficient_version" WHERE id = OLD.version_id;
    -- On a cascade from a deleted parent the row is gone (s IS NULL): allow, the version trigger guards published rows.
    IF s IS NOT NULL AND s IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'coefficient values of a % version are immutable (RN-3)', s;
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status INTO s FROM "coefficient_version" WHERE id = NEW.version_id;
    IF s IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'coefficient values can only be added to a draft version (RN-3)';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "coefficient_value_immutable" BEFORE INSERT OR UPDATE OR DELETE ON "coefficient_value"
  FOR EACH ROW EXECUTE FUNCTION "coefficient_value_immutable"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "coefficient_version_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'a % coefficient version cannot be deleted (RN-3)', OLD.status;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    IF NEW.status NOT IN ('draft', 'published') THEN
      RAISE EXCEPTION 'draft coefficient version can only be published (RN-3)';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.coproperty_id, NEW.country_code, NEW.version, NEW.valid_from)
     IS DISTINCT FROM
     (OLD.id, OLD.coproperty_id, OLD.country_code, OLD.version, OLD.valid_from) THEN
    RAISE EXCEPTION 'published coefficient version is immutable (RN-3)';
  END IF;
  IF OLD.status = 'superseded' AND (NEW.status <> 'superseded' OR NEW.valid_to IS DISTINCT FROM OLD.valid_to) THEN
    RAISE EXCEPTION 'superseded coefficient version is immutable (RN-3)';
  END IF;
  IF OLD.status = 'published' AND (NEW.status NOT IN ('published', 'superseded')
     OR (NEW.status = 'published' AND NEW.valid_to IS DISTINCT FROM OLD.valid_to)) THEN
    RAISE EXCEPTION 'published coefficient version can only be superseded, valid_to frozen (RN-3)';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "coefficient_version_immutable" BEFORE UPDATE OR DELETE ON "coefficient_version"
  FOR EACH ROW EXECUTE FUNCTION "coefficient_version_immutable"();
