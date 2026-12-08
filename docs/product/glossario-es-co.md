# Glosario es-CO (producto)

Vocabulario canónico para copy, entidades y mensajes al usuario en Colombia.

| Término | Definición breve |
| --- | --- |
| Copropiedad | Conjunto sujeto a PH; instancia tenant. |
| Unidad / inmueble | Apartamento, local o parqueadero vinculado a coeficiente. |
| Copropietario | Titular; puede o no residir. |
| Residente | Persona que habita la unidad. |
| Administrador PH | Gestiona la operación; puede administrar varias copropiedades. |
| Cuota de administración | Obligación periódica de pago. |
| PQRS | Petición, queja, reclamo o sugerencia con radicado. |
| Portería | Punto de control de acceso y correspondencia. |
| Visitante | Ingreso temporal autorizado. |
| Control de acceso | Sistema que regula ingreso a puertas y zonas (tarjeta, biometría, facial, etc.). |
| Lector / dispositivo de acceso | Equipo físico (torniquete, facial, barrera) enlazado a una puerta lógica en GestiaPH. |
| Credencial de acceso | Medio autorizado (tarjeta, huella, rostro, PIN, QR temporal) asociado a una persona. |
| Evento de acceso | Registro de intento o paso (concedido, denegado, alarma) desde hardware. |
| Zona común | Área reservable (BBQ, salón, etc.). |
| Paquete / correspondencia | Envío recibido en portería para entregar a unidad (M4). |
| Orden de trabajo (OT) | Solicitud de mantenimiento correctivo o preventivo (M11). |
| Activo (patrimonio) | Bien común instalado (ascensor, bomba, etc.) en inventario M23. |
| Orden de compra (OC) | Autorización de compra a proveedor del conjunto (M24). |
| Asamblea | Reunión de copropietarios con quórum y acta. |
| Paz y salvo | Certificación de no adeudar cuotas (u otras obligaciones). |
| Colaborador / empleado del conjunto | Persona con contrato o relación laboral/operativa al servicio de la copropiedad (vigilancia, aseo, mantenimiento, etc.). |
| Turno | Franja programada de trabajo (ej. vigilancia 14:00–22:00). |
| Marcación | Registro de entrada, salida o pausa del colaborador. |
| Reloj checador | Equipo físico (huella, tarjeta o facial) que registra marcación; integrado vía **M39**. |
| Hora extra | Trabajo suplementario autorizado fuera de la jornada ordinaria (CST). |
| Recargo nocturno | Sobrecosto por trabajo en horario nocturno (referencia legal en motor **M39**). |
| Novedad de nómina | Concepto exportable (horas, recargos) hacia software de nómina externo. |
| Libro de asistencia | Registro consolidado de marcaciones por periodo para administración y auditoría. |
| Tablero de tareas | Vista Kanban/lista de órdenes de trabajo asignadas al equipo. |
| Minuta de vigilancia | Bitácora del turno de portería; debe ligarse al colaborador y turno. |
| Evaluación de desempeño | Ciclo formal de metas y competencias (supervisor/administrador). |
| Desprendible de pago | Comprobante de nómina del periodo (archivo o integración). |
| Expediente del colaborador | Documentos RH y historial laboral en la plataforma. |
| Empresa administradora | Firma que gestiona una o más copropiedades; cliente principal GestiaPH. |
| Estado de cuenta | Detalle de cargos y saldos de la unidad (cuota de administración y otros). |
| Cuota extraordinaria | Cargo aprobado fuera del presupuesto ordinario (asamblea/acta). |
| Acuerdo de pago | Plan formal para saldar mora (cuotas y condiciones). |
| Recaudo | Cobro efectivo de las cuotas (pasarela, PSE, etc.). |
| Comprobante de pago | Recibo digital tras pago aplicado en cartera. |
| PSE | Pagos Seguros en Línea (débito desde banco en Colombia). |
| Apple Pay | Wallet iOS; pago tokenizado desde la app residente (marca Apple). |
| Google Pay | Wallet Android; pago tokenizado desde la app residente (marca Google). |
| Factura electrónica | Documento tributario DIAN (XML UBL + CUFE/CUDE + representación gráfica). |
| DIAN | Dirección de Impuestos y Aduanas Nacionales (Colombia). |
| CUFE / CUDE | Código único de factura/documento electrónico. |
| NIIF | Normas Internacionales de Información Financiera (estados financieros). |
| Estado de situación financiera | Balance general bajo NIIF. |
| Notas a los estados financieros | Revelaciones que acompañan balance y resultados. |
| Paquete de asamblea | Informes financieros + gestión para reunión de copropietarios. |
| Balance firmado | Balance con firmas de representante legal, contador y revisor fiscal si aplica. |
| PUC | Plan único de cuentas (base del catálogo contable en Colombia). |
| Cartelería digital | Pantallas en áreas comunes del conjunto con contenido programado (módulo M20). |
| Lista de reproducción | Secuencia ordenada de slides o avisos en una pantalla. |
| Pantalla / reproductor | Dispositivo que muestra la cartelería (TV, kiosk o player dedicado). |
| Centro de contenidos | Interfaz web para gestionar pantallas y listas (M20). |
| Incidente de seguridad | Evento registrado en bitácora ampliada (M21). |
| Expediente jurídico | Carpeta digital de caso legal interno (M22). |
| Bien común / activo del conjunto | Equipo o bien de propiedad de la copropiedad (M23). |
| Proveedor | Tercero que presta servicio al conjunto (M24). |
| Comparendo | Notificación de presunta falta al reglamento (M25). |
| Póliza | Contrato de seguro del conjunto (M26). |
| Siniestro | Reclamación ante aseguradora (M26). |
| Vitrine de profissionais | Catálogo agregado de prestadores autorizados por área, derivado de cadastros M24 (M27). |
| Administradora licenciada | Empresa administradora con ficha verificable en directorio GestiaPH para conjuntos (M28). |
| Portal de transparencia | Módulo M32: publicación al residente de rendición **aprobada** del conjunto (niveles mínimo/estándar/ampliado). |
| Prestación de cuentas (administradora) | Informe M32 Parte C: empresa administradora rinde cuentas al **consejo/asamblea** del conjunto (honorarios, SLA); distinto de la rendición de gastos del PH. |
| Rendición de cuentas (conjunto) | Informe M32 Parte A: gestión financiera y operativa del conjunto ante consejo, asamblea y residentes. |
| Presidente del consejo | Máxima autoridad del consejo de administración en GestiaPH (`presidente_consejo`); aprueba con quórum M36. |
| Consejero de administración | Miembro del consejo con acceso shell **DB-D** (`consejero`). |
| Revisor fiscal | Profesional independiente con rol `revisor_fiscal`; firma balance y export compliance M34. |
| Contenido patrocinado | Anuncio o oferta identificado como publicidad; requiere aprobación del conjunto (M29, M30). |
| Parceiro del conjunto | Comercio o prestador con oferta activa en la app residente, contratado vía campaña Ads (M30). |
| Inventario publicitario | Plazas disponibles (app, cartelería M20, vitrine M27) para campañas M29. |
| Talento humano | Departamento de colaboradores del conjunto o administradora (DPT-05); preferir sobre «RH» solo en textos internos. |
| Cuota de administración | Cargo periódico por unidad en propiedad horizontal (no «condominio fee»). |
| Empresa administradora | Firma que presta administración a una o más copropiedades. |
| Cliente GestiaPH | Quien contrata la licencia SaaS (administradora o copropiedad directa). |
| GestiaPH | Nombre comercial del producto en UI, contratos y marketing; no usar codinomes internos retirados. |
| Cliente operativo | Copropiedad gestionada por una administradora dentro de la plataforma. |
| Portfolio | Vista agregada de varias copropiedades (dashboard director). |
| Copropiedad activa | Conjunto seleccionado para operar en el día a día (dashboard administrador). |
| Traspaso de administradora | Cambio de empresa administradora que gestiona una copropiedad, con migración de datos en GestiaPH (M31). |
| Administradora saliente / entrante | Quien deja o asume la gestión de un conjunto en un traspaso M31. |

