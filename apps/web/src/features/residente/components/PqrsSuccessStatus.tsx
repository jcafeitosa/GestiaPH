import { residenteEs } from "@/locales/es-CO/residente.ts";

export function PqrsSuccessStatus({ radicadoNumber }: { radicadoNumber: number | null }) {
  return (
    <p role="status" className="text-sm text-success">
      {residenteEs.home.pqrs.success(radicadoNumber)}
    </p>
  );
}
