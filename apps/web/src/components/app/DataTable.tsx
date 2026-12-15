import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  rowPaginationFeature,
  rowSortingFeature,
  type RowData,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import { Card, CardContent } from "@/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import { Skeleton } from "@/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/table";
import { StateMessage } from "./StateMessage";

export type DataColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  /** Makes the column sortable by this value. */
  sortValue?: (row: T) => string | number;
};

export type DataFilter<T> = {
  label: string;
  options: { value: string; label: string }[];
  getValue: (row: T) => string;
};

type DataTableProps<T extends RowData> = {
  /** Card heading; enables the header with the visible row count. */
  title?: string;
  /** Muted line under the title. Rendered only with `title`. */
  description?: string;
  /** Right-aligned header actions. Rendered only with `title`. */
  actions?: ReactNode;
  /** Accessible name of the table; rendered visually hidden. */
  caption: string;
  columns: DataColumn<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string;
  /** Enables the search box when provided. */
  getSearchText?: (row: T) => string;
  filter?: DataFilter<T>;
  isLoading?: boolean;
  isError?: boolean;
  /** Message for the error state; defaults to the shared load error. */
  errorMessage?: string;
  onRetry?: () => void;
  emptyMessage: string;
  /** Rows per page; pagination controls appear only when there is more than one page. */
  pageSize?: number;
  /** Shows a menu to hide and show columns. */
  columnToggle?: boolean;
  /** Tighter row and header padding. */
  dense?: boolean;
  /** Makes rows activatable with mouse, Enter or Space. */
  onRowClick?: (row: T) => void;
};

type SortDirection = false | "asc" | "desc";

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const features = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

function SortIcon({ direction }: { direction: SortDirection }) {
  if (direction === "asc") return <ArrowUp aria-hidden className="size-3.5" />;
  if (direction === "desc") return <ArrowDown aria-hidden className="size-3.5" />;
  return <ArrowUpDown aria-hidden className="size-3.5 text-muted-foreground" />;
}

function ariaSort(direction: SortDirection, canSort: boolean) {
  if (direction === "asc") return "ascending";
  if (direction === "desc") return "descending";
  return canSort ? "none" : undefined;
}

