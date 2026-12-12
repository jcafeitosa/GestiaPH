import { useLocation } from "react-router-dom";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { plataformaAreasEs } from "@/locales/es-CO/plataforma-areas.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { PLATAFORMA_AREAS } from "../areas.ts";

/** Shell for one platform area. It calls no API: it shows what the area owns and which module will fill it. */
export default function PlataformaAreaPage() {
  const { pathname } = useLocation();
  const area = PLATAFORMA_AREAS.find((a) => a.path === pathname);
  if (!area) return <StateMessage variant="empty" message={plataformaAreasEs.unknown} />;
  return (
    <>
      <PageHeader title={area.label} description={area.description} />
      <Card>
        <CardHeader>
          <CardTitle>{`${plataformaAreasEs.status}: ${area.module}`}</CardTitle>
          <CardDescription>{plataformaAreasEs.pending}</CardDescription>
        </CardHeader>
        <CardContent>
          <StateMessage variant="empty" message={plataformaAreasEs.empty} />
        </CardContent>
      </Card>
    </>
  );
}
