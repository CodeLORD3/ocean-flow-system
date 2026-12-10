import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPurchaseDocumentUrl } from '@/lib/purchaseDocumentUrl';
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
describe('report-scoped original document access', () => {
  beforeEach(() => invoke.mockReset());
  it('requests a signed original by report ID, without a client-supplied storage path', async () => {
    invoke.mockResolvedValue({ data: { url: 'https://example.test/original' }, error: null });
    expect(await getPurchaseDocumentUrl('fe1e2e2c-dbb4-45b1-b597-bf7e7b19300e')).toBe('https://example.test/original');
    expect(invoke).toHaveBeenCalledWith('purchase-document-url', { body: { reportId: 'fe1e2e2c-dbb4-45b1-b597-bf7e7b19300e' } });
  });
  it('reports denied report access and returns no file URL', async () => {
    invoke.mockResolvedValue({ data: null, error: { context: new Response(JSON.stringify({ error: 'Rapporten saknas eller du har inte åtkomst till den.' }), { status: 403 }) } });
    await expect(getPurchaseDocumentUrl('other-report')).rejects.toThrow('du har inte åtkomst');
  });
  it('rejects an empty signing response', async () => {
    invoke.mockResolvedValue({ data: {}, error: null });
    await expect(getPurchaseDocumentUrl('report')).rejects.toThrow('ingen fil');
  });
});
