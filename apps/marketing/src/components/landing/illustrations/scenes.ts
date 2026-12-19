import CalendarioScene from "./CalendarioScene.astro";
import ConsejoScene from "./ConsejoScene.astro";
import ConversacionScene from "./ConversacionScene.astro";
import InvitacionScene from "./InvitacionScene.astro";
import MantenimientoScene from "./MantenimientoScene.astro";
import PaqueteriaScene from "./PaqueteriaScene.astro";
import PorteriaScene from "./PorteriaScene.astro";
import PqrsScene from "./PqrsScene.astro";
import ReservasScene from "./ReservasScene.astro";
import ServicioScene from "./ServicioScene.astro";
import UnidadesScene from "./UnidadesScene.astro";

// Scene registry. The page data picks a scene by key, so renaming or reordering an item never moves its scene.
const scenes = {
  calendario: CalendarioScene,
  consejo: ConsejoScene,
  conversacion: ConversacionScene,
  invitacion: InvitacionScene,
  mantenimiento: MantenimientoScene,
  paqueteria: PaqueteriaScene,
  porteria: PorteriaScene,
  pqrs: PqrsScene,
  reservas: ReservasScene,
  servicio: ServicioScene,
  unidades: UnidadesScene,
};

export type SceneKey = keyof typeof scenes;

// astro build does not type-check, so an unknown key must fail the build here instead of dropping the scene.
export function getScene(key: SceneKey) {
  if (!Object.hasOwn(scenes, key)) throw new Error(`Unknown landing scene key: ${key}`);
  return scenes[key];
}
