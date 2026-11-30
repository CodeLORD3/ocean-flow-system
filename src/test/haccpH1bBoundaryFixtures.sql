-- H1b gränsprov. Körs endast i en transaktion som återställs (se haccp_h1b_boundary_test.py).
INSERT INTO public.tenants(id,name) VALUES('30000000-0000-4000-8000-000000000001','H1b gränsprov');
INSERT INTO public.legal_entities(legal_entity_id,legal_name,org_nr,country,currency,locale,tenant_id) VALUES('H1B-BOUNDARY','H1b provbolag','H1B-TEST','SE','SEK','sv-SE','30000000-0000-4000-8000-000000000001');
INSERT INTO public.stores(id,name,city,legal_entity_id,country,currency,locale,slug) VALUES('30000000-0000-4000-8000-000000000002','H1b provbutik','Provstad','H1B-BOUNDARY','SE','SEK','sv-SE','h1b-boundary');
INSERT INTO public.storage_locations(id,name,store_id) VALUES('30000000-0000-4000-8000-000000000003','H1b provlager','30000000-0000-4000-8000-000000000002');
INSERT INTO public.suppliers(id,name) VALUES('30000000-0000-4000-8000-000000000004','H1b provleverantör');
INSERT INTO public.products(id,sku,name,category) VALUES
('30000000-0000-4000-8000-000000000005','H1B-FISK','H1b provfisk','Färsk Fisk'),
('30000000-0000-4000-8000-000000000006','H1B-OVRIG','H1b provskaldjur','Skaldjur');
INSERT INTO auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data,confirmation_token,recovery_token,email_change,email_change_token_new)
VALUES('30000000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','h1b-prov@example.com',extensions.crypt('H1b-prov-2026',extensions.gen_salt('bf')),now(),now(),now(),'{"provider":"email","providers":["email"]}','{"first_name":"H1b","last_name":"Provperson"}','','','','');
INSERT INTO public.staff(id,first_name,last_name,user_id,email,store_id,legal_entity_id,must_change_password) VALUES('30000000-0000-4000-8000-000000000008','H1b','Provperson','30000000-0000-4000-8000-000000000007','h1b-prov@example.com','30000000-0000-4000-8000-000000000002','H1B-BOUNDARY',false);
INSERT INTO public.user_roles(user_id,role) VALUES('30000000-0000-4000-8000-000000000007','platform_admin');
INSERT INTO public.lots(id,lot_number,product_id,legal_entity_id,traceability_required) VALUES('30000000-0000-4000-8000-000000000009','H1B-KOK','30000000-0000-4000-8000-000000000006','H1B-BOUNDARY',false);
