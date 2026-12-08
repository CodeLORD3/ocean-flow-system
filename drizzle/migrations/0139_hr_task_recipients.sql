CREATE TABLE public.hr_recipients (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.hr_recipients TO authenticated;
GRANT ALL ON public.hr_recipients TO service_role;
ALTER TABLE public.hr_recipients ENABLE ROW LEVEL SECURITY;
CREATE POLICY hr_recipients_read_self ON public.hr_recipients
  FOR SELECT TO authenticated USING (user_id = auth.uid());
INSERT INTO public.hr_recipients (user_id)
VALUES ('d6283246-763f-436f-b393-1b919a264503');

CREATE OR REPLACE FUNCTION public.hr_notify(
  _employee_id uuid, _template_key text, _category text,
  _payload jsonb DEFAULT '{}'::jsonb, _dedupe_key text DEFAULT NULL::text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _pref public.hr_notification_preferences;
  _entity text;
  _uid uuid;
  _email text;
  _phone text;
  _n integer := 0;
  _recent integer;
  _hr_uid uuid;
  _name text;
  _body text;
  _inserted integer;
BEGIN
  IF _template_key = ANY (ARRAY['sick_day15','karens_warning','vacation_expiry','las_probation','las_conversion','absence_pending']) THEN
    SELECT concat_ws(' ', first_name, last_name) INTO _name
      FROM public.employees WHERE id = _employee_id;
    IF _name IS NULL OR btrim(_name) = '' THEN
      RAISE EXCEPTION 'Den berörda personens namn saknas';
    END IF;
    _body := CASE _template_key
      WHEN 'sick_day15' THEN 'HR-påminnelse'
      WHEN 'karens_warning' THEN 'HR-varning'
      WHEN 'vacation_expiry' THEN 'Semester att planera'
      WHEN 'las_probation' THEN 'Anställning att se över'
      WHEN 'las_conversion' THEN 'Anställning att se över'
      WHEN 'absence_pending' THEN 'Ansökan att behandla'
    END || ': ' || _name;
    FOR _hr_uid IN SELECT user_id FROM public.hr_recipients ORDER BY user_id LOOP
      INSERT INTO public.hr_notifications
        (employee_id, user_id, channel, category, template_key, payload, body, dedupe_key)
      VALUES (_employee_id, _hr_uid, 'in_app', _category, _template_key,
        COALESCE(_payload, '{}'::jsonb) || jsonb_build_object('employee_name', _name), _body,
        CASE WHEN _dedupe_key IS NULL THEN NULL ELSE _dedupe_key || ':in_app:hr:' || _hr_uid::text END)
      ON CONFLICT DO NOTHING;
      GET DIAGNOSTICS _inserted = ROW_COUNT;
      _n := _n + _inserted;
    END LOOP;
    RETURN _n;
  END IF;

  SELECT e.legal_entity_id INTO _entity FROM public.employments e
   WHERE e.employee_id = _employee_id ORDER BY e.is_active DESC LIMIT 1;
  SELECT s.user_id INTO _uid FROM public.staff s
   JOIN public.employees em ON em.staff_id = s.id WHERE em.id = _employee_id LIMIT 1;
  SELECT email, phone INTO _email, _phone FROM public.employees WHERE id = _employee_id;

  SELECT * INTO _pref FROM public.hr_notification_preferences
   WHERE employee_id = _employee_id AND category = _category;
  IF _pref.id IS NULL THEN
    SELECT * INTO _pref FROM public.hr_notification_preferences
     WHERE employee_id IS NULL AND legal_entity_id IS NOT DISTINCT FROM _entity AND category = _category;
  END IF;
  SELECT count(*)::int INTO _recent FROM public.hr_notifications
   WHERE employee_id = _employee_id AND template_key = _template_key
     AND created_at > now() - interval '1 hour';
  INSERT INTO public.hr_notifications (employee_id, user_id, channel, category, template_key, payload, dedupe_key)
  VALUES (_employee_id, _uid, 'in_app', _category, _template_key, _payload,
          CASE WHEN _dedupe_key IS NULL THEN NULL ELSE _dedupe_key||':in_app' END)
  ON CONFLICT DO NOTHING;
  _n := _n + 1;
  IF COALESCE(_pref.email, false) AND _email IS NOT NULL THEN
    INSERT INTO public.hr_notifications (employee_id, user_id, recipient, channel, category, template_key, payload, dedupe_key)
    VALUES (_employee_id, _uid, _email, 'email', _category, _template_key, _payload,
            CASE WHEN _dedupe_key IS NULL THEN NULL ELSE _dedupe_key||':email' END)
    ON CONFLICT DO NOTHING;
    _n := _n + 1;
  END IF;
  IF COALESCE(_pref.sms, false) AND _phone IS NOT NULL AND _recent <= 3 THEN
    INSERT INTO public.hr_notifications (employee_id, user_id, recipient, channel, category, template_key, payload, dedupe_key)
    VALUES (_employee_id, _uid, _phone, 'sms', _category, _template_key, _payload,
            CASE WHEN _dedupe_key IS NULL THEN NULL ELSE _dedupe_key||':sms' END)
    ON CONFLICT DO NOTHING;
    _n := _n + 1;
  END IF;
  RETURN _n;
END;
$function$;