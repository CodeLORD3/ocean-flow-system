import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { MailIntakePanel } from "@/components/purchase/MailIntakePanel";
import { supplierDocumentsForView } from "@/hooks/useSupplierDocuments";
import { setSupplierDocumentQueueStatus, type SupplierDocument } from "@/lib/supplierDocumentIntake";

const state = vi.hoisted(() => ({ documents: [] as any[], updates: [] as any[], deny: false, approveDelivery: vi.fn(), approveInvoice: vi.fn(), match: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  let update: any; let id: string;
  const chain: any = {
    select: () => chain, order: () => chain, limit: async () => ({ data: state.documents, error: null }),
    update: (payload: any) => { update = payload; return chain; },
    eq: (_key: string, value: string) => { id = value; return chain; },
    single: async () => {
      if (state.deny) return { data: null, error: { message: "Behörighet saknas" } };
      state.updates.push({ id, ...update });
      state.documents = state.documents.map(doc => doc.id === id ? { ...doc, ...update } : doc);
      return { data: { id }, error: null };
    },
  }; return chain;
} } }));
vi.mock("@/hooks/useSupplierDocuments", async (original) => ({
  ...await original<typeof import("@/hooks/useSupplierDocuments")>(),
  useMailMessages: () => ({ data: [] }), useMailSenders: () => ({ data: [] }), useMailRuns: () => ({ data: [] }),
  useMailIntakeActions: () => ({ runIntake: {}, runFortnoxIntake: {}, saveSender: {}, removeSender: {}, ignoreMessage: {}, setDocumentSupplier: {}, releaseDuplicate: {}, invalidate: vi.fn() }),
}));
vi.mock("@/lib/supplierDocumentIntake", async original => ({
  ...await original<typeof import("@/lib/supplierDocumentIntake")>(),
  approveDeliveryNote: state.approveDelivery, approveInvoice: state.approveInvoice, matchInvoiceToLots: state.match,
}));
vi.mock("@/hooks/useProducts", () => ({ useProducts: () => ({ data: [{ id: "product" }] }) }));
vi.mock("@/hooks/useSuppliers", () => ({ useSuppliers: () => ({ data: [{ id: "supplier", name: "Nature Food Sweden AB" }] }) }));
vi.mock("@/hooks/useSizeGrades", () => ({ useSizeGrades: () => ({ data: [] }) }));
vi.mock("@/components/purchase/SupplierCandidatesPanel", () => ({ SupplierCandidatesPanel: () => null }));
vi.mock("@/components/purchase/MailFailuresList", () => ({ useMailFailures: () => ({ data: [] }), MailFailuresList: () => null }));
vi.mock("@/lib/signedStorage", () => ({ resolveStorageUrl: async () => "https://example.org/file.pdf" }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const documentRow = (id: string, extra: Partial<SupplierDocument> = {}) => ({
  id, storage_path: `${id}.pdf`, file_name: `${id}.pdf`, doc_type: "faktura", status: "utkast", parse_status: "tolkad", supplier_id: "supplier", document_number: "27198", created_at: new Date().toISOString(), parsed: { document: { supplier_name: "Nature Food Sweden AB" }, lines: [] }, ...extra,
} as SupplierDocument);
const mount = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><MailIntakePanel /></MemoryRouter></QueryClientProvider>);
  return client;
};

beforeEach(() => { cleanup(); vi.clearAllMocks(); state.documents = []; state.updates = []; state.deny = false; state.match.mockResolvedValue([]); });

describe("supplier document queue filters", () => {
  it("shows only interpreted drafts in Väntar på attest", () => {
    const docs = [documentRow("draft"), documentRow("action", { status: "behover_atgard" }), documentRow("unparsed", { parse_status: "fel" }), documentRow("approved", { status: "attesterad" })];
    expect(supplierDocumentsForView(docs, "drafts").map(d => d.id)).toEqual(["draft"]);
  });
  it("shows behover_atgard only in Behöver åtgärd", () => {
    expect(supplierDocumentsForView([documentRow("draft"), documentRow("action", { status: "behover_atgard" })], "needs-action").map(d => d.id)).toEqual(["action"]);
  });
});

describe("mail intake queue transitions", () => {
  it.each(["faktura", "kreditnota", "foljesedel"])("moves a failed %s out of the queue and allows retry", async doc_type => {
    state.documents = [documentRow("first", { doc_type }), documentRow("next", { doc_type: "foljesedel" })];
    state.approveDelivery.mockRejectedValue(new Error("Följesedel kunde inte attesteras."));
    mount();
    await screen.findByText("first.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Attestera" }));
    await screen.findByText("next.pdf");
    const reason = doc_type === "foljesedel" ? "Följesedel kunde inte attesteras." : "Inga preliminära partier matchade fakturan.";
    expect(state.updates).toEqual([{ id: "first", status: "behover_atgard", reject_reason: reason }]);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Behöver åtgärd/ }), { button: 0, ctrlKey: false });
    await screen.findByText(reason);
    fireEvent.click(screen.getByRole("button", { name: "Skicka till attest igen" }));
    await waitFor(() => expect(state.updates[1]).toEqual({ id: "first", status: "utkast", reject_reason: null }));
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Väntar på attest/ }), { button: 0, ctrlKey: false });
    await screen.findByText("first.pdf");
  });
  it("moves an invoice finalization failure to needs-action", async () => {
    state.documents = [documentRow("first"), documentRow("next")];
    state.match.mockResolvedValue([{ lotId: "lot" }]);
    state.approveInvoice.mockRejectedValue(new Error("Priset kunde inte fastställas."));
    mount(); await screen.findByText("first.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Attestera" }));
    await screen.findByText("next.pdf");
    expect(state.updates[0]).toEqual({ id: "first", status: "behover_atgard", reject_reason: "Priset kunde inte fastställas." });
  });
  it.each(["utkast", "behover_atgard"])("rejects %s using the shared dialog and entered reason", async status => {
    state.documents = [documentRow("first", { status })]; mount();
    if (status === "behover_atgard") fireEvent.mouseDown(screen.getByRole("tab", { name: /Behöver åtgärd/ }), { button: 0, ctrlKey: false });
    await screen.findByText("first.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Avvisa" }));
    fireEvent.change(screen.getByLabelText("Orsak till avvisning"), { target: { value: "Fel dokument" } });
    const dialog = screen.getByRole("dialog");
    fireEvent.click([...dialog.querySelectorAll("button")].filter(button => button.textContent === "Avvisa")[0]);
    await waitFor(() => expect(state.updates).toEqual([{ id: "first", status: "avvisad", reject_reason: "Fel dokument" }]));
  });
  it("does not pretend a denied status update succeeded", async () => {
    state.deny = true;
    await expect(setSupplierDocumentQueueStatus("first", "behover_atgard", "Attestfel")).rejects.toEqual({ message: "Behörighet saknas" });
    expect(state.updates).toEqual([]);
  });
});
