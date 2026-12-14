// Cluster pages for organic search. Every claim is limited to what the product does today
// (see docs/marketing/plano-seo-90-dias.md §3): functions still in development are named as
// such, and no page promises legal deadlines, prices or fiscal compliance.
export interface ClusterSection {
  heading: string;
  paragraphs: string[];
  items?: { title: string; text: string }[];
}

export interface ClusterFaq {
  q: string;
  a: string;
}

export interface Cluster {
  slug: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  lead: string;
  sections: ClusterSection[];
  faqs: ClusterFaq[];
  related: string[];
}

export const clusters: Cluster[] = [
  {
    slug: "porteria-digital-propiedad-horizontal",
    title: "Portería digital para propiedad horizontal en Colombia",
    description:
      "Consulta de visitantes con hora de ingreso, novedades de seguridad por severidad y paquetes pendientes por unidad, con datos separados por copropiedad.",
    h1: "Portería digital para propiedad horizontal en Colombia",
    eyebrow: "Portería",
    lead: "Una portería que deja registro: quién ingresó, qué novedad se reportó y qué paquetes esperan entrega. La operación de cada conjunto queda separada de las demás.",
    sections: [
      {
        heading: "Qué puede hacer hoy la portería en GestiaPH",
        paragraphs: [
          "La portería consulta visitantes con hora de ingreso, registra novedades de seguridad con un nivel de severidad y ve los paquetes pendientes de entrega por unidad. Estas funciones están disponibles en el piloto; otras, como los turnos de portería, siguen en desarrollo y no se anuncian como disponibles.",
        ],
      },
      {
        heading: "Un registro por conjunto, no una libreta compartida",
        paragraphs: [
          "Cada copropiedad tiene su propio espacio de datos. La separación se aplica en la base de datos y se verifica con pruebas automáticas, y la administración asigna los roles: la portería no ve lo mismo que el consejo ni que un residente.",
          "Las invitaciones, su aceptación y los cambios de copropiedad quedan en un registro. Para entrar hay que confirmar el correo.",
        ],
      },
      {
        heading: "Cómo empieza el piloto",
        paragraphs: [
          "El piloto dura 60 días y no tiene costo para las copropiedades que participen. Antes de empezar se revisa el tamaño de su portafolio y las condiciones de conversión se dejan por escrito. No se instala nada: GestiaPH se usa desde el navegador.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿La portería digital reemplaza al portero?",
        a: "No. Es una herramienta de registro y consulta para el equipo de portería; no reemplaza a las personas ni decide por ellas.",
      },
      {
        q: "¿Se necesita hardware especial?",
        a: "No para usar GestiaPH. El control de acceso con hardware e IoT sigue en desarrollo y no hace parte de lo disponible en el piloto.",
      },
      {
        q: "¿Cada conjunto ve los datos de los otros?",
        a: "No. Cada copropiedad tiene su propio espacio de datos y cada persona ve solo lo que su rol permite.",
      },
    ],
    related: ["paqueteria-conjunto-residencial", "software-para-administradoras-multiconjunto"],
  },
  {
    slug: "pqrs-con-radicado-propiedad-horizontal",
    title: "PQRS con radicado para conjuntos en Colombia",
    description:
      "Cada petición, queja, reclamo o sugerencia recibe un número de radicado, con asunto, estado y seguimiento hasta el cierre. Sin prometer plazos legales.",
    h1: "PQRS con radicado para conjuntos en Colombia",
    eyebrow: "Atención",
    lead: "El radicado convierte una conversación suelta en un caso con número, responsable y estado. GestiaPH registra la PQRS y muestra su avance; no calcula plazos legales.",
    sections: [
      {
        heading: "Qué es el radicado de una PQRS",
        paragraphs: [
          "Es el número que identifica un caso dentro de una copropiedad. En GestiaPH el radicado es numérico, único por copropiedad y no se reutiliza. Con ese número la administración y el residente pueden referirse al mismo caso sin depender del chat o del correo.",
        ],
      },
      {
        heading: "Qué registra el producto hoy",
        paragraphs: [
          "Se puede radicar una PQRS, listar los casos, ver su detalle y actualizar su estado. Los estados disponibles incluyen radicado, en investigación, en trámite, cerrado y archivado. La consulta del estado se hace desde la sesión de la persona; el seguimiento público por número de radicado sigue en desarrollo.",
          "El sistema no determina plazos legales ni reemplaza el criterio jurídico de sus asesores.",
        ],
      },
      {
        heading: "Trazabilidad para el consejo",
        paragraphs: [
          "Cada caso conserva asunto, estado y seguimiento hasta el cierre. El consejo puede revisar qué se radicó y en qué estado está, y la administración decide quién atiende cada caso según su rol.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿GestiaPH calcula el plazo de respuesta de una PQRS?",
        a: "No. El sistema muestra y registra el estado del caso; no calcula plazos legales.",
      },
      {
        q: "¿El residente puede consultar su caso?",
        a: "Sí, desde su sesión, con el número de radicado. La consulta pública sin sesión sigue en desarrollo.",
      },
      {
        q: "¿El radicado se repite entre conjuntos?",
        a: "El radicado es único dentro de cada copropiedad, porque cada conjunto maneja su propio espacio de datos.",
      },
    ],
    related: ["porteria-digital-propiedad-horizontal", "gobierno-consejo-aprobaciones"],
  },
  {
    slug: "reservas-zonas-comunes",
    title: "Reservas de zonas comunes para su conjunto en Colombia",
    description:
      "Zonas comunes y reservas con hora de inicio, hora de fin y número de personas, con validación de aforo y de cruces de horario.",
    h1: "Reservas de zonas comunes para su conjunto en Colombia",
    eyebrow: "Espacios",
    lead: "Salón social, zonas deportivas y otras áreas comunes en un solo registro: fecha, hora y personas, sin depender de una cadena de mensajes.",
    sections: [
      {
        heading: "Qué hace hoy el módulo de reservas",
        paragraphs: [
          "Lista las zonas comunes y las reservas, y crea una reserva con hora de inicio, hora de fin y número de personas. Al crear, valida el aforo y que no haya sobreposición de horario.",
        ],
      },
      {
        heading: "Qué sigue en desarrollo",
        paragraphs: [
          "Los estados de la reserva (pendiente, confirmada, rechazada o cancelada), la aprobación manual, el aviso automático y el cobro siguen en desarrollo. No se anuncian como disponibles en el piloto.",
        ],
      },
      {
        heading: "Reglas del conjunto, responsabilidad del conjunto",
        paragraphs: [
          "GestiaPH registra la reserva; las reglas de uso, las sanciones y los cobros son decisiones de cada copropiedad y de su consejo. El personal del conjunto entra con el rol que la administración le asigne.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿Puedo cobrar una reserva en GestiaPH?",
        a: "El cobro de reservas sigue en desarrollo. El módulo actual registra la reserva con aforo y cruce de horario.",
      },
      {
        q: "¿Quién puede crear una reserva?",
        a: "Depende del rol que asigne la administración. El personal del conjunto y los residentes ven solo lo que su rol permite.",
      },
      {
        q: "¿Se evitan dos reservas a la misma hora?",
        a: "Sí. Al crear la reserva el sistema valida la sobreposición de horario y el aforo de la zona.",
      },
    ],
    related: ["porteria-digital-propiedad-horizontal", "software-para-administradoras-multiconjunto"],
  },
  {
    slug: "software-para-administradoras-multiconjunto",
    title: "Software para administradoras multiconjunto en Colombia",
    description:
      "Un acceso para varios conjuntos: la administradora cambia la copropiedad activa desde su sesión y estandariza portería, PQRS y reservas.",
    h1: "Software para administradoras multiconjunto en Colombia",
    eyebrow: "Administradora",
    lead: "Un acceso, varios conjuntos. La administradora entra una vez y cambia la copropiedad activa, sin abrir una cuenta por conjunto.",
    sections: [
      {
        heading: "Lo que hace hoy el modo multiconjunto",
        paragraphs: [
          "La sesión lista las membresías de la persona y permite cambiar la copropiedad activa. Portería, paquetería, reservas, PQRS y servicio al cliente se operan por copropiedad, con datos separados por conjunto.",
          "El panel agregado de todo el portafolio sigue en desarrollo. Mientras no exista, no se promete un tablero consolidado: se promete un acceso y una operación por conjunto.",
        ],
      },
      {
        heading: "Estandarizar sin mezclar datos",
        paragraphs: [
          "El mismo estándar de roles y de atención se aplica en cada conjunto, pero los datos no se cruzan: cada copropiedad tiene su propio espacio y la administración asigna los roles por persona.",
          "La administradora invita a cada persona por correo, define su rol y puede cambiar de conjunto sin compartir claves.",
        ],
      },
      {
        heading: "Preguntas antes de contratar un proveedor",
        paragraphs: [
          "Vale la pena preguntar: ¿los datos de cada conjunto están separados?, ¿quién puede ver el consolidado?, ¿qué funciones están disponibles hoy y cuáles en desarrollo?, ¿cómo se exportan los casos de PQRS y las reservas?",
          "GestiaPH responde esas preguntas con lo que existe en el producto y señala lo que aún no está disponible.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿Existe un panel consolidado de todos los conjuntos?",
        a: "Hoy hay un acceso compartido y cambio de copropiedad activa. El panel agregado del portafolio sigue en desarrollo.",
      },
      {
        q: "¿Cuántos conjuntos puede administrar una empresa?",
        a: "No hay un límite anunciado en el sitio; el piloto se dimensiona según el tamaño de su portafolio en la conversación inicial.",
      },
      {
        q: "¿Cada conjunto conserva sus datos separados?",
        a: "Sí. La separación por copropiedad se aplica en la base de datos y se verifica con pruebas automáticas.",
      },
    ],
    related: ["gobierno-consejo-aprobaciones", "pqrs-con-radicado-propiedad-horizontal"],
  },
  {
    slug: "gobierno-consejo-aprobaciones",
    title: "Consejo de administración: aprobaciones en Colombia",
    description:
      "Aprobaciones del consejo con registro de votos, calendario de vencimientos por área y roles propios para cada cargo. Sin prometer validez jurídica.",
    h1: "Consejo de administración: aprobaciones en Colombia",
    eyebrow: "Gobierno",
    lead: "El consejo deja de enterarse por chat: aprobaciones pendientes, votos registrados y vencimientos por área, cada uno con su rol.",
    sections: [
      {
        heading: "Registro de votos, no validez automática",
        paragraphs: [
          "GestiaPH registra los votos de una aprobación del consejo, un voto por votante. El registro no determina la validez de las decisiones ni de las asambleas: la quórum y el efecto jurídico siguen siendo una decisión del consejo y de sus asesores.",
        ],
      },
      {
        heading: "Calendario de vencimientos",
        paragraphs: [
          "El calendario de obligaciones muestra vencimientos por área para administración, consejo, revisor fiscal y contador. El sistema no calcula plazos legales: muestra las fechas cargadas por la administración.",
        ],
      },
      {
        heading: "Un rol para cada cargo",
        paragraphs: [
          "Cada cargo del consejo entra con su propio correo confirmado y ve lo que su rol permite. La administración asigna esos roles; el consejo no comparte una única clave.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿El voto en GestiaPH tiene validez jurídica automática?",
        a: "No. Es un registro de votos. La validez de las decisiones del consejo y de las asambleas no la determina el sistema.",
      },
      {
        q: "¿El calendario calcula los plazos legales?",
        a: "No. Muestra las fechas cargadas por la administración; no las calcula.",
      },
      {
        q: "¿El consejo puede usar GestiaPH sin la administración?",
        a: "El consejo entra con los roles que la administración le asigne. Las decisiones contables y jurídicas siguen en manos de sus asesores.",
      },
    ],
    related: ["pqrs-con-radicado-propiedad-horizontal", "software-para-administradoras-multiconjunto"],
  },
  {
    slug: "paqueteria-conjunto-residencial",
    title: "Control de paquetería para su conjunto en Colombia",
    description:
      "Paquetes pendientes de entrega por unidad, con el estado visible para portería y administración. El registro de recepción y entrega sigue en desarrollo.",
    h1: "Control de paquetería para su conjunto en Colombia",
    eyebrow: "Operación",
    lead: "Saber qué paquetes esperan entrega por unidad, sin llamar a la portería para preguntar. El registro completo de recepción y entrega sigue en desarrollo.",
    sections: [
      {
        heading: "Qué está disponible hoy",
        paragraphs: [
          "La consulta de paquetes pendientes por unidad. Portería y administración pueden ver qué está esperando entrega, dentro de la copropiedad correspondiente.",
        ],
      },
      {
        heading: "Qué sigue en desarrollo",
        paragraphs: [
          "El registro de recepción y de entrega, y el aviso automático al residente. Hasta que existan, no se anuncian como funciones disponibles.",
        ],
      },
      {
        heading: "Por qué importa el registro por unidad",
        paragraphs: [
          "Un paquete pendiente sin unidad asociada se pierde entre mensajes. El registro por unidad deja claro a quién corresponde cada entrega y permite revisar lo pendiente desde un mismo lugar.",
        ],
      },
    ],
    faqs: [
      {
        q: "¿El residente recibe un aviso automático cuando llega un paquete?",
        a: "El aviso automático sigue en desarrollo. Hoy está disponible la consulta de paquetes pendientes por unidad.",
      },
      {
        q: "¿Se registra la entrega del paquete?",
        a: "El registro de recepción y entrega sigue en desarrollo. El producto actual muestra los pendientes por unidad.",
      },
      {
        q: "¿La paquetería de un conjunto se mezcla con la de otro?",
        a: "No. Cada copropiedad tiene su propio espacio de datos.",
      },
    ],
    related: ["porteria-digital-propiedad-horizontal", "reservas-zonas-comunes"],
  },
];

export const clusterBySlug = new Map(clusters.map((cluster) => [cluster.slug, cluster]));
