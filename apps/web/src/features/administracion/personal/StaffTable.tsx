import { Link } from "react-router-dom";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateOnly } from "@/lib/format.ts";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table.tsx";
import { assignmentTone, type StaffListItem } from "./logic.ts";

const t = personalEs.list;

export function StaffTable({ items }: { items: readonly StaffListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table>
        <TableCaption className="sr-only">{t.caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t.columns.name}</TableHead>
            <TableHead scope="col">{t.columns.document}</TableHead>
            <TableHead scope="col">{t.columns.employment}</TableHead>
            <TableHead scope="col">{t.columns.team}</TableHead>
            <TableHead scope="col">{t.columns.role}</TableHead>
            <TableHead scope="col">{t.columns.supervisor}</TableHead>
            <TableHead scope="col">{t.columns.validFrom}</TableHead>
            <TableHead scope="col">{t.columns.status}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <Link
                  to={`/admin/personal/${encodeURIComponent(item.id)}`}
                  className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline sm:min-h-8"
                >
                  {item.fullName}
                </Link>
              </TableCell>
              <TableCell>{item.document ?? personalEs.noDocument}</TableCell>
              <TableCell>{item.employment}</TableCell>
              <TableCell>{item.team ?? personalEs.noAssignment}</TableCell>
              <TableCell>{item.role ?? "—"}</TableCell>
              <TableCell>{item.supervisor ?? "—"}</TableCell>
              <TableCell>{item.validFrom ? formatDateOnly(item.validFrom) : "—"}</TableCell>
              <TableCell>
                {item.status ? (
                  <StatusBadge tone={assignmentTone(item.status)}>{personalEs.assignmentStatus[item.status]}</StatusBadge>
                ) : (
                  "—"
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
