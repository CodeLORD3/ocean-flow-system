import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { prepareUpload, COMPRESS_PHOTO, COMPRESS_AVATAR } from "@/lib/imageCompress";
import { motion } from "framer-motion";
import {
  Users, Plus, Search, Edit, Trash2, Camera, User, Phone, Mail, MapPin, Save,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useStaff, useCreateStaff, useUpdateStaff, useDeleteStaff, StaffMember } from "@/hooks/useStaff";
import { useStores } from "@/hooks/useStores";
import { useSite } from "@/contexts/SiteContext";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { StaffDetailDialog } from "@/components/staff/StaffDetailDialog";
import { StaffAccessDialog, PORTAL_OPTIONS } from "@/components/staff/StaffAccessDialog";
import { canManageAccessOf, isLimitedGranter, roleLabel } from "@/lib/roles";
import { StoreStaffDialog } from "@/components/staff/StoreStaffDialog";
import { Badge } from "@/components/ui/badge";
import { Activity, ShieldCheck, KeyRound, Loader2, Thermometer } from "lucide-react";
import { SickDayDialog } from "@/components/schedule/SickDayDialog";
import { useEmployees } from "@/hooks/useEmployees";
import { useIsHrAdmin } from "@/hooks/useProductionDone";
import { staffLevelOf } from "@/lib/staffModuleAccess";
import { useOpenShifts, shiftClock, shiftDuration } from "@/hooks/useStaffShifts";
import { edgeErrorMessage } from "@/lib/edgeError";
import { useSaveSalary, useSalaryHistory } from "@/hooks/useSalaryHistory";
import { MONTHLY_HOURS } from "@/lib/staffKpi";

const ACTIVITY_VIEWER_EMAILS = [
  "joakim@fiskskaldjur.ch",
  "baldvin@fiskskaldjur.se",
  "timhvarfvenius@gmail.com",
];

