// Messages for the unit import's error codes. Kept apart from ImportarPage so the mapping can be tested without rendering.
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades.ts";
import { directorioPersonasEs as t } from "@/locales/es-CO/directorio-personas.ts";

export const IMPORT_ERROR_OVERRIDES: Record<string, string> = {
  import_rows_invalid: t.importar.rowsInvalid,
  payload_too_large: t.importar.tooLarge,
  validation_failed: t.importar.invalidFile,
  coefficient_sum_invalid: directorioUnidadesEs.errors.codes.coefficient_sum_invalid,
  import_archive_too_large: directorioUnidadesEs.errors.codes.import_archive_too_large,
};
