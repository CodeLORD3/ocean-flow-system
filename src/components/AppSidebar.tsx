import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { SidebarProfile } from "@/components/SidebarProfile";
import { versionLabel } from "@/lib/appVersion";
import {
  Map,
  Images,
  Radio,

  Plug,
  CalendarOff, Ruler,
  Landmark,
  Building2,
  LayoutDashboard,
  Fish,
  ShoppingCart,
  Users,
  Truck,
  BarChart3,
  Settings,
  Anchor,
  Store,
  UserCheck,
  IdCard,
  Package,
  FileText,
  CreditCard,
  ClipboardList,
  ClipboardCheck,
  Clock,
  Scale,
  TrendingUp,
  Shield,
  Factory,
  ScanLine,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ListTodo,
  LogIn,
  Truck as TruckIcon,
  MessageSquare,
  Scissors,
  History,
  ArrowLeftRight,
  Trash2,
  ShieldCheck,
  Bug,

  Activity,
  CookingPot,
  Tag,
  Gift,
  Globe,
  CalendarCheck,
  ShieldOff,
} from "lucide-react";
import { PortalLogo } from "@/components/PortalLogo";
import { NavLink } from "@/components/NavLink";
import { NotificationBadge } from "@/components/NotificationBadge";
import { useAttestCount } from "@/hooks/useAiTeam";
import { useNotifications } from "@/hooks/useNotifications";
import { useChatUnread } from "@/hooks/useChat";
import { useIncomingTransferCount } from "@/hooks/useTransferOrders";
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { canAccessRoute } from "@/lib/pageAccess";
import { AFTER_STAMPS_ITEM, STAFF_MODULE_PATHS } from "@/lib/staffModuleNav";
import { canOpenStaffPage, staffLevelOf } from "@/lib/staffModuleAccess";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { useNyaTelefonMeddelanden } from "@/hooks/useNyaTelefonMeddelanden";
import { useIsFlowMember } from "@/hooks/useFlow";

const overviewNav = [
  { title: "Översikt", url: "/organisation", icon: BarChart3 },
  { title: "Bildflöde", url: "/image-feed", icon: Images },

  { title: "Chatt", url: "/chat", icon: MessageSquare },
];

const calendarNav = [
  { title: "Kalender", url: "/schedule", icon: CalendarDays },
  { title: "Mötesprotokoll", url: "/meetings", icon: FileText },
  { title: "Kalenderuppgifter", url: "/tasks", icon: ListTodo },
];

const salesNav = [
  { title: "Ordrar", url: "/orders", icon: ShoppingCart },
  { title: "Kundbeställningar", url: "/customer-orders", icon: ClipboardList },
  { title: "Kunder", url: "/customers", icon: Users },
  { title: "Fakturor", url: "/invoices", icon: FileText },
];

const purchaseNav = [
  { title: "Lager", url: "/inventory", icon: Package },
  { title: "Inköpsschema", url: "/purchase-schedule", icon: CalendarRange },
  { title: "Inköpsrapportering", url: "/purchase-reporting", icon: FileText },
  { title: "Behovsavstämning", url: "/purchase-reconciliation", icon: ArrowLeftRight },
  { title: "Produktion", url: "/production", icon: Scissors },
  { title: "Leverantörer", url: "/suppliers", icon: Truck },
];

const inventoryNav = [
  { title: "Produkter", url: "/products", icon: Fish },
  { title: "Streckkoder", url: "/barcodes", icon: ScanLine },
];

const orgNav = [
  { title: "Butiker", url: "/stores", icon: Store },
  { title: "Bilar & Maskiner", url: "/vehicles", icon: TruckIcon },
  { title: "Anläggningar", url: "/establishments", icon: Building2 },
  { title: "Bolag", url: "/legal-entities", icon: Landmark },
  { title: "Egenkontroll", url: "/food-safety", icon: ShieldCheck },
  { title: "HACCP dagsjournal", url: "/haccp", icon: ClipboardCheck },
  { title: "Myndighetsärenden", url: "/myndighetsarenden", icon: ShieldCheck },
];

const staffNav = [
  { title: "Personal & Schema", url: "/personal", icon: UserCheck },
  AFTER_STAMPS_ITEM,
];