export default function Staff() {
  const { toast } = useToast();
  const { site, activeStoreId } = useSite();
  const { staff: currentStaff } = useStaffAuth();
  // Full admin ändrar allas behörigheter, bolagsadmin bara inom sina bolag
  const isAdmin = ((currentStaff?.portal_access ?? []) as string[]).includes("admin");
  const canManageAccess = isAdmin || isLimitedGranter(currentStaff);
  // Sjukanmälan: samma krets som redan får registrera sjukfrånvaro, bekräftad i databasen.
  const { data: serverHrAdmin } = useIsHrAdmin();
  const canSickDay = staffLevelOf(currentStaff) === "admin" && serverHrAdmin === true;
  const { data: sickEmployees = [] } = useEmployees(false);
  const employeeIdByStaff = new Map(sickEmployees.filter((e) => e.staff_id).map((e) => [e.staff_id as string, e.id]));
  const [sickDayFor, setSickDayFor] = useState<string | null>(null);

  // Admin ser hela plattformen som standard, men kan filtrera till aktuell arbetsplats
  const [adminAllStaff, setAdminAllStaff] = useState(true);
  const platformView = isAdmin && adminAllStaff;

  const storeFilter = !platformView && site === "shop" ? activeStoreId : undefined;
  const { data: storeStaff = [], isLoading, refetch } = useStaff(storeFilter);
  const { data: allStaff = [] } = useStaff();
  const { data: stores = [] } = useStores(true);
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();
  const deleteStaff = useDeleteStaff();

  const saveSalary = useSaveSalary();
  const { data: openShifts = [] } = useOpenShifts(platformView ? undefined : storeFilter);
  const shiftByStaff = new Map(openShifts.map((s) => [s.staff_id, s]));


  const canViewActivity =
    isAdmin ||
    (site === "wholesale" &&
      !!currentStaff?.email &&
      ACTIVITY_VIEWER_EMAILS.includes(currentStaff.email.toLowerCase()));

  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(true);
  const [storeStaffOpen, setStoreStaffOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const salaryHistory = useSalaryHistory(editId);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  // Inloggning: skapas separat från personalkortet
  const [creatingLoginFor, setCreatingLoginFor] = useState<string | null>(null);
  const [loginResult, setLoginResult] = useState<{ name: string; email: string; password: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detailStaff, setDetailStaff] = useState<any | null>(null);
  const [accessStaff, setAccessStaff] = useState<any | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);


  const emptyForm = {
    first_name: "", last_name: "", age: "", phone: "", email: "", workplace: "", store_id: "", profile_image_url: "", hourly_rate: "",
    employment_type: "hourly", monthly_salary: "", salary_from: new Date().toISOString().slice(0, 10),
  };
  const [form, setForm] = useState(emptyForm);
  const [originalEmail, setOriginalEmail] = useState("");
  const setField = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  // Instämplade på arbetsplatsen kan komma från andra hemmabutiker
  const staffList = (() => {
    const ids = new Set(storeStaff.map((s: any) => s.id));
    const extra = allStaff.filter((s: any) => !ids.has(s.id) && shiftByStaff.has(s.id));
    return [...storeStaff, ...extra];
  })();

  const visibleList = platformView || showAll ? staffList : staffList.filter((s: any) => shiftByStaff.has(s.id));


  const filtered = visibleList.filter(s => {
    const q = search.toLowerCase();
    return `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      (s.workplace || "").toLowerCase().includes(q);
  });

  const openAdd = () => {
    setEditId(null);
    setForm({ ...emptyForm, store_id: site === "shop" && activeStoreId ? activeStoreId : "" });
    setPreviewUrl(null);
    setDialogOpen(true);
  };

  /** Kommer man via genvägen "Lägg till personal" öppnas formuläret direkt. */
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("ny") !== "1") return;
    openAdd();
    const next = new URLSearchParams(searchParams);
    next.delete("ny");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openEdit = (s: any) => {
    setEditId(s.id);
    setOriginalEmail((s.email || "").toLowerCase());
    setForm({
      first_name: s.first_name, last_name: s.last_name,
      age: s.age ? String(s.age) : "", phone: s.phone || "",
      email: s.email || "", workplace: s.workplace || "",
      store_id: s.store_id || "", profile_image_url: s.profile_image_url || "",
      hourly_rate: s.hourly_rate !== null && s.hourly_rate !== undefined ? String(s.hourly_rate) : "",
      employment_type: s.employment_type === "monthly" ? "monthly" : "hourly",
      monthly_salary: s.monthly_salary !== null && s.monthly_salary !== undefined ? String(s.monthly_salary) : "",
      salary_from: new Date().toISOString().slice(0, 10),
    });
    setPreviewUrl(s.profile_image_url || null);
    setDialogOpen(true);
  };

  // E-postfältet är också inloggningsadressen: ändras den måste själva kontot
  // bytas via en admin-funktion, annars kan personen inte logga in med den nya.
  const syncLoginEmail = async (staffId: string, email: string) => {
    const { data, error } = await supabase.functions.invoke("staff-account-email", {
      body: { staff_id: staffId, email },
    });
    if (error || (data as any)?.error) {
      toast({
        title: "Inloggningsadressen kunde inte ändras",
        description: await edgeErrorMessage(error, data),
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Inloggningsadress uppdaterad",
      description: `${email} används nu vid inloggning.`,
    });
  };

  // Skapar ett riktigt inloggningskonto för en personal som saknar konto.
  // Personen får ett tillfälligt lösenord och måste byta det vid första inloggningen.
  const createLogin = async (s: any) => {
    const email = (s.email || "").trim().toLowerCase();
    if (!email) {
      toast({ title: "E-postadress saknas", description: "Lägg in en e-postadress på personalkortet först.", variant: "destructive" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({
        title: "Ogiltig e-postadress",
        description: `E-postfältet innehåller "${s.email}". Rätta det till enbart adressen, t.ex. namn@exempel.se.`,
        variant: "destructive",
      });
      return;
    }

    setCreatingLoginFor(s.id);
    // Tillfälligt lösenord: förnamnet + Fisk + fyra slumpsiffror + "!".
    // Kända, enkla varianter nekas av kontrollen mot läckta lösenord.
    const rawFirst = String(s.first_name || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "");
    const baseName = rawFirst.length >= 2 ? rawFirst : "Makrill";
    const rnd = String(Math.floor(1000 + Math.random() * 9000));
    const password = `${baseName.charAt(0).toUpperCase()}${baseName.slice(1).toLowerCase()}Fisk${rnd}!`;
    const { data, error } = await supabase.functions.invoke("staff-account-email", {
      body: { staff_id: s.id, email, password },
    });
    if (error || (data as any)?.error) {
      setCreatingLoginFor(null);
      toast({
        title: "Kunde inte skapa inloggning",
        description: await edgeErrorMessage(error, data),
        variant: "destructive",
      });
      return;
    }
    await supabase.from("staff").update({ must_change_password: true } as any).eq("id", s.id);
    setCreatingLoginFor(null);
    setLoginResult({ name: `${s.first_name} ${s.last_name}`, email, password });
  };


  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const prepared = await prepareUpload(file, COMPRESS_AVATAR);
    const path = `profiles/${Date.now()}-${Math.random().toString(36).slice(2)}.${prepared.ext}`;
    const { error } = await supabase.storage
      .from("staff-photos")
      .upload(path, prepared.file, { upsert: true, contentType: prepared.contentType });
    if (error) {
      toast({ title: "Fel", description: "Kunde inte ladda upp bilden", variant: "destructive" });
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("staff-photos").getPublicUrl(path);
    setForm(f => ({ ...f, profile_image_url: urlData.publicUrl }));
    setPreviewUrl(urlData.publicUrl);
    setUploading(false);
  };

  // Löneändring sparas som egen historikpost med giltig-från-datum, så att
  // redan bokförda personalkostnader inte räknas om retroaktivt.
  const recordSalary = async (staffId: string) => {
    const hourly = form.hourly_rate ? Number(form.hourly_rate) : null;
    const monthly = form.monthly_salary ? Number(form.monthly_salary) : null;
    if (form.employment_type === "monthly" ? !monthly : !hourly) return;
    try {
      await saveSalary.mutateAsync({
        staff_id: staffId,
        employment_type: form.employment_type as "hourly" | "monthly",
        hourly_rate: form.employment_type === "hourly" ? hourly : null,
        monthly_salary: form.employment_type === "monthly" ? monthly : null,
        valid_from: form.salary_from || new Date().toISOString().slice(0, 10),
      });
    } catch (e: any) {
      toast({ title: "Lönen kunde inte sparas", description: e.message, variant: "destructive" });
    }
  };

  const handleSave = () => {
    if (!form.first_name || !form.last_name) return;
    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      age: form.age ? Number(form.age) : null,
      phone: form.phone || null,
      email: form.email || null,
      workplace: form.workplace || null,
      store_id: form.store_id || null,
      profile_image_url: form.profile_image_url || null,
      hourly_rate: form.hourly_rate ? Number(form.hourly_rate) : null,
      employment_type: form.employment_type,
      monthly_salary: form.monthly_salary ? Number(form.monthly_salary) : null,
    } as any;

    if (editId) {
      const newEmail = (form.email || "").trim().toLowerCase();
      const emailChanged = !!newEmail && newEmail !== originalEmail;
      updateStaff.mutate({ id: editId, ...payload }, {
        onSuccess: async () => {
          toast({ title: "Personal uppdaterad", description: `${form.first_name} ${form.last_name}` });
          setDialogOpen(false);
          await recordSalary(editId);
          if (emailChanged && isAdmin) await syncLoginEmail(editId, newEmail);
          setOriginalEmail(newEmail);
        },
        onError: (err) => toast({ title: "Fel", description: err.message, variant: "destructive" }),
      });
    } else {
      createStaff.mutate(payload, {
        onSuccess: async (created: any) => {
          if (created?.id) await recordSalary(created.id);
          toast({ title: "Personal tillagd", description: `${form.first_name} ${form.last_name}` });
          setDialogOpen(false);
        },
        onError: (err) => toast({ title: "Fel", description: err.message, variant: "destructive" }),
      });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteStaff.mutate(deleteTarget.id, {
      onSuccess: () => { toast({ title: "Personal borttagen", description: deleteTarget.name }); setDeleteTarget(null); },
      onError: (err) => toast({ title: "Fel", description: err.message, variant: "destructive" }),
    });
  };

  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="staff-light space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="sl-kpi__icon sl-kpi__icon--blue" aria-hidden="true"><Users size={20} /></span>
          <div>
            <span className="sl-label">Personal</span>
            <h1 className="sl-h1 mt-1 flex flex-wrap items-center gap-2">
              Personal
              {platformView && <span className="sl-pill sl-pill--info">Admin · hela plattformen</span>}
            </h1>
            <p className="mt-1 text-[14px] sl-muted">
              {platformView
                ? "All personal i alla butiker och portaler — redigera uppgifter och behörigheter"
                : "Personal kopplad till butiken — stämpling sker på Min profil"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {site === "shop" && activeStoreId && (
            <button type="button" className="sl-btn" onClick={() => setStoreStaffOpen(true)}>
              <Users className="h-4 w-4" /> Personal i butiken
            </button>
          )}
          <button type="button" className="sl-btn sl-btn--primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Lägg till personal
          </button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="sl-card p-4"><p className="sl-label">Totalt personal</p><p className="sl-kpi__value sl-num mt-1">{staffList.length}</p></div>
        <div className="sl-card p-4"><p className="sl-label flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[var(--sl-green-ink)]" /> Instämplade nu</p><p className="sl-kpi__value sl-num mt-1">{openShifts.length}</p></div>
        <div className="sl-card p-4"><p className="sl-label">Arbetsplatser</p><p className="sl-kpi__value sl-num mt-1">{new Set(staffList.map(s => s.workplace).filter(Boolean)).size}</p></div>
        <div className="sl-card p-4"><p className="sl-label">Med e-post</p><p className="sl-kpi__value sl-num mt-1">{staffList.filter(s => s.email).length}</p></div>
      </div>

      {/* Search */}
      <div className="sl-card flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[200px] max-w-xs flex-1 max-md:basis-full max-md:max-w-none">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sl-ink-faint)]" />
          <Input placeholder="Sök personal..." value={search} onChange={e => setSearch(e.target.value)} className="h-9 rounded-lg border-[var(--sl-line)] bg-white pl-9 text-[14px]" />
        </div>
        {isAdmin && (
          <button type="button" className={adminAllStaff ? "sl-btn sl-btn--primary" : "sl-btn"} onClick={() => setAdminAllStaff(v => !v)}>
            <ShieldCheck className="h-4 w-4" />
            {adminAllStaff ? "Visar all personal (plattform)" : "Visa all personal (plattform)"}
          </button>
        )}
        {!platformView && (
          <button type="button" className="sl-btn" onClick={() => setShowAll(v => !v)}>
            {showAll ? "Visa endast instämplade" : "Visa all personal i butiken"}
          </button>
        )}
      </div>

      {/* Staff grid */}
      {filtered.length === 0 ? (
        <Card className="shadow-card"><CardContent className="p-8 text-center text-sm text-muted-foreground">
          {staffList.length === 0
            ? 'Ingen personal tillagd ännu. Klicka "Lägg till personal" för att börja.'
            : !platformView && !showAll && visibleList.length === 0
              ? "Ingen personal är instämplad på den här arbetsplatsen just nu. Stämpling sker på sidan Min profil."
              : "Inga resultat matchar sökningen."}
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((s: any) => (
            <Card
              key={s.id}
              className={`shadow-card hover:shadow-card-hover transition-shadow ${canViewActivity ? "cursor-pointer" : ""}`}
              onClick={canViewActivity ? () => setDetailStaff(s) : undefined}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3 max-md:flex-wrap max-md:gap-3">
                  <div className="flex min-w-0 items-center gap-3 max-md:w-full">
                    <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden shrink-0">
                      {s.profile_image_url ? (
                        <img src={s.profile_image_url} alt={`${s.first_name} ${s.last_name}`} className="h-full w-full object-cover"  loading="lazy" decoding="async" />
                      ) : (
                        <User className="h-5 w-5 text-primary" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading font-semibold text-foreground text-sm flex items-center gap-1.5 max-md:break-words">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${shiftByStaff.has(s.id) ? "bg-emerald-500" : "bg-red-500"}`}
                          title={shiftByStaff.has(s.id) ? "Instämplad" : "Utstämplad"}
                        />
                        {s.first_name} {s.last_name}
                      </h3>
                      {shiftByStaff.has(s.id) ? (
                        <p className="text-[10px] text-emerald-600 font-medium">
                          Instämplad {shiftClock(shiftByStaff.get(s.id)!.clocked_in_at)} · {shiftDuration(shiftByStaff.get(s.id)!.clocked_in_at)}
                        </p>
                      ) : (
                        <p className="text-[10px] text-muted-foreground">Ej instämplad{s.age ? ` · ${s.age} år` : ""}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 max-md:w-full max-md:justify-end max-md:gap-2" onClick={(e) => e.stopPropagation()}>
                    {canViewActivity && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 max-md:h-11 max-md:w-11"
                        title="Visa aktivitet"
                        onClick={(e) => { e.stopPropagation(); setDetailStaff(s); }}
                      >
                        <Activity className="h-3.5 w-3.5 text-primary" />
                      </Button>
                    )}
                    {canManageAccessOf(currentStaff, s) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 max-md:h-11 max-md:w-11"
                        title="Behörigheter"
                        onClick={(e) => { e.stopPropagation(); setAccessStaff(s); }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      </Button>
                    )}
                    {canSickDay && employeeIdByStaff.has(s.id) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs max-md:h-11 max-md:px-3"
                        title="Sjukanmäl dag"
                        onClick={(e) => { e.stopPropagation(); setSickDayFor(employeeIdByStaff.get(s.id)!); }}
                      >
                        <Thermometer className="h-3.5 w-3.5" /> Sjuk
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7 max-md:h-11 max-md:w-11" onClick={(e) => { e.stopPropagation(); openEdit(s); }}>
                      <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 max-md:h-11 max-md:w-11 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteTarget({ id: s.id, name: `${s.first_name} ${s.last_name}` }); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  {s.workplace && <div className="flex items-center gap-1.5 text-muted-foreground"><MapPin className="h-3 w-3 shrink-0 text-primary/60" /><span className="text-[10px]">{s.workplace}</span></div>}
                  {s.stores?.name && <div className="flex items-center gap-1.5 text-muted-foreground"><span className="text-[10px]">🏪 {s.stores.name}</span></div>}
                  {s.phone && <div className="flex items-center gap-1.5 text-muted-foreground"><Phone className="h-3 w-3 shrink-0 text-primary/60" /><span className="text-[10px]">{s.phone}</span></div>}
                  {s.email && <div className="flex items-center gap-1.5 text-muted-foreground"><Mail className="h-3 w-3 shrink-0 text-primary/60" /><span className="text-[10px] max-md:break-all">{s.email}</span></div>}
                  {canManageAccess && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {roleLabel(s.primary_role) && (
                        <Badge className="text-[9px] px-1.5 py-0">{roleLabel(s.primary_role)}</Badge>
                      )}
                      {(s.allowed_company_ids ?? []).map((c: string) => (
                        <Badge key={c} variant="outline" className="text-[9px] px-1.5 py-0">{c}</Badge>
                      ))}
                      {(s.allowed_region_tags ?? []).map((r: string) => (
                        <Badge key={r} variant="outline" className="text-[9px] px-1.5 py-0">Region {r}</Badge>
                      ))}
                      {(s.portal_access ?? []).includes("admin") ? (

                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0">Full admin</Badge>
                      ) : (s.portal_access ?? []).length === 0 ? (
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0">Ingen portalåtkomst</Badge>
                      ) : (
                        (s.portal_access as string[]).map((p) => (
                          <Badge key={p} variant="secondary" className="text-[9px] px-1.5 py-0">
                            {PORTAL_OPTIONS.find((o) => o.key === p)?.label ?? p}
                          </Badge>
                        ))
                      )}
                      {(s.portal_access ?? []).includes("shop") && !(s.portal_access ?? []).includes("admin") && (
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                          {((s.allowed_store_ids ?? []).length === 0 && !s.allowed_store_id)
                            ? "Alla butiker"
                            : `${new Set([...(s.allowed_store_ids ?? []), ...(s.allowed_store_id ? [s.allowed_store_id] : [])]).size} butiker`}
                        </Badge>
                      )}
                    </div>
                  )}
                  {isAdmin && !s.user_id && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 w-full gap-1.5 text-xs"
                      disabled={creatingLoginFor === s.id}
                      onClick={(e) => { e.stopPropagation(); createLogin(s); }}
                    >
                      {creatingLoginFor === s.id
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <KeyRound className="h-3.5 w-3.5" />}
                      Skapa inloggning
                    </Button>
                  )}
                </div>

              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg dialog-mobile-full">
          <DialogHeader>
            <DialogTitle className="font-heading">{editId ? "Redigera personal" : "Lägg till personal"}</DialogTitle>
            <DialogDescription className="text-xs">Fyll i personaluppgifterna nedan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {/* Profile image */}
            <div className="flex items-center gap-4">
              <div
                className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 relative group"
                onClick={() => fileRef.current?.click()}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Profil" className="h-full w-full object-cover"  loading="lazy" decoding="async" />
                ) : (
                  <User className="h-6 w-6 text-primary" />
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                  <Camera className="h-4 w-4 text-white" />
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </div>
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground">Profilbild</p>
                <p>Klicka för att ladda upp{uploading ? " — laddar upp..." : ""}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Förnamn *</Label>
                <Input value={form.first_name} onChange={e => setField("first_name", e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Efternamn *</Label>
                <Input value={form.last_name} onChange={e => setField("last_name", e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Ålder</Label>
                <Input type="number"
 inputMode="decimal" value={form.age} onChange={e => setField("age", e.target.value)} className="h-8 text-xs" placeholder="t.ex. 28" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Telefonnummer</Label>
                <Input value={form.phone} onChange={e => setField("phone", e.target.value)} className="h-8 text-xs" placeholder="070-123 45 67" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">E-postadress (inloggning)</Label>
              <Input type="email" value={form.email} onChange={e => setField("email", e.target.value)} className="h-8 text-xs" />
              {editId && isAdmin && (
                <p className="text-[10px] text-muted-foreground">
                  Ändras adressen byts även inloggningsadressen för kontot.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Arbetsplats</Label>
                <Input value={form.workplace} onChange={e => setField("workplace", e.target.value)} className="h-8 text-xs" placeholder="t.ex. Produktion" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Anställningstyp</Label>
                <Select value={form.employment_type} onValueChange={v => setField("employment_type", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly" className="text-xs">Timanställd</SelectItem>
                    <SelectItem value="monthly" className="text-xs">Månadsanställd</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.employment_type === "monthly" ? (
                <div className="space-y-1.5">
                  <Label className="text-xs">Månadslön (kr/mån)</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="100"
                    value={form.monthly_salary}
                    onChange={e => setField("monthly_salary", e.target.value)}
                    className="h-8 text-xs"
                    placeholder="t.ex. 32000"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Fördelas på {MONTHLY_HOURS} h/mån i kostnadsberäkningen.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-xs">Timlön (kr/h)</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    value={form.hourly_rate}
                    onChange={e => setField("hourly_rate", e.target.value)}
                    className="h-8 text-xs"
                    placeholder="t.ex. 175"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs">Lön gäller från</Label>
                <Input
                  type="date"
                  value={form.salary_from}
                  onChange={e => setField("salary_from", e.target.value)}
                  className="h-8 text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  Sparas som lönehistorik — äldre perioder räknas med tidigare lön.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Huvudbutik</Label>
                <Select value={form.store_id} onValueChange={v => setField("store_id", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Välj butik..." /></SelectTrigger>
                  <SelectContent>
                    {stores.map(st => (
                      <SelectItem key={st.id} value={st.id} className="text-xs">{st.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">
                  Butiken personen tillhör. Åtkomst till flera butiker sätts under Behörigheter.
                </p>
              </div>
            </div>

            {editId && allStaff.some((s: any) => s.id === editId && canManageAccessOf(currentStaff, s)) && (
              <div className="flex items-start justify-between gap-3 rounded-md border border-border p-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">Portaler och butiksåtkomst</p>
                  <p className="text-[10px] text-muted-foreground">
                    Byt butik eller ge åtkomst till flera butiker.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs shrink-0"
                  onClick={() => {
                    const target = [...staffList, ...allStaff].find((s: any) => s.id === editId);
                    if (target) setAccessStaff(target);
                  }}
                >
                  <ShieldCheck className="h-3 w-3 mr-1.5" /> Behörigheter
                </Button>
              </div>
            )}

          </div>
          {editId && (salaryHistory.data ?? []).length > 0 && (
            <div className="rounded-md border border-border p-2">
              <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Lönehistorik</p>
              <ul className="max-h-32 space-y-1 overflow-y-auto">
                {(salaryHistory.data ?? []).map(row => (
                  <li key={row.id} className="flex items-center justify-between text-[11px]">
                    <span className="tabular-nums text-muted-foreground">{row.valid_from}</span>
                    <span className="text-foreground">
                      {row.employment_type === "monthly"
                        ? `${Number(row.monthly_salary ?? 0).toLocaleString("sv-SE")} kr/mån`
                        : `${Number(row.hourly_rate ?? 0).toLocaleString("sv-SE")} kr/h`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>Avbryt</Button>
            <Button size="sm" onClick={handleSave} disabled={!form.first_name || !form.last_name || uploading}>
              <Save className="h-3 w-3 mr-1.5" /> Spara
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ta bort personal?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Är du säker på att du vill ta bort <span className="font-semibold">{deleteTarget?.name}</span>? Detta kan inte ångras.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Ta bort</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Personal activity dialog */}
      {canSickDay && (
        <SickDayDialog open={Boolean(sickDayFor)} onOpenChange={(o) => !o && setSickDayFor(null)} employeeId={sickDayFor} />
      )}
      <StaffDetailDialog
        open={!!detailStaff}
        onOpenChange={(open) => !open && setDetailStaff(null)}
        staff={detailStaff}
      />

      {/* Portal permissions dialog */}
      {site === "shop" && activeStoreId && (
        <StoreStaffDialog
          open={storeStaffOpen}
          onOpenChange={setStoreStaffOpen}
          storeId={activeStoreId}
          storeName={stores.find((st: any) => st.id === activeStoreId)?.name || "butiken"}
        />
      )}

      <StaffAccessDialog
        open={!!accessStaff}
        onOpenChange={(open) => !open && setAccessStaff(null)}
        staff={accessStaff}
      />

      {/* Tillfälligt lösenord visas en gång — kopiera och ge till personen */}
      <Dialog open={!!loginResult} onOpenChange={(open) => { if (!open) { setLoginResult(null); refetch(); } }}>
        <DialogContent className="max-w-sm dialog-mobile-full">
          <DialogHeader>
            <DialogTitle className="text-base">Inloggning skapad</DialogTitle>
            <DialogDescription className="text-xs">
              {loginResult?.name} kan nu logga in. Lösenordet visas bara en gång och måste bytas vid första inloggningen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-xs">
            <div className="rounded-md border border-border bg-muted/40 p-3 space-y-1 font-mono">
              <div><span className="text-muted-foreground">E-post: </span>{loginResult?.email}</div>
              <div><span className="text-muted-foreground">Lösenord: </span>{loginResult?.password}</div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs"
              onClick={() => {
                navigator.clipboard?.writeText(`${loginResult?.email} / ${loginResult?.password}`);
                toast({ title: "Kopierat", description: "Inloggningsuppgifterna ligger i urklipp." });
              }}
            >
              Kopiera uppgifter
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>

  );
}
