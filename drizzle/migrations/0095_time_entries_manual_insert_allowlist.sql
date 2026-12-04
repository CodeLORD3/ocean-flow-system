ALTER POLICY time_entries_manual_insert ON public.time_entries
  WITH CHECK (source = ANY (ARRAY['manual'::text, 'correction'::text]) AND (select public.can_forgotten_clock_out()));