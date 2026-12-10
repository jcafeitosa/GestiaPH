import {
  isNullableRoutineResultDestination,
  isRoutineResultConnectionOptions,
  isRoutineResultDeliveries,
} from "@gestiaph/contracts/ipc";
import { guardedDecoder } from "@gestiaph/contracts/ipc-decoding";

export const decodeRoutineResultOptions = guardedDecoder(
  isRoutineResultConnectionOptions,
  "routine result options response",
);
export const decodeRoutineResultDestination = guardedDecoder(
  isNullableRoutineResultDestination,
  "routine result destination response",
);
export const decodeRoutineResultDeliveries = guardedDecoder(
  isRoutineResultDeliveries,
  "routine result deliveries response",
);
