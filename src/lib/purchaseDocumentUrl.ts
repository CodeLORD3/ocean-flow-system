import { supabase } from '@/integrations/supabase/client';

/** Sign only the original belonging to a report the caller can read. */
export async function getPurchaseDocumentUrl(reportId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('purchase-document-url', { body: { reportId } });
  if (error) {
    const response = error.context;
    if (response instanceof Response) {
      const details = await response.json().catch(() => null);
      if (typeof details?.error === 'string') throw new Error(details.error);
    }
    throw new Error('Originaldokumentet kunde inte hämtas. Kontrollera din inloggning och försök igen.');
  }
  if (typeof data?.url !== 'string') throw new Error('Dokumenttjänsten returnerade ingen fil. Försök igen.');
  return data.url;
}