/** Dense table card with status tabs, local search, sorting, pagination and column visibility. */
export function DataTable<T extends RowData>({
  caption,
  title,
  description,
  actions,
  columns,
  rows,
  getRowId,
  getSearchText,
  filter,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  emptyMessage,
  pageSize = 10,
  columnToggle = false,
  dense = false,
  onRowClick,
}: DataTableProps<T>) {
  const t = esCO.table;
  const searchId = useId();
  const sizeId = useId();
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("all");
  const [sorting, setSorting] = useState<{ id: string; desc: boolean }[]>([]);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });

  const visible = useMemo(() => {
    if (!rows) return [];
    const needle = query.trim().toLocaleLowerCase("es-CO");
    return rows.filter((row) => {
      if (filter && selected !== "all" && filter.getValue(row) !== selected) return false;
      if (!needle || !getSearchText) return true;
      return getSearchText(row).toLocaleLowerCase("es-CO").includes(needle);
    });
  }, [rows, query, selected, filter, getSearchText]);

  const tabs = useMemo(() => {
    if (!rows || !filter) return [];
    return [
      { value: "all", label: t.all, count: rows.length },
      ...filter.options.map((option) => ({
        value: option.value,
        label: option.label,
        count: rows.filter((row) => filter.getValue(row) === option.value).length,
      })),
    ];
  }, [rows, filter, t.all]);

  const tableColumns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>();
    return columns.map((column) =>
      helper.accessor((row): unknown => column.sortValue?.(row) ?? "", {
        id: column.id,
        header: column.header,
        cell: ({ row }) => column.cell(row.original),
        enableSorting: column.sortValue !== undefined,
      }),
    );
  }, [columns]);

  const table = useTable({
    features,
    data: visible,
    columns: tableColumns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (row) => getRowId(row),
  });

  const pageCount = table.getPageCount();
  const pageIndex = table.state.pagination.pageIndex;
  const sizeOptions = [...new Set([pageSize, ...PAGE_SIZE_OPTIONS])].sort((a, b) => a - b);

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, row: T) {
    if (!onRowClick || event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick(row);
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      {title && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-base font-semibold tracking-tight">
              {title}
              {rows && !isLoading && !isError && (
                <>
                  {" · "}
                  <span className="font-normal tabular-nums text-muted-foreground">{visible.length}</span>
                </>
              )}
            </h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {tabs.length > 0 && (
        <div role="group" aria-label={filter?.label} className="flex flex-wrap gap-2 border-b border-border p-3">
          {tabs.map((tab) => (
            <Button
              key={tab.value}
              type="button"
              size="sm"
              variant={selected === tab.value ? "secondary" : "ghost"}
              aria-pressed={selected === tab.value}
              className="min-h-11 sm:min-h-8"
              onClick={() => setSelected(tab.value)}
            >
              {tab.label}
              <span className="tabular-nums text-muted-foreground">({tab.count})</span>
            </Button>
          ))}
        </div>
      )}
      {((getSearchText && rows && rows.length > 0) || columnToggle) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          {getSearchText && rows && rows.length > 0 && (
            <div className="grid min-w-0 flex-1 gap-2 sm:max-w-sm">
              <Label htmlFor={searchId} className="sr-only">
                {t.search}
              </Label>
              <Input
                id={searchId}
                type="search"
                value={query}
                placeholder={t.searchPlaceholder}
                onChange={(event) => setQuery(event.target.value)}
                className="min-h-11 sm:min-h-9"
              />
            </div>
          )}
          {columnToggle && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="ml-auto min-h-11 sm:min-h-8">
                  <Columns3 aria-hidden />
                  {t.columns}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>{t.columns}</DropdownMenuLabel>
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
                      onSelect={(event) => event.preventDefault()}
                    >
                      {columns.find((item) => item.id === column.id)?.header}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      <CardContent className="p-0">
        {isLoading && (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
        {!isLoading && isError && (
          <div className="p-4">
            <StateMessage variant="error" message={errorMessage ?? esCO.common.loadError} retryLabel={esCO.table.retry} onRetry={onRetry} />
          </div>
        )}
        {!isLoading && !isError && rows && rows.length === 0 && (
          <StateMessage variant="empty" message={emptyMessage} />
        )}
        {!isLoading && !isError && rows && rows.length > 0 && visible.length === 0 && (
          <StateMessage variant="empty" message={t.noMatches} />
        )}
        {!isLoading && !isError && visible.length > 0 && (
          <>
            <Table aria-labelledby={title ? titleId : undefined}>
              <TableCaption className="sr-only">{caption}</TableCaption>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const canSort = header.column.getCanSort();
                      const column = columns.find((item) => item.id === header.column.id);
                      return (
                        <TableHead
                          key={header.id}
                          scope="col"
                          aria-sort={ariaSort(sorted, canSort)}
                          className={cn(
                            title && "text-xs uppercase tracking-wide text-muted-foreground",
                            dense && "h-8 py-1",
                            column?.className,
                          )}
                        >
                          {canSort ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="-ml-2.5 min-h-11 sm:min-h-8"
                              onClick={() => header.column.toggleSorting()}
                            >
                              <FlexRender header={header} />
                              <SortIcon direction={sorted} />
                            </Button>
                          ) : (
                            <FlexRender header={header} />
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    tabIndex={onRowClick ? 0 : undefined}
                    className={cn(onRowClick && "cursor-pointer focus-visible:bg-muted")}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    onKeyDown={onRowClick ? (event) => handleRowKeyDown(event, row.original) : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cn(dense && "py-1", columns.find((item) => item.id === cell.column.id)?.className)}
                      >
                        <FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {pageCount > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Label htmlFor={sizeId} className="text-muted-foreground">
                    {t.rowsPerPage}
                  </Label>
                  <select
                    id={sizeId}
                    value={table.state.pagination.pageSize}
                    onChange={(event) => table.setPageSize(Number(event.target.value))}
                    className="h-9 min-h-11 rounded-md border border-input bg-transparent px-2 sm:min-h-9"
                  >
                    {sizeOptions.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="tabular-nums text-muted-foreground" aria-live="polite">
                  {t.pageStatus(pageIndex + 1, pageCount)}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8"
                    aria-label={t.previousPage}
                    disabled={!table.getCanPreviousPage()}
                    onClick={() => table.previousPage()}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8"
                    aria-label={t.nextPage}
                    disabled={!table.getCanNextPage()}
                    onClick={() => table.nextPage()}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
