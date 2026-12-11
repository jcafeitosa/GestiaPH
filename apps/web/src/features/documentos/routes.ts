import { FileText } from "lucide-react";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute } from "../types.ts";
import { RESIDENT_ROLES, STAFF_DOCUMENT_ROLES } from "./rules.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/documentos",
    load: () => import("./pages/DocumentosPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.documentos, icon: FileText, roles: STAFF_DOCUMENT_ROLES, order: 5 },
  },
  {
    path: "/documentos/:id",
    load: () => import("./pages/DocumentoDetailPage.tsx"),
    access: "app",
  },
  {
    path: "/residente/documentos",
    load: () => import("./pages/ResidenteDocumentosPage.tsx"),
    access: "app",
    nav: { group: "residente", label: esCO.shell.items.documentosResidente, icon: FileText, roles: RESIDENT_ROLES, order: 2 },
  },
];
