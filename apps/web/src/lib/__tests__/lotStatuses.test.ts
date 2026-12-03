import { describe, expect, it } from "vitest";
import { isEnabled, type Feature } from "../features";
import { lotStatuses } from "../lotStatuses";

const phase = (n: number) => (f: Feature) => isEnabled(f, n);

describe("lot statuses by release", () => {
  it("offers only the miner's statuses in phase 2", () => {
    expect(lotStatuses(phase(2))).toEqual(["OPEN", "COMPLETED", "READY_FOR_TRANSPORT"]);
  });

  it("adds transport in phase 3 and the plant in phase 4", () => {
    expect(lotStatuses(phase(3))).toHaveLength(6);
    expect(lotStatuses(phase(4))).toHaveLength(9);
  });
});
