import type { Schemas } from "./api";
import { isEnabled, type Feature } from "./features";

type Status = Schemas["LotStatus"];

/** The statuses a lot can reach in this release: transport (phase 3) and the plant (phase 4) add theirs. */
export function lotStatuses(enabled: (f: Feature) => boolean = isEnabled): Status[] {
  return [
    "OPEN", "COMPLETED", "READY_FOR_TRANSPORT",
    ...(enabled("transport") ? (["ASSIGNED_TO_TRANSPORT", "IN_TRANSIT", "DELIVERED"] as Status[]) : []),
    ...(enabled("plantFlow") ? (["LAB_DISCREPANCY", "LAB_APPROVED", "SETTLED"] as Status[]) : []),
  ];
}
