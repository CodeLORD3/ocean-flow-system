"""Read-only access regression. First sign in with lovable auth-session as a named staff member.
Run: python3 src/test/haccpRound1Access.browser.py --expect-sign true|false
Never signs a week: the RPC is called with an empty comment and must reject before writing.
"""
import argparse
import asyncio
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def run(expected):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/choose-portal', wait_until='domcontentloaded')
        await page.wait_for_timeout(1500)
        result = await page.evaluate('''async () => {
          const {supabase}=await import('/src/integrations/supabase/client.ts');
          const store='1426d0bb-dd09-46be-9d11-bc96d203eede';
          const ws='2026-11-30';
          const a=await supabase.rpc('haccp_week_can_sign',{_store_id:store});
          const b=await supabase.rpc('haccp_week_sign',{_store_id:store,_week_start:ws,_comment:''});
          const c=await supabase.rpc('haccp_week_get',{_store_id:store,_week_start:ws});
          return {can:a.data, denied:b.error?.message, readError:c.error?.message};
        }''')
        assert result['can'] is expected, 'Week signing permission must match the assigned responsible/deputy'
        assert result.get('readError') is None, 'Staff with store access must be able to read the current week'
        if expected:
            assert 'minst 10 tecken' in result['denied'], 'Empty comment must reject without signing'
        else:
            assert 'Bara HACCP-ansvarig' in result['denied'], 'Other staff must be denied server-side'
        print('PASS: current week readable, signing permission correct, no week was signed')
        await browser.close()

if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--expect-sign', choices=['true','false'], required=True)
    args=parser.parse_args()
    asyncio.run(run(args.expect_sign=='true'))
