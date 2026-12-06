import { describe, expect, it } from 'vitest';
import { fetchMemberLabels, memberLabels } from '../../supabase/functions/_shared/sumupMembers';

describe('SumUp members', () => {
  it('keeps only user id and name or email', () => {
    expect(memberLabels({ members: [{ user_id: 'a', first_name: 'Ada', last_name: 'Lind', secret: 'discard' }, { user_id: 'b', email: 'b@example.test' }, { name: 'No id' }] }))
      .toEqual([{ user_id: 'a', label: 'Ada Lind' }, { user_id: 'b', label: 'b@example.test' }]);
  });
  for (const status of [401, 403, 404]) it(`${status} reports permission required without throwing`, async () => {
    const request = (async () => new Response('not returned', { status })) as typeof fetch;
    expect(await fetchMemberLabels('profile', 'test-only', request)).toEqual({ requires_permission: true, http_status: status, labels: [] });
  });
});