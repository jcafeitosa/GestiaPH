import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ApiError, errorMessage } from "@/api/client.ts";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { proveedorEs } from "@/locales/es-CO/plataforma.ts";
import { Skeleton } from "@/ui/skeleton";
import { fetchVendorBid } from "../api.ts";

/**
 * The URL carries the bid token: keep the page out of search indexes and stop the token from
 * leaking in the Referer header. nginx sends the same policy as HTTP headers for /proveedor/;
 * these meta tags cover navigation inside the app and are removed when the page unmounts.
 */
function useBidPageMeta() {
  useEffect(() => {
    const metas = [
      Object.assign(document.createElement("meta"), { name: "robots", content: "noindex, nofollow" }),
      Object.assign(document.createElement("meta"), { name: "referrer", content: "no-referrer" }),
    ];
    metas.forEach((meta) => document.head.appendChild(meta));
    return () => metas.forEach((meta) => meta.remove());
  }, []);
}

function BidLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="grid gap-3">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

export default function ProveedorBidPage() {
  const t = proveedorEs;
  const { token = "" } = useParams();
  useBidPageMeta();

  // A 404 or 410 will not change on retry, so the query never retries on its own.
  const bid = useQuery({
    queryKey: ["vendor-bid", token],
    queryFn: () => fetchVendorBid(token),
    retry: false,
  });

  const error = bid.error;
  const notImplemented = error instanceof ApiError && error.status === 501;
  // Retry only when the failure may clear: server or network errors, not 404, 410 or 501.
  const canRetry = !(error instanceof ApiError && error.status < 500);

  let content;
  if (bid.isPending) {
    content = <BidLoading label={t.loading} />;
  } else if (notImplemented || bid.isSuccess) {
    // Informational, not a success: the bid page has no content to show yet.
    content = <StateMessage variant="info" message={t.notAvailable} />;
  } else {
    content = (
      <StateMessage
        variant="error"
        message={errorMessage(error)}
        retryLabel={canRetry ? t.retry : undefined}
        onRetry={canRetry ? () => void bid.refetch() : undefined}
      />
    );
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.page.title}</h1>
        <p className="text-sm text-muted-foreground">{t.page.description}</p>
      </header>
      {content}
    </div>
  );
}
