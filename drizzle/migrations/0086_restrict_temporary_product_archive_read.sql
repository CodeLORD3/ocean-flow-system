DROP POLICY IF EXISTS "tpa read" ON public.temporary_product_archive;
CREATE POLICY "tpa read" ON public.temporary_product_archive FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.is_platform_admin((select auth.uid()))));