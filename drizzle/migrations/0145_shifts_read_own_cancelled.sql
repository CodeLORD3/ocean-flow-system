-- Egna avbokade pass: endast läsning, endast den inloggades egna anställningar.
-- Behövs för att visa passet överstruket på frånvarodagen i det egna schemat.
CREATE POLICY "shifts employee read own cancelled" ON public.shifts
  FOR SELECT TO authenticated
  USING (status = 'cancelled' AND employee_id IN (SELECT public.my_employee_ids()));