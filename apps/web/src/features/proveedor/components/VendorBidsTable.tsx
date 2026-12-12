import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { formatCopMinor } from "../format.ts";
import { proveedorStrings } from "../strings.ts";
import type { VendorBidOpening } from "../vendor-client.ts";

const t = proveedorStrings.admin.offers;

const columns: DataColumn<VendorBidOpening>[] = [
  {
    id: "reference",
    header: t.columns.reference,
    cell: (row) => <span className="font-mono text-xs">{row.reference_code ?? row.bid_id.slice(0, 8)}</span>,
    sortValue: (row) => row.reference_code ?? row.bid_id,
  },
  {
    id: "amount",
    header: t.columns.amount,
    cell: (row) => <span className="tabular-nums">{formatCopMinor(row.amount_minor)}</span>,
    className: "text-right",
    sortValue: (row) => row.amount_minor ?? 0,
  },
  {
    id: "document",
    header: t.columns.document,
    cell: (row) => row.document_ref ?? "—",
  },
  {
    id: "submitted",
    header: t.columns.submitted,
    cell: (row) => formatDateTime(row.submitted_at),
    sortValue: (row) => row.submitted_at,
  },
  {
    id: "opened",
    header: t.columns.opened,
    cell: (row) => <StatusBadge tone="success">{formatDateTime(row.opened_at)}</StatusBadge>,
    sortValue: (row) => row.opened_at,
  },
];

/** Bids after the registered opening. Read-only: the table never shows a sealed bid before opening. */
export function VendorBidsTable({
  rows,
  isLoading,
}: {
  rows: VendorBidOpening[];
  isLoading: boolean;
}) {
  return (
    <DataTable<VendorBidOpening>
      title={t.tableTitle}
      description={t.tableDescription}
      caption={t.caption}
      columns={columns}
      rows={rows}
      getRowId={(row) => row.bid_id}
      getSearchText={(row) => `${row.reference_code ?? ""} ${row.document_ref ?? ""}`}
      isLoading={isLoading}
      emptyMessage={t.empty}
      pageSize={10}
      dense
    />
  );
}
