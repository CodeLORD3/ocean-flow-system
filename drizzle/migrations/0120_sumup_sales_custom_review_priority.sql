DO $patch$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.sumup_process_sale(uuid)'::regprocedure) INTO def;
 def:=replace(def,'moves integer:=0;','unknown_count integer:=0; moves integer:=0;');
 def:=replace(def, 'review:=CASE WHEN unknown_unit THEN ''okand_enhet'' WHEN r->>''type''=''CUSTOM'' THEN ''okopplad''', 'IF unknown_unit THEN unknown_count:=unknown_count+1; END IF; review:=CASE WHEN r->>''type''=''CUSTOM'' THEN ''okopplad'' WHEN unknown_unit THEN ''okand_enhet''');
 def:=replace(def,'SET status=''bearbetad'',transaction_id=tx,processed_at=now(),last_error=NULL WHERE id=e.id;', 'SET status=''bearbetad'',transaction_id=tx,processed_at=now(),last_error=CASE WHEN unknown_count>0 THEN ''okand_enhet: ''||unknown_count||'' rader'' ELSE NULL END WHERE id=e.id;');
 EXECUTE def;
END $patch$;