import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ApiError, errorMessage } from "@/api/client.ts";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { proveedorEs } from "@/locales/es-CO/plataforma.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { fetchVendorBid } from "../api.ts";

export default function ProveedorBidPage() {
  const t = proveedorEs;
  const { token = "" } = useParams();

  // A 404 or 410 will not change on retry, so the query never retries on its own.
  const bid = useQuery({
    queryKey: ["vendor-bid", token],
    queryFn: () => fetchVendorBid(token),
    retry: false,
  });

  const error = bid.error;
  const notImplemented = error instanceof ApiError && error.status === 501;
  // Retry only when the failure may clear: server or network errors, not 404 or 410.
  const canRetry = !(error instanceof ApiError && error.status < 500);

  let content;
  if (bid.isPending) {
    content = <p role="status" className="py-10 text-center text-muted-foreground">{t.loading}</p>;
  } else if (notImplemented || bid.isSuccess) {
    content = (
      <Alert>
        <AlertDescription>{t.notAvailable}</AlertDescription>
      </Alert>
    );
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
