// Single source for navigation labels. Header, footer and legal pages render from here,
// so a section is never named one way in the header and another way in the footer.
export interface NavLink {
  href: string;
  label: string;
}

export const sectionLinks = [
  { id: "como", label: "Cómo funciona" },
  { id: "modulos", label: "Módulos" },
  { id: "perfiles", label: "Perfiles" },
  { id: "piloto", label: "Piloto" },
  { id: "confianza", label: "Datos y accesos" },
  { id: "preguntas", label: "Preguntas" },
] as const;

export const headerNav = (home = ""): NavLink[] =>
  sectionLinks.map(({ id, label }) => ({ href: `${home}#${id}`, label }));

export const footerNav = headerNav;
