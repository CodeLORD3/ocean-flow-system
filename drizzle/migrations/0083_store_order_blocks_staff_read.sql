DROP POLICY IF EXISTS "store_order_blocks read" ON public.store_order_blocks;
DROP POLICY IF EXISTS "store_order_blocks admin write" ON public.store_order_blocks;
CREATE POLICY "store_order_blocks staff read" ON public.store_order_blocks FOR SELECT TO authenticated
  USING ((select public.is_staff()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "store_order_blocks admin insert" ON public.store_order_blocks FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "store_order_blocks admin update" ON public.store_order_blocks FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "store_order_blocks admin delete" ON public.store_order_blocks FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));