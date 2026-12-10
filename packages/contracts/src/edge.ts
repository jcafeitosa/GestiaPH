import { z } from "zod";

// M71 P2: edge appliance pairing. The admin or porteria claims an appliance with the code it displays.
export const edgePairingClaimBodySchema = z.object({
  code: z.string().min(8).max(16),
  name: z.string().min(1).max(80),
});
export const edgePairingClaimedSchema = z.object({
  device: z.object({
    id: z.string().uuid(),
    name: z.string(),
    status: z.enum(["pending", "enrolled", "disabled"]),
  }).passthrough(),
});
