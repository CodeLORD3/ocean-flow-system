CREATE OR REPLACE FUNCTION public.stamp_customer_order_dispatched() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
IF NEW.order_type IN ('leverans','postas') AND NEW.handed_over_at IS NOT NULL AND OLD.handed_over_at IS NULL AND NEW.dispatched_at IS NULL THEN NEW.dispatched_at:=now(); END IF;
RETURN NEW; END $$;