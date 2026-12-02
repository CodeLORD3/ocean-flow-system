import LotScanButton from "@/components/lots/LotScanButton";
import { StaffPageTranslator } from "@/components/StaffPageTranslator";
import { useState, useEffect } from "react";
import { thumbUrl, THUMB_AVATAR } from "@/lib/imageThumb";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { ShopSidebar } from "@/components/ShopSidebar";
import { ProductionSidebar } from "@/components/ProductionSidebar";
import { StoreHero } from "@/components/StoreHero";
import { STAFF_MODULE_PATHS } from "@/lib/staffModuleNav";

import { MobileTabBar, TAB_ROOT_PATHS } from "@/components/MobileTabBar";
import { TaskAlertBanner } from "@/components/TaskAlertBanner";
import { DayCloseBanner } from "@/components/DayCloseBanner";
import { versionLabel } from "@/lib/appVersion";
import { ChatBubble } from "@/components/chat/ChatBubble";



import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, UserRound, ArrowLeftRight, Factory, Store, ChevronDown, X, LogOut, Shield } from "lucide-react";
import { HrNotificationCenter } from "@/components/HrNotificationCenter";
import { MyNoticeCenter } from "@/components/MyNoticeCenter";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSite } from "@/contexts/SiteContext";
import { useTabs } from "@/contexts/TabsContext";
import { useAllowedStores } from "@/components/StoreSwitcher";
import { useSessionTracking, closeCurrentSession } from "@/hooks/useSessionTracking";
import { useChatSound } from "@/hooks/useChatSound";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const pageTitles: Record<string, { title: string; breadcrumb: string[] }> = {
  "/": { title: "Översikt", breadcrumb: ["Hem", "Översikt"] },
  "/inventory": { title: "Lagerhantering", breadcrumb: ["Hem", "Lager", "Alla produkter"] },
  "/orders": { title: "Beställningar", breadcrumb: ["Hem", "Försäljning", "Beställningar"] },
  "/suppliers": { title: "Leverantörer", breadcrumb: ["Hem", "Lagerstyrning", "Leverantörer"] },
  "/customers": { title: "Kunder", breadcrumb: ["Hem", "Försäljning", "Kunder"] },
  "/stores": { title: "Butikshantering", breadcrumb: ["Hem", "Organisation", "Butiker"] },
  "/wholesale": { title: "Produktion & Grossist", breadcrumb: ["Hem", "Organisation", "Grossist"] },
  "/reports": { title: "Rapporter & Analys", breadcrumb: ["Hem", "Rapporter"] },
  "/personal": { title: "Personal & Schema", breadcrumb: ["Hem", "Personal & Schema"] },
  "/staff": { title: "Personalhantering", breadcrumb: ["Hem", "Personal & Schema", "Personal"] },
  "/hr-control": { title: "Frånvaro & bemanning", breadcrumb: ["Hem", "Personal & Schema", "Frånvaro & bemanning"] },
  "/settings": { title: "Systeminställningar", breadcrumb: ["Hem", "Administration", "Inställningar"] },
  "/products": { title: "Produkter", breadcrumb: ["Hem", "Lagerstyrning", "Produkter"] },
  "/receiving": { title: "Inleveranser", breadcrumb: ["Hem", "Lagerstyrning", "Inleveranser"] },
  "/barcodes": { title: "Streckkoder", breadcrumb: ["Hem", "Lagerstyrning", "Streckkoder"] },
  "/chat": { title: "Chatt", breadcrumb: ["Hem", "Chatt"] },
  "/coverage": { title: "Datakvalitet & täckning", breadcrumb: ["Hem", "Rapporter", "Datakvalitet"] },
  "/system-status": { title: "Systemstatus", breadcrumb: ["Hem", "Administration", "Systemstatus"] },
  "/lager-blueprint": { title: "Lagerblueprint", breadcrumb: ["Hem", "Administration", "Systemstatus", "Lagerblueprint"] },
  "/clock-guides": { title: "Stämpelklockan — guider", breadcrumb: ["Hem", "Administration", "Stämpelklockan — guider"] },
  "/stock-disappearance": { title: "Försvunnet ur lagret", breadcrumb: ["Hem", "Rapporter", "Försvunnet ur lagret"] },
  "/pos-live": { title: "Kassa live", breadcrumb: ["Hem", "Rapporter", "Kassa live"] },
  "/pos-fundament": { title: "POS-fundament", breadcrumb: ["Hem", "POS", "POS-fundament"] },
  "/pos-priser": { title: "POS-priser", breadcrumb: ["Hem", "POS", "POS-priser"] },
  "/organisation": { title: "Översikt", breadcrumb: ["Hem", "Översikt"] },
  "/checklist": { title: "Checklistor", breadcrumb: ["Hem", "Checklistor"] },
  "/uppgifter": { title: "Uppgifter", breadcrumb: ["Hem", "Uppgifter"] },
  "/attestera": { title: "Attestera", breadcrumb: ["Hem", "Attestera"] },
  "/tavlan": { title: "Tavlan", breadcrumb: ["Hem", "Tavlan"] },
  "/samtal": { title: "Samtal", breadcrumb: ["Hem", "Samtal"] },
  "/meddelanden": { title: "Meddelanden", breadcrumb: ["Hem", "Meddelanden"] },
  "/rostrapporter": { title: "Röstrapporter", breadcrumb: ["Hem", "Röstrapporter"] },
  "/systemkontroll": { title: "Systemkontroll", breadcrumb: ["Hem", "Systemkontroll"] },
  "/vd": { title: "VD-översikt", breadcrumb: ["Hem", "VD-översikt"] },
  "/flow": { title: "CaballaFlow", breadcrumb: ["Hem", "CaballaFlow"] },
  "/kunder": { title: "Kunder för utskick", breadcrumb: ["Hem", "Kunder för utskick"] },
  "/resultat": { title: "Resultat", breadcrumb: ["Hem", "Rapporter", "Resultat"] },
  "/likviditet": { title: "Likviditet", breadcrumb: ["Hem", "Ekonomi", "Likviditet"] },
  "/ny-butik": { title: "Ny butik", breadcrumb: ["Hem", "Admin", "Ny butik"] },
  "/myndighetsarenden": { title: "Myndighetsärenden", breadcrumb: ["Hem", "Egenkontroll", "Myndighetsärenden"] },
  "/veckomal": { title: "Veckomål", breadcrumb: ["Hem", "Rapporter", "Veckomål"] },
  "/store-map": { title: "Översikt", breadcrumb: ["Hem", "Översikt"] },
  "/butikskarta": { title: "Butikskarta", breadcrumb: ["Hem", "Butikskarta"] },
  "/dagsrapport": { title: "Dagsrapport", breadcrumb: ["Hem", "Rapporter", "Dagsrapport"] },
  "/profile": { title: "Min profil", breadcrumb: ["Hem", "Min profil"] },
  "/shop-orders": { title: "Ordrar", breadcrumb: ["Hem", "Ordrar"] },
  "/shop-wishes": { title: "Önskelista", breadcrumb: ["Hem", "Önskelista"] },
  "/meeting-protocols": { title: "Mötesprotokoll", breadcrumb: ["Hem", "Möten"] },
  "/vehicles": { title: "Bilar & Maskiner", breadcrumb: ["Hem", "Bilar & Maskiner"] },
  "/establishments": { title: "Anläggningar", breadcrumb: ["Hem", "Anläggningar"] },
  "/legal-entities": { title: "Bolag", breadcrumb: ["Hem", "Bolag"] },
  "/food-safety": { title: "Egenkontroll", breadcrumb: ["Hem", "Egenkontroll"] },
  "/haccp": { title: "HACCP dagsjournal", breadcrumb: ["Hem", "HACCP dagsjournal"] },
  "/calendar": { title: "Kalender", breadcrumb: ["Hem", "Kalender"] },
};


function AccountMenu({ portalItems }: { portalItems?: React.ReactNode }) {
  const { staff, signOut } = useStaffAuth();
  const navigate = useNavigate();
  const initials = staff ? `${staff.first_name[0]}${staff.last_name[0]}` : "?";
  const portalCount = staff?.portal_access?.length ?? 0;

  const handleSignOut = async () => {
    await closeCurrentSession();
    await signOut();
    navigate("/", { replace: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 gap-2 px-2">
          <Avatar className="h-9 w-9">
            {staff?.profile_image_url && <AvatarImage src={thumbUrl(staff.profile_image_url, THUMB_AVATAR)} />}
            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden sm:inline text-xs font-medium">
            {staff ? `${staff.first_name} ${staff.last_name}` : "Konto"}
          </span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">
          <div className="flex flex-col">
            <span>{staff ? `${staff.first_name} ${staff.last_name}` : "—"}</span>
            <span className="text-[10px] text-muted-foreground font-normal">{staff?.email ?? ""}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-xs gap-2 cursor-pointer" onClick={() => navigate("/profile")}>
          <UserRound className="h-3.5 w-3.5" /> Min profil
        </DropdownMenuItem>
        {/* Portalväljare direkt i profillistan på mobil */}
        {portalItems && (
          <div className="sm:hidden">
            <DropdownMenuSeparator />
            {portalItems}
            <DropdownMenuSeparator />
          </div>
        )}
        {portalCount > 1 && (
          <DropdownMenuItem className="hidden sm:flex text-xs gap-2 cursor-pointer" onClick={() => navigate("/choose-portal")}>
            <ArrowLeftRight className="h-3.5 w-3.5" /> Byt portal
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="text-xs gap-2 cursor-pointer text-destructive focus:text-destructive" onClick={handleSignOut}>
          <LogOut className="h-3.5 w-3.5" /> Logga ut
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { site, setSite, activeStoreName, setActiveStore } = useSite();
  const { tabs, activeTab, closeTab, switchTab } = useTabs();
  const fallbackTitle =
    tabs.find((t) => t.path === location.pathname)?.title ??
    (location.pathname
      .replace(/^\//, "")
      .split("/")[0]
      .replace(/-/g, " ")
      .replace(/^./, (c) => c.toUpperCase()) || "Översikt");
  // Räkningen på telefon är ett helskärmsflöde: ingen butiksbanner, ingen
  // bottenmeny och ingen chattbubbla som stjäl höjd eller tryckytor.
  const [isNarrow, setIsNarrow] = useState(
    typeof window !== "undefined" ? window.innerWidth < 768 : false,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsNarrow(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const isCountFlow =
    location.pathname === "/m/inventering" ||
    location.pathname === "/rakna" ||
    // Auktionsinköpen är samma slags helskärmsverktyg vid ringen.
    location.pathname === "/auktion";
  const page = pageTitles[location.pathname] || { title: fallbackTitle, breadcrumb: ["Hem", fallbackTitle] };
  const allowedStores = useAllowedStores();
  /** Personal & schema: ingen toppbild och sidomenyn helt gömd bakom hamburgaren. */
  const isStaffModule =
    location.pathname === "/personal" || STAFF_MODULE_PATHS.includes(location.pathname);
  const sidebarMode: "icon" | "offcanvas" = isStaffModule ? "offcanvas" : "icon";

  const { staff } = useStaffAuth();
  useSessionTracking();
  useChatSound();

  const rawAccess = staff?.portal_access ?? [];
  const isAdmin = rawAccess.includes("admin");
  // Admins implicitly have access to every portal mode
  const access = isAdmin
    ? (["wholesale", "production", "shop"] as const)
    : rawAccess;
  // Butikslistan delas med sidomenyns butiksväxlare så meny och sidomeny matchar.
  const retailStores = allowedStores;


  const currentPortalLabel =
    site === "shop" ? activeStoreName || "Butik" : site === "production" ? "Grossist" : "Admin";

  /* Portalvalen – återanvänds i statusraden (desktop) och i profillistan (mobil) */
  const portalItems = (
    <>
      <DropdownMenuLabel className="text-[10px]">Välj portal</DropdownMenuLabel>
      <DropdownMenuSeparator />
      {access.includes("wholesale") && (
        <DropdownMenuItem
          className={`text-xs gap-2 ${site === "wholesale" ? "bg-muted font-medium" : ""}`}
          onClick={() => { setSite("wholesale"); setActiveStore(null, null); sessionStorage.setItem("erp_last_route", "/organisation"); switchTab("/organisation"); }}
        >
          <Shield className="h-3 w-3" /> Admin
        </DropdownMenuItem>
      )}
      {access.includes("production") && (
        <DropdownMenuItem
          className={`text-xs gap-2 ${site === "production" ? "bg-muted font-medium" : ""}`}
          onClick={() => { setSite("production"); setActiveStore(null, null); sessionStorage.setItem("erp_last_route", "/organisation"); switchTab("/organisation"); }}
        >
          <Factory className="h-3 w-3" /> Grossist
        </DropdownMenuItem>
      )}
      {access.includes("shop") && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px]">Butiker</DropdownMenuLabel>
          {retailStores.length === 0 ? (
            <DropdownMenuItem disabled className="text-[10px] text-muted-foreground">
              Inga butiker tillgängliga
            </DropdownMenuItem>
          ) : (
            retailStores.map((store) => (
              <DropdownMenuItem
                key={store.id}
                className={`text-xs gap-2 ${site === "shop" && activeStoreName === store.name ? "bg-muted font-medium" : ""}`}
                onClick={() => { setSite("shop"); setActiveStore(store.id, store.name); sessionStorage.setItem("erp_last_route", "/store-map"); switchTab("/store-map"); }}
              >
                <Store className="h-3 w-3" /> {store.name}
              </DropdownMenuItem>
            ))
          )}
        </>
      )}
    </>
  );

  const portalMenuContent = (
    <DropdownMenuContent align="end" className="w-52">
      {portalItems}
    </DropdownMenuContent>
  );

  return (
    <SidebarProvider key={isStaffModule ? "staff" : "standard"} defaultOpen={!isStaffModule}>
      <StaffPageTranslator />
      <div className="h-[100vh] supports-[height:100dvh]:h-[100dvh] max-h-[100vh] supports-[height:100dvh]:max-h-[100dvh] overflow-hidden flex w-full">
        {site === "shop" ? (
          <ShopSidebar collapsible={sidebarMode} />
        ) : site === "production" ? (
          <ProductionSidebar collapsible={sidebarMode} />
        ) : (
          <AppSidebar collapsible={sidebarMode} />
        )}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">


          {/* Top status bar — hidden on mobile to save vertical space */}
          <div className="hidden sm:flex h-8 items-center justify-between bg-sidebar-background px-4 text-xs text-foreground shrink-0">
            <div className="flex items-center gap-4">
              <span>
                {site === "shop" ? `Butik: ${activeStoreName || "–"}` : site === "production" ? "Grossist" : "Admin"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] gap-1 text-foreground hover:text-foreground hover:bg-sidebar-accent"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    {currentPortalLabel}
                    <ChevronDown className="h-2.5 w-2.5" />
                  </Button>
                </DropdownMenuTrigger>
                {portalMenuContent}
              </DropdownMenu>

              <span>•</span>
              <div className="h-2 w-2 rounded-full bg-success animate-pulse" />
              <span>Online</span>
            </div>
          </div>

          {/* Main header — taller tap targets on mobile */}
          <header className="min-h-14 sm:min-h-12 pt-[env(safe-area-inset-top)] flex items-center justify-between border-b border-border bg-card px-2 sm:px-4 shrink-0">
            <div className="flex items-center gap-3 sm:gap-3 min-w-0">
              <SidebarTrigger className="h-10 w-10 sm:h-7 sm:w-7 shrink-0" />

              <nav className="hidden md:flex items-center gap-1 text-xs text-muted-foreground">
                {page.breadcrumb.map((crumb, i) => (
                  <span key={i} className="flex items-center gap-1">
                    {i > 0 && <ChevronRight className="h-3 w-3" />}
                    <span className={i === page.breadcrumb.length - 1 ? "text-foreground font-medium" : ""}>{crumb}</span>
                  </span>
                ))}
              </nav>
              {!TAB_ROOT_PATHS.has(location.pathname) && (
                <button
                  type="button"
                  aria-label="Tillbaka"
                  onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/organisation"))}
                  className="md:hidden tap-compact -ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-foreground hover:bg-muted"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}
              {/* On mobile show only the current page title */}
              <span className="md:hidden text-base sm:text-sm font-semibold text-foreground truncate">
                {page.title}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <div className="relative hidden lg:block">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input placeholder="Sök i hela systemet... (Ctrl+K)" className="h-8 w-64 pl-8 text-xs bg-muted/50" />
              </div>


              <LotScanButton className="md:hidden h-10 w-10" />
               <MyNoticeCenter />
              <HrNotificationCenter />


              <AccountMenu portalItems={portalItems} />
            </div>
          </header>

          {/* Tab bar — dold på mobil för app-känsla (sidebar används istället) */}
          <div className="hidden sm:flex h-9 items-end bg-card border-b border-border px-2 shrink-0 overflow-x-auto scrollbar-none">

            {tabs.map((tab) => {
              const isActive = tab.path === activeTab;
              return (
                <div
                  key={tab.path}
                  className={`group relative flex items-center gap-1.5 h-8 px-3 cursor-pointer text-xs border border-b-0 rounded-t-md transition-colors select-none ${
                    isActive
                      ? "bg-background border-border text-foreground font-medium -mb-px z-10"
                      : "bg-muted/40 border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  }`}
                  onClick={() => switchTab(tab.path)}
                >
                  <span className="truncate max-w-[120px]">{tab.title}</span>
                  {tabs.length > 1 && (
                    <button
                      className={`flex items-center justify-center h-4 w-4 rounded-sm transition-opacity ${
                        isActive
                          ? "opacity-60 hover:opacity-100 hover:bg-muted"
                          : "opacity-0 group-hover:opacity-60 hover:!opacity-100 hover:bg-muted"
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.path);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <main
            className={
              isCountFlow
                ? "app-main flex-1 min-h-0 min-w-0 overflow-hidden px-2"
                : "app-main flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-2 sm:p-4 lg:p-6"
            }
          >
            {!isCountFlow && <TaskAlertBanner />}
            {!isCountFlow && site !== "wholesale" && <DayCloseBanner />}
            {!isStaffModule && !isCountFlow && <StoreHero />}
            {children}
          </main>

          {!isCountFlow && <MobileTabBar />}

          {/* Chatten ligger i en flytande bubbla nere till höger */}
          {!isCountFlow && <ChatBubble />}


          {/* Footer — hidden on mobile to save vertical space */}
          <div className="hidden sm:flex h-6 items-center justify-between border-t border-border bg-muted/30 px-4 text-[10px] text-muted-foreground shrink-0">
            <span>FiskHandel AB © 2026</span>
            <div className="flex items-center gap-3">
              <span>Databas: Ansluten</span>
              <span>{versionLabel()}</span>
            </div>
          </div>
        </div>
      </div>
    </SidebarProvider>

  );
}
