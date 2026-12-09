// Module scope for the public site. Source: docs/programa/catalogo-modulos.md.
// Excluded until their external gates clear: marketplace and ads (G-MARKETPLACE, G-ADS),
// AI assistants (G-IA), biometric access (G-DPA-BIO).
// Approved sentences from docs/product/copy-marketing-interino-es-co.md are used verbatim where they exist.

export interface PlatformArea {
  title: string;
  items: string[];
}

export const platformAreas: PlatformArea[] = [
  {
    title: "Conjunto y residentes",
    items: [
      "Directorio de unidades, copropietarios y residentes",
      "Onboarding de conjuntos con carga de unidades",
      "Acceso y roles por copropiedad",
      "Mudanzas, censos de mascotas y vehículos",
      "Encuestas y votación ligera",
    ],
  },
  {
    title: "Portería y seguridad",
    items: [
      "Portería y control de acceso: visitantes, códigos QR y bitácora",
      "Paquetería y correspondencia",
      "Seguridad del conjunto: incidentes, rondas y emergencias",
      "Puertas y sensores con hardware compatible en pilotos",
      "Citofonía entre portería y residentes",
    ],
  },
  {
    title: "Atención y comunicaciones",
    items: [
      "PQRS con radicado y plazos configurables",
      "Atención en tres niveles: plataforma, administradora y conjunto",
      "Comunicaciones al conjunto",
      "Reservas de zonas comunes",
      "Cartelería digital en áreas comunes",
    ],
  },
  {
    title: "Cartera y finanzas",
    items: [
      "Cuotas y estados de cuenta",
      "Cobro en línea con recaudo trazable",
      "Conciliación de pagos con extractos bancarios",
      "Tesorería y caja menor",
      "Proveedores, contratos y facturas de proveedor",
    ],
  },
  {
    title: "Contabilidad y fiscal",
    items: [
      "Contabilidad y reportes para su contador",
      "Integración con facturación electrónica vía proveedor tecnológico certificado — según habilitación de su conjunto",
      "Calendario de obligaciones regulatorias",
      "Integración con sistemas contables existentes",
    ],
  },
  {
    title: "Asambleas y gobierno",
    items: [
      "Soporte documental para sesiones y actas en borrador",
      "Aprobaciones colegiadas y firma de documentos",
      "Documentos y contratos del conjunto",
      "Rendición de cuentas y licitaciones",
      "Compliance y auditoría",
    ],
  },
  {
    title: "Personal y operación",
    items: [
      "Órdenes de trabajo y mantenimiento",
      "Patrimonio y activos del conjunto",
      "Control de asistencia del personal con novedades",
      "Seguros y siniestros",
      "Convivencia y sanciones",
      "Gestión jurídica y seguimiento de expedientes",
    ],
  },
  {
    title: "Reportes y plataforma",
    items: [
      "Dashboards ejecutivos y reportes",
      "Cambio de administradora con consentimiento de las partes",
      "Aplicaciones para residentes y personal en iOS y Android",
      "Aplicación de escritorio",
      "Integración con Google Workspace",
    ],
  },
];
