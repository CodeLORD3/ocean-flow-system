import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SupplierDocument } from "@/lib/supplierDocumentIntake";

/** Shared view filters for the mail intake queue. */
export function supplierDocumentsForView(documents: SupplierDocument[], view: "drafts" | "needs-action") {
  return documents.filter((doc) => view === "needs-action"
    ? doc.status === "behover_atgard"
    : doc.status === "utkast" && doc.parse_status === "tolkad" && doc.doc_type !== "paminnelse");
}

export interface MailSender {
  id: string;
  pattern: string;
  kind: string;
  supplier_id: string | null;
  legal_entity_id: string | null;
  active: boolean;
  note: string | null;
  is_portal: boolean;
}

export interface MailMessage {
  id: string;
  message_id: string;
  from_email: string | null;
  from_name: string | null;
  subject: string | null;
  sent_at: string | null;
  received_at: string;
  status: string;
  attachment_count: number;
  supplier_id: string | null;
  error: string | null;
}

export interface MailRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  ok: boolean;
  folder: string | null;
  fetched: number;
  stored: number;
  skipped: number;
  unread_without_attachment: number;
  error: string | null;
}

export function useSupplierDocuments() {
  return useQuery({
    queryKey: ["supplier-documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("supplier_documents")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []) as unknown as SupplierDocument[];
    },
  });
}

export function useMailSenders() {
  return useQuery({
    queryKey: ["mail-intake-senders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mail_intake_senders")
        .select("*")
        .order("pattern");
      if (error) throw error;
      return (data ?? []) as unknown as MailSender[];
    },
  });
}

export function useMailMessages() {
  return useQuery({
    queryKey: ["mail-intake-messages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mail_intake_messages")
        .select("*")
        .order("received_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as MailMessage[];
    },
  });
}

export function useMailRuns() {
  return useQuery({
    queryKey: ["mail-intake-runs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mail_intake_runs")
        .select("*")
        // Fortnox-inkorgens körningar loggas i samma tabell men är inte mailkorgen.
        .not("folder", "like", "fortnox:%")
        .order("started_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as unknown as MailRun[];
    },
    refetchInterval: 60_000,
  });
}

export function useMailIntakeActions() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["supplier-documents"] });
    qc.invalidateQueries({ queryKey: ["mail-intake-messages"] });
    qc.invalidateQueries({ queryKey: ["mail-intake-runs"] });
    qc.invalidateQueries({ queryKey: ["mail-intake-senders"] });
  };

  const runIntake = useMutation({
    mutationFn: async (opts: { folder?: string; move?: boolean } = {}) => {
      const { data, error } = await supabase.functions.invoke("mail-intake", { body: opts });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { fetched: number; stored: number; skipped: number; unread_without_attachment: number };
    },
    onSuccess: invalidate,
  });

  /** Hämtar digital post från Fortnox (Inbox, arkiv och leverantörsfakturor). */
  const runFortnoxIntake = useMutation({
    mutationFn: async (opts: { entity?: string; archive?: boolean; invoices?: boolean } = {}) => {
      const { data, error } = await supabase.functions.invoke("fortnox-inbox-intake", {
        body: { entity: "fsab-se", ...opts },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { fetched: number; stored: number; skipped: number; invoices: number };
    },
    onSuccess: invalidate,
  });

  const saveSender = useMutation({
    mutationFn: async (sender: Partial<MailSender> & { pattern: string }) => {
      const pattern = sender.pattern.trim().toLowerCase().replace(/^@/, "");
      const payload = {
        pattern,
        kind: sender.kind ?? (pattern.includes("@") ? "email" : "domain"),
        supplier_id: sender.supplier_id ?? null,
        is_portal: sender.is_portal ?? false,
        legal_entity_id: sender.legal_entity_id ?? null,
        active: sender.active ?? true,
        note: sender.note ?? null,
      };
      // Mönstret är unikt: finns raden redan uppdaterar vi den i stället för att
      // krocka mot unikindexet (annars misslyckades kopplingen tyst).
      let id = sender.id;
      if (!id) {
        const { data: existing } = await supabase
          .from("mail_intake_senders")
          .select("id")
          .eq("pattern", pattern)
          .maybeSingle();
        id = (existing as any)?.id;
      }
      const { error } = id
        ? await supabase.from("mail_intake_senders").update(payload).eq("id", id)
        : await supabase.from("mail_intake_senders").insert(payload);
      if (error) throw error;

      // Parkerade mejl från avsändaren ska lämna listan direkt när den kopplats
      // — annars ser kopplingen ut att inte göra något.
      if (pattern.includes("@")) {
        const { error: msgError } = await supabase
          .from("mail_intake_messages")
          .update({ status: "vitlistad", supplier_id: payload.supplier_id } as any)
          .eq("status", "okand_avsandare")
          .ilike("from_email", pattern);
        if (msgError) throw msgError;
      } else {
        const { error: msgError } = await supabase
          .from("mail_intake_messages")
          .update({ status: "vitlistad", supplier_id: payload.supplier_id } as any)
          .eq("status", "okand_avsandare")
          .ilike("from_email", `%@${pattern}`);
        if (msgError) throw msgError;
      }
    },
    onSuccess: invalidate,
  });


  const removeSender = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("mail_intake_senders").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const setDocumentSupplier = useMutation({
    mutationFn: async ({ id, supplier_id }: { id: string; supplier_id: string }) => {
      const { error } = await supabase.from("supplier_documents").update({ supplier_id }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const ignoreMessage = useMutation({
    mutationFn: async (id: string) => {
      // Vi läser tillbaka raden: utan träff har behörigheten stoppat ändringen
      // och då ska det bli ett tydligt fel i stället för att mejlet ligger kvar.
      const { data, error } = await supabase
        .from("mail_intake_messages")
        .update({ status: "ignorerad" })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Mejlet kunde inte ignoreras — du saknar behörighet.");
    },
    onSuccess: invalidate,
  });

  /**
   * Släpper ett dokument som felaktigt stoppats som dubblett tillbaka till
   * attestkorgen. Dokumentdatumet blir dokumentnummer så att spärren fungerar
   * framåt, och handlingen loggas i historiken.
   */
  const releaseDuplicate = useMutation({
    mutationFn: async (doc: { id: string; document_date?: string | null; file_name?: string | null }) => {
      const { error } = await supabase
        .from("supplier_documents")
        .update({
          status: "utkast",
          duplicate_of: null,
          document_number: doc.document_date ?? null,
          reject_reason: null,
        })
        .eq("id", doc.id);
      if (error) throw error;
      const { data: auth } = await supabase.auth.getUser();
      await supabase.from("activity_logs").insert({
        portal: "erp",
        action_type: "dubblett_slappt",
        entity_type: "supplier_document",
        entity_id: doc.id,
        description: `Släppte ${doc.file_name ?? "dokument"} från dubblettspärren till attest`,
        performed_by: auth?.user?.id ?? null,
        details: { document_date: doc.document_date ?? null },
      } as any);
    },
    onSuccess: invalidate,
  });

  return {
    runIntake,
    runFortnoxIntake,
    saveSender,
    removeSender,
    ignoreMessage,
    setDocumentSupplier,
    releaseDuplicate,
    invalidate,
  };
}

