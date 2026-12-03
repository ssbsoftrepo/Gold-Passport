import { render, screen } from "@testing-library/react-native";
import { I18nProvider, translate } from "@/lib/i18n";
import LotDetail from "@/app/lot/[lotId]";
import MinerHome from "@/app/miner/index";
import Payments from "@/app/miner/payments";
import TransporterHome from "@/app/transporter/index";

// A store build for the phase 2 release: the miner's batches; transport and the plant come later.
jest.mock("@/lib/features", () => {
  const actual = jest.requireActual("@/lib/features");
  return { ...actual, isEnabled: (feature: string) => actual.isEnabled(feature, 2) };
});
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ lotId: "l1" }),
  // Screens load when focused; in a test, load once on mount.
  useFocusEffect: (effect: () => void) => jest.requireActual("react").useEffect(effect, [effect]),
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  api: { GET: jest.fn(), POST: jest.fn() },
}));
jest.mock("@/lib/session", () => ({
  useSession: () => ({ user: { displayName: "Rosa Quispe", phone: "+51987654321", role: "MINER" }, signOut: jest.fn() }),
}));
jest.mock("@/lib/outbox", () => ({
  useOutbox: () => ({ items: [], onSynced: () => () => {}, submit: jest.fn(), syncing: false, syncNow: jest.fn() }),
}));

const mockApi = (jest.requireMock("@/lib/api") as { api: Record<"GET" | "POST", jest.Mock> }).api;
const t = (key: string) => translate("es", key);
const ok = (data: unknown) => Promise.resolve({ data, response: { ok: true } });

const lot = {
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
  minerLabName: "Laboratorio Andino",
  minerLabReportFileId: "f1",
  verifiedWeightGrams: null,
  verifiedPurityPct: null,
  evidence: [],
  createdAt: "2026-10-20T10:00:00Z",
  completedAt: "2026-10-20T11:00:00Z",
  updatedAt: "2026-10-21T10:00:00Z",
};

async function show(ui: React.ReactElement) {
  await render(<I18nProvider>{ui}</I18nProvider>);
}

beforeEach(() => jest.clearAllMocks());

it("opens the miner on their batches", async () => {
  mockApi.GET.mockReturnValue(ok([lot]));
  await show(<MinerHome />);
  expect(await screen.findByText("GP-7K2M9QXA")).toBeTruthy();
  expect(screen.getByText(t("lots.new"))).toBeTruthy();
  expect(screen.queryByText(t("soon.title"))).toBeNull();
});

it("tells the miner a ready batch waits for transport, without promising the public passport", async () => {
  mockApi.GET.mockReturnValue(ok(lot));
  await show(<LotDetail />);
  expect(await screen.findByText(t("lot.transportSoon"))).toBeTruthy();
  expect(screen.getByText(t("lot.codeHint"))).toBeTruthy();
  expect(screen.queryByText(t("lot.passportHint"))).toBeNull();
});

it("keeps payments closed", async () => {
  await show(<Payments />);
  expect(await screen.findByText(t("soon.notYet"))).toBeTruthy();
});

it("tells an approved transporter that trips are coming", async () => {
  await show(<TransporterHome />);
  expect(await screen.findByText(t("soon.title"))).toBeTruthy();
  expect(screen.getByText(t("soon.bodyTrips"))).toBeTruthy();
});
