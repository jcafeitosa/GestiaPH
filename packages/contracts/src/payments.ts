/**
 * Wompi payment vocabulary for M9 (pagos en línea).
 *
 * `titular_kind` names who is the Wompi account holder for a copropiedad
 * (M9 D-2, decided by Carlos 16/12): the copropiedad NIT by default, or the
 * administradora only when a signed contract (MSA) says so. The platform
 * (GestiaPH) is not a valid titular: it never holds funds.
 *
 * Source: docs/specs/modulos/M9-pagos-en-linea.md (D-2, RN-8).
 */
import { z } from "zod";

export const TITULAR_KINDS = ["coproperty", "management_company"] as const;

export type TitularKind = (typeof TITULAR_KINDS)[number];

export const titularKindSchema = z.enum(TITULAR_KINDS);
