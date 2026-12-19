import { directorioPersonasEs as t } from "@/locales/es-CO/directorio-personas.ts";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";
import type { ImportRowError } from "./personas-api.ts";

/** Report of a refused import: one line per error, with the file row, the column and the reason. Renders nothing without errors. */
export function ImportRowErrors({ errors }: { errors: ImportRowError[] }) {
  if (errors.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{t.importar.rowsTitle}</p>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableCaption className="sr-only">{t.importar.rowsDescription}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{t.importar.rowColumn}</TableHead>
              <TableHead>{t.importar.fieldColumn}</TableHead>
              <TableHead>{t.importar.messageColumn}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {errors.map((item, index) => (
              <TableRow key={`${item.row}-${item.field}-${index}`}>
                <TableCell>{item.row}</TableCell>
                <TableCell>{item.field}</TableCell>
                <TableCell className="whitespace-normal">{item.message}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
