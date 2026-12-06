import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { catalogAuditValues, catalogDate, fetchSumupCatalog, readCatalogPages, fetchSumupCatalogProfiles, type CatalogDiff, type CatalogProfile } from "@/lib/sumupCatalog";
import type { Tables } from "@/integrations/supabase/types";
import { useSumupMapProduct } from "@/hooks/useSumupHealth";

export type SumupCatalogAudit = Tables<"sumup_catalog_audits">;
export function useSumupCatalogProfiles() {
  return useQuery({ queryKey: ["sumup-catalog-profiles"], queryFn: () => fetchSumupCatalogProfiles(supabase) });
}
export function useSumupCatalog(profile: CatalogProfile | undefined) {
  return useQuery({
    queryKey: ["sumup-catalog", profile?.merchant_code, profile?.store_id, profile?.country, profile?.currency, profile?.legal_entity_id, profile ? catalogDate(profile) : null],
    enabled: !!profile,
    queryFn: async () => {
      if (!profile) throw new Error("Välj SumUp-profil.");
      return fetchSumupCatalog(supabase, profile);
    },
  });
}
export function useSumupCatalogAudits(merchantCode: string | undefined, limit = 10) {
  return useQuery({
    queryKey: ["sumup-catalog-audits", merchantCode, limit], enabled: !!merchantCode,
    queryFn: async () => {
      if (!merchantCode) return [];
      const { data, error } = await supabase.from("sumup_catalog_audits").select("*").eq("merchant_code", merchantCode).order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}
export function useSaveCatalogAudit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { profile: CatalogProfile; filename: string; diff: CatalogDiff }) => {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Logga in för att spara avstämningen.");
      const { data, error } = await supabase.from("sumup_catalog_audits").insert(catalogAuditValues(input.profile, input.filename, input.diff, auth.user.id)).select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sumup-catalog-audits"] }),
  });
}

/** Only an explicit human selection may create or change a product mapping. */
export function useCatalogMapProduct() {
  const mapProduct = useSumupMapProduct();
  return useMutation({
    mutationFn: async (input: { merchantCode: string; name: string; sku: string | null; productId: string; unit: string }) => {
      const nameKey = input.name.replace(/\s+/g, " ").trim().toLowerCase();
      if (!nameKey) throw new Error("SumUp-raden saknar artikelnamn. Rätta raden i SumUp.");
      const { data: existing, error } = await supabase.from("sumup_product_map").select("id,product_id").eq("merchant_code", input.merchantCode).eq("external_name_key", nameKey).maybeSingle();
      if (error) throw error;
      if (existing?.product_id && existing.product_id !== input.productId) throw new Error("Namnet har redan en annan koppling. Granska den befintliga kopplingen i Mappning.");
      let id = existing?.id;
      if (!id) {
        const { data, error: insertError } = await supabase.from("sumup_product_map").insert({ merchant_code: input.merchantCode, external_name: input.name, external_sku: input.sku }).select("id").single();
        if (insertError) throw insertError;
        id = data.id;
      }
      await mapProduct.mutateAsync({ id, productId: input.productId, unit: input.unit });
    },
  });
}

export function useCatalogMappingSearch(term: string) {
  return useQuery({ queryKey: ["sumup-catalog-mapping-search", term], enabled: term.trim().length >= 2,
    queryFn: async () => {
      const results = await Promise.all(["sku", "name"].map(field => supabase.from("products").select("id,name,sku,unit").eq("active", true).ilike(field, `%${term.trim()}%`).order("name").limit(12)));
      for (const result of results) if (result.error) throw result.error;
      return [...new Map(results.flatMap(r => r.data ?? []).map(p => [p.id, p])).values()].slice(0, 12);
    },
  });
}
/** S1g: active products per category, for "Kategorier i kassan". */
export function useCatalogCategoryCounts() {
  return useQuery({ queryKey: ["sumup-catalog-category-counts"], queryFn: async () => {
    const rows = await readCatalogPages<{ category: string | null }>((a, b) => supabase.from("products").select("category").eq("active", true).order("id").range(a, b));
    return rows.reduce<Record<string, number>>((acc, r) => { if (r.category) acc[r.category] = (acc[r.category] ?? 0) + 1; return acc; }, {});
  } });
}
export function useIsCatalogAdmin() {
  return useQuery({ queryKey: ["sumup-catalog-admin"], queryFn: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    const [a, p] = await Promise.all([supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" }), supabase.rpc("is_platform_admin", { _user_id: data.user.id })]);
    return a.data === true || p.data === true;
  } });
}
export function useSetCatalogCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ category, inPos }: { category: string; inPos: boolean }) => {
      const { error } = await supabase.rpc("sumup_set_catalog_category", { _category: category, _in_pos: inPos });
      if (error) throw error;
    },
    onSuccess: () => Promise.all(["sumup-catalog", "butikspris-preview"].map(key => qc.invalidateQueries({ queryKey: [key] }))),
  });
}
