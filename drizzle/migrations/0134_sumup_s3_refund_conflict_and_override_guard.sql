DO $$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.sumup_process_refund(text,jsonb)'::regprocedure) INTO d;
 d:=replace(d,'ON CONFLICT(source,external_id) DO NOTHING','ON CONFLICT(source,external_id) WHERE external_id IS NOT NULL DO NOTHING'); EXECUTE d;
 SELECT pg_get_functiondef('public.sumup_s3_item()'::regprocedure) INTO d;
 d:=replace(d,'IF price IS NULL OR price<=1 THEN RETURN NEW; END IF;','');
 d:=replace(d,'NEW.list_price_ore:=round(price*100);','IF price IS NULL OR price<=1 THEN RETURN NEW; END IF; NEW.list_price_ore:=round(price*100);'); EXECUTE d;
END $$;