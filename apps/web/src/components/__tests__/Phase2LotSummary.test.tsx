import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Schemas } from "@/lib/api";
import { I18nProvider, translate } from "@/lib/i18n";
import { LotSummary } from "../LotDetail";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// A build for the phase 2 release: the miner's batches, no transport, plant or public passport.
vi.mock("@/lib/features", async (original) => {
  const actual = await original<typeof import("@/lib/features")>();
  return { ...actual, isEnabled: (feature: Parameters<typeof actual.isEnabled>[0]) => actual.isEnabled(feature, 2) };
});

const t = (key: string) => translate("es", key);

const lot: Schemas["Lot"] = {
  id: "l1",
  code: "GP-7K2M9QXA",
  status: "READY_FOR_TRANSPORT",
  minerUserId: "m1",
  minerName: "Rosa Quispe",
  mineSiteName: "Mina Esperanza",
  description: null,
  transporterUserId: null,
  collectorUserId: null,
  custodianUserId: "m1",
  custodianRole: "MINER",
  currentTransportId: null,
  declaredWeightGrams: 150,
  declaredPurityPct: 92.5,
  minerLabName: null,
  minerLabReportFileId: null,
  verifiedWeightGrams: null,
  verifiedPurityPct: null,
  evidence: [],
  createdAt: "2026-10-20T10:00:00Z",
  completedAt: "2026-10-20T11:00:00Z",
  updatedAt: "2026-10-21T10:00:00Z",
};

it("shows PMD the miner's figures without the plant's lab or the public passport", () => {
  render(
    <I18nProvider>
      <LotSummary lot={lot} />
    </I18nProvider>,
  );
  expect(screen.getByText("GP-7K2M9QXA")).toBeTruthy();
  expect(screen.getByText(`${t("lot.declared")}: ${t("lot.purity")}`)).toBeTruthy();
  expect(screen.queryByText(`${t("lot.verified")}: ${t("lot.purity")}`)).toBeNull();
  expect(screen.queryByText(t("lot.publicPassport"))).toBeNull();
});