const financeNav = [
  { title: "Rapporter", url: "/reports", icon: BarChart3 },
  { title: "Dagsrapport", url: "/dagsrapport", icon: FileText },
  { title: "Veckomål", url: "/veckomal", icon: BarChart3 },
  { title: "Resultat", url: "/resultat", icon: BarChart3 },
  { title: "Likviditet", url: "/likviditet", icon: BarChart3 },
  { title: "Ny butik", url: "/ny-butik", icon: Building2 },
  { title: "Försvunnet ur lagret", url: "/stock-disappearance", icon: Package },
  { title: "Negativa saldon", url: "/negativa-saldon", icon: Package },
  { title: "Röstrapporter", url: "/rostrapporter", icon: Package },
  { title: "Kassa live", url: "/pos-live", icon: Radio },
  { title: "POS-fundament", url: "/pos-fundament", icon: Radio },
  { title: "POS-priser", url: "/pos-priser", icon: Radio },
  { title: "Uppgifter", url: "/uppgifter", icon: ListTodo },
  
  { title: "Butikskarta", url: "/butikskarta", icon: Map },

  { title: "Datakvalitet", url: "/coverage", icon: Shield },
  { title: "Systemstatus", url: "/system-status", icon: Activity },
  { title: "VD-översikt", url: "/vd", icon: TrendingUp },
  { title: "CaballaFlow", url: "/flow", icon: Activity },
  { title: "Kunder för utskick", url: "/kunder", icon: Globe },
  { title: "Attestera", url: "/attestera", icon: ShieldCheck },
  { title: "Tavlan", url: "/tavlan", icon: ListTodo },
  { title: "Samtal", url: "/samtal", icon: ListTodo },
  { title: "Meddelanden", url: "/meddelanden", icon: ListTodo },
  { title: "Systemkontroll", url: "/systemkontroll", icon: Activity },
  { title: "Lagerblueprint", url: "/lager-blueprint", icon: FileText },
  { title: "Stämpelklockan — guider", url: "/clock-guides", icon: FileText },
  { title: "Webbordrar", url: "/shopify", icon: Globe },
  { title: "Storlekssortering", url: "/size-grades", icon: Ruler },
  { title: "Produktion — så gör vi", url: "/produktion-recept", icon: CookingPot },
  { title: "Omvandlingsrecept", url: "/transformation-recipes", icon: CookingPot },
  { title: "Etiketter", url: "/etiketter", icon: Tag },
  { title: "Fortnox", url: "/fortnox", icon: Plug },
  { title: "Integrationslogg", url: "/integration-log", icon: Plug },
  { title: "Partnerfeed", url: "/partner-feed", icon: Plug },
  { title: "E-postrapporter", url: "/report-emails", icon: FileText },
  { title: "Ekonomi", url: "/finance", icon: CreditCard },
  { title: "Prognoser", url: "/forecasts", icon: TrendingUp },
];

const bookingNav = [
  { title: "Bokningssortiment", url: "/booking-assortment", icon: CalendarCheck },
  { title: "Bokningsinställningar", url: "/booking-settings", icon: Settings },
  { title: "Helgdagskalender", url: "/booking-holidays", icon: CalendarOff },
  { title: "Spärrlista bokning", url: "/booking-blocklist", icon: ShieldOff },
];

const bottomNav = [
  { title: "Inloggningssida", url: "/landing-settings", icon: LogIn },
  { title: "Revision & Logg", url: "/audit", icon: ClipboardList },
  { title: "Felrapporter", url: "/bug-reports", icon: Bug },

  { title: "Administration", url: "/settings", icon: Settings },
];

type NavItem = { title: string; url: string; icon: any };
type NavSection = { label: string; items: NavItem[]; collapsible?: boolean };

const sections: NavSection[] = [
  { label: "Översikt", items: overviewNav },
  { label: "Jul", items: [{ title: "Etiketter hela ordern", url: "/jul", icon: Gift }, { title: "Kollietiketter svenska varor", url: "/jul/kolli", icon: Package }] },
  { label: "Kalender", items: calendarNav, collapsible: true },
  { label: "Försäljning", items: salesNav, collapsible: true },
  { label: "Inköp & Produktion", items: purchaseNav, collapsible: true },
  { label: "Lagerstyrning", items: inventoryNav, collapsible: true },
  { label: "Personal", items: staffNav },
  { label: "Organisation", items: orgNav, collapsible: true },
  { label: "Ekonomi & Rapporter", items: financeNav, collapsible: true },
  { label: "Bokningssidan", items: bookingNav, collapsible: true },
];

const OPEN_KEY = "admin-sidebar-open-sections";


