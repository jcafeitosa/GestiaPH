// Walkie-talkie channels for staff (M65 §8b, slice 10). The first increment ships a fixed channel list. Admin-configurable
// channels per coproperty need a table and come in a later migration. Channel ids are UUID v4 so they fit buildRoomName.
export const WALKIE_CHANNELS = [
  { id: "a0000001-0000-4000-8000-000000000001", name: "general" },
  { id: "a0000001-0000-4000-8000-000000000002", name: "maintenance" },
  { id: "a0000001-0000-4000-8000-000000000003", name: "cleaning" },
  { id: "a0000001-0000-4000-8000-000000000004", name: "security" },
  { id: "a0000001-0000-4000-8000-000000000005", name: "porteria" },
] as const;

export function isWalkieChannel(id: string): boolean {
  return WALKIE_CHANNELS.some((c) => c.id === id.toLowerCase());
}
