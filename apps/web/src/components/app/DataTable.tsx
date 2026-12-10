import { useId, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import { Card, CardContent } from "@/ui/card";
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
};

export type DataFilter<T> = {
  label: string;
  options: { value: string; label: string }[];
  getValue: (row: T) => string;
};

type DataTableProps<T> = {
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
  onRetry?: () => void;
  emptyMessage: string;
};

/** Dense table card with optional status tabs (with counts) and local search. */
export function DataTable<T>({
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
  onRetry,
  emptyMessage,
}: DataTableProps<T>) {
  const t = esCO.table;
  const searchId = useId();
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("all");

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
      {getSearchText && rows && rows.length > 0 && (
        <div className="grid gap-2 border-b border-border p-3 sm:max-w-sm">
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
            <StateMessage variant="error" message={esCO.common.loadError} retryLabel={esCO.table.retry} onRetry={onRetry} />
          </div>
        )}
        {!isLoading && !isError && rows && rows.length === 0 && (
          <StateMessage variant="empty" message={emptyMessage} />
        )}
        {!isLoading && !isError && rows && rows.length > 0 && visible.length === 0 && (
          <StateMessage variant="empty" message={t.noMatches} />
        )}
        {!isLoading && !isError && visible.length > 0 && (
          <Table aria-labelledby={title ? titleId : undefined}>
            <TableCaption className="sr-only">{caption}</TableCaption>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.id} scope="col" className={cn(title && "text-xs uppercase tracking-wide text-muted-foreground", column.className)}>
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={getRowId(row)}>
                  {columns.map((column) => (
                    <TableCell key={column.id} className={column.className}>
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
