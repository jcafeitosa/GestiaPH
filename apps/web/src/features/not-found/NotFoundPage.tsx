import { Link } from "react-router-dom";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { Button } from "@/ui/button.tsx";
import { esCO } from "@/locales/es-CO.ts";

export default function NotFoundPage() {
  return (
    <div className="space-y-6">
      <PageHeader title={esCO.notFound.title} description={esCO.notFound.description} />
      <Button asChild>
        <Link to="/">{esCO.notFound.backHome}</Link>
      </Button>
    </div>
  );
}