Código y logs: inglés. **UI, emails y PDFs al cliente:** es-CO según [mercado-inicial-colombia.md](mercado-inicial-colombia.md).

---

# Glosario es-CO (producto)

Vocabulario canónico para copy, entidades y mensajes al usuario en Colombia.

| Término | Definición breve |
| --- | --- |
| Copropiedad | Conjunto sujeto a PH; instancia tenant. |
| Unidad / inmueble | Apartamento, local o parqueadero vinculado a coeficiente. |
| Copropietario | Titular; puede o no residir. |
| Residente | Persona que habita la unidad. |
| Administrador PH | Gestiona la operación; puede administrar varias copropiedades. |
| Cuota de administración | Obligación periódica de pago. |
| PQRS | Petición, queja, reclamo o sugerencia con radicado. |
| Portería | Punto de control de acceso y correspondencia. |
| Visitante | Ingreso temporal autorizado. |
| Zona común | Área reservable (BBQ, salón, etc.). |
| Paquete / correspondencia | Envío recibido en portería para entregar a unidad. |
| Orden de trabajo (OT) | Solicitud de mantenimiento correctivo o preventivo. |
| Activo (patrimonio) | Bien común instalado (ascensor, bomba, etc.). |
| Orden de compra (OC) | Autorización de compra a proveedor del conjunto. |
| Asamblea | Reunión de copropietarios con quórum y acta. |
| Paz y salvo | Certificación de no adeudar cuotas (u otras obligaciones). |

Código y logs: inglés. **UI, emails y PDFs al cliente:** es-CO según [mercado-inicial-colombia.md](mercado-inicial-colombia.md).