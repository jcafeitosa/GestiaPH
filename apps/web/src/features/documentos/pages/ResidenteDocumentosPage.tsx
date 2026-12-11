import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateTime } from "@/lib/format.ts";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { startDownload, useResidentAssets, type DocumentAsset } from "../api.ts";
import { isResidentRole, RESIDENT_CATEGORIES, type DocumentCategory } from "../rules.ts";

const t = documentosEs.resident;

export default function ResidenteDocumentosPage() {
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const resident = isResidentRole(roles);
  const assets = useResidentAssets();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (membershipsPending) return <ResidenteSkeleton />;

  const header = <PageHeader title={t.title} description={t.description} />;
  if (membershipsError || active === null || !resident) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <StateMessage variant="error" message={membershipsError ? t.loadError : t.forbidden} />
      </div>
    );
  }

  // Residents see only published assets of resident categories; the filter repeats the server rule for safety.
  const published = (assets.data?.items ?? []).filter(
    (asset) => asset.status === "published" && RESIDENT_CATEGORIES.includes(asset.category),
  );
  const sections = RESIDENT_CATEGORIES.map((category) => ({
    category,
    items: published.filter((asset) => asset.category === category),
  })).filter((section) => section.items.length > 0);

  async function handleView(asset: DocumentAsset) {
    setDownloadingId(asset.id);
    setDownloadError(null);
    try {
      await startDownload(asset.id);
    } catch (err) {
      setDownloadError(err instanceof ApiError ? errorMessage(err) : t.loadError);
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      {downloadError && (
        <Alert variant="destructive">
          <AlertDescription>{downloadError}</AlertDescription>
        </Alert>
      )}

      {assets.isPending && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {assets.isError && (
        <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={() => assets.refetch()} />
      )}

      {assets.data && published.length === 0 && <StateMessage variant="empty" message={t.empty} />}

      {assets.data &&
        sections.map((section) => (
          <section key={section.category} aria-labelledby={`section-${section.category}`} className="grid gap-3">
            <h2 id={`section-${section.category}`} className="text-base font-semibold tracking-tight">
              {documentosEs.categories[section.category as DocumentCategory]}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {section.items.map((asset) => (
                <li key={asset.id}>
                  <DocumentCard asset={asset} busy={downloadingId === asset.id} onView={() => handleView(asset)} />
                </li>
              ))}
            </ul>
          </section>
        ))}

      {assets.data && published.length > 0 && (
        <Card className="bg-muted/40">
          <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">{t.pqrsPrompt}</p>
            <Button asChild variant="outline" className="min-h-11 w-fit sm:min-h-8">
              <Link to="/residente">{t.pqrsLink}</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function DocumentCard({ asset, busy, onView }: { asset: DocumentAsset; busy: boolean; onView: () => void }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-start gap-2 text-base">
          <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">{asset.title}</span>
        </CardTitle>
        <CardDescription>
          {asset.currentVersion ? t.version(asset.currentVersion.versionNo) : documentosEs.detail.noVersion} ·{" "}
          {t.updatedOn(formatDateTime(asset.updatedAt))}
        </CardDescription>
      </CardHeader>
      <CardFooter className="mt-auto">
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={onView} disabled={busy || !asset.currentVersion}>
          <Download aria-hidden />
          {busy ? documentosEs.detail.downloading : t.view}
        </Button>
      </CardFooter>
    </Card>
  );
}

function ResidenteSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <PageHeader title={t.title} description={t.description} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