export function AppSidebar({ collapsible = "icon" }: { collapsible?: "icon" | "offcanvas" } = {}) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const closeMobileSidebar = () => { if (isMobile) setOpenMobile(false); };
  const collapsed = state === "collapsed";
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;
  const { getCount, markAsRead } = useNotifications();
  const chatUnread = useChatUnread();
  const incomingTransfers = useIncomingTransferCount(null);
  const { data: attestCount = 0 } = useAttestCount();
  const { data: nyaSamtal = 0 } = useNyaTelefonMeddelanden();
  const { staff } = useStaffAuth();
  const staffLevel = staffLevelOf(staff);
  const canEditStamps = useCanEditStamps();
  const { data: isFlowOwner = false } = useIsFlowMember();

  // Varje sektion kan fällas ihop så att alla kategorier syns i korta fönster.
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(OPEN_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch { /* ignorera trasig cache */ }
    return {};
  });

  const isSectionOpen = (section: NavSection) =>
    openSections[section.label] ?? section.items.some(i => isActive(i.url));

  const setSectionOpen = (label: string, open: boolean) => {
    setOpenSections(prev => {
      const next = { ...prev, [label]: open };
      try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch { /* ignorera */ }
      return next;
    });
  };

  // Sektionen med aktiv sida fälls alltid upp.
  useEffect(() => {
    const active = sections.find(s => s.items.some(i => isActive(i.url)));
    if (active && openSections[active.label] === false) setSectionOpen(active.label, true);
  }, [location.pathname]);

  useEffect(() => {
    const count = getCount(location.pathname);
    if (count > 0) {
      markAsRead.mutate(location.pathname);
    }
  }, [location.pathname]);

  const renderSection = (section: NavSection) => {
    const visibleItems = section.items.filter(
      (item) => (item.url !== "/flow" || isFlowOwner) && (!STAFF_MODULE_PATHS.includes(item.url) || canOpenStaffPage(staffLevel, item.url, canEditStamps)),
    );
    if (!visibleItems.length) return null;
    if (section.collapsible) {
      const open = isSectionOpen(section);
      return (
        <SidebarGroup key={section.label}>
          <Collapsible open={open} onOpenChange={(v) => setSectionOpen(section.label, v)}>

            <CollapsibleTrigger className="w-full">
              <SidebarGroupLabel className="cursor-pointer flex items-center justify-between pr-2">
                {section.label}
                <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {visibleItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url} end onClick={closeMobileSidebar}>
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                          {!collapsed && <NotificationBadge count={getCount(item.url) + (item.url === "/chat" ? chatUnread.total : 0) + (item.url === "/stock-transfers" || item.url === "/inventory" ? incomingTransfers : 0) + (item.url === "/attestera" ? attestCount : 0) + (item.url === "/samtal" ? nyaSamtal : 0)} />}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </Collapsible>
        </SidebarGroup>
      );
    }

    return (
      <SidebarGroup key={section.label}>
        <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {visibleItems.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild isActive={isActive(item.url)}>
                  <NavLink to={item.url} end onClick={closeMobileSidebar}>
                    <item.icon className="h-4 w-4" />
                    {!collapsed && <span>{item.title}</span>}
                    {!collapsed && <NotificationBadge count={getCount(item.url) + (item.url === "/chat" ? chatUnread.total : 0) + (item.url === "/stock-transfers" || item.url === "/inventory" ? incomingTransfers : 0) + (item.url === "/attestera" ? attestCount : 0) + (item.url === "/samtal" ? nyaSamtal : 0)} />}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  };

  return (
    <Sidebar collapsible={collapsible} className="border-r-2 border-r-sky-700/30 bg-gradient-to-b from-sidebar-background to-sky-950/10">
      <SidebarHeader className="p-4 space-y-2">
        <SidebarProfile collapsed={collapsed} />
        <PortalLogo
          portalName="wholesale"
          fallbackIcon={Anchor}
          iconColorClass="text-sky-400"
          iconBgClass="bg-sky-500/20"
          title="FiskHandel"
          subtitle="Admin"
          collapsed={collapsed}
        />
      </SidebarHeader>

      <SidebarContent>
        {sections
          .map(section => ({
            ...section,
            items: section.items.filter(item => canAccessRoute("wholesale", item.url)),
          }))
          .filter(section => section.items.length > 0)
          .map(section => renderSection(section))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          {bottomNav.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild isActive={isActive(item.url)}>
                <NavLink to={item.url} end onClick={closeMobileSidebar}>
                  <item.icon className="h-4 w-4" />
                  {!collapsed && <span>{item.title}</span>}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        {!collapsed && (
          <p className="px-2 pb-1 text-[10px] leading-tight text-muted-foreground">{versionLabel()}</p>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
