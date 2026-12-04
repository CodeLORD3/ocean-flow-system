import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { SidebarProfile } from "@/components/SidebarProfile";
import { versionLabel } from "@/lib/appVersion";
import {
  Map,
  CalendarOff,
  Images,
  LayoutDashboard, ShoppingCart, Users, Fish, Package, Truck, Store, UserCheck, BarChart3, Settings, Anchor, CreditCard, ClipboardList, CalendarDays, Star, BookOpen, ListTodo, ChevronDown, FileText, SlidersHorizontal, MessageSquare, ClipboardCheck, History, ShieldCheck, ArrowLeftRight, Trash2,

  Receipt,
  Boxes,
  CalendarRange,
  CookingPot,
} from "lucide-react";
import { PortalLogo } from "@/components/PortalLogo";
import { NavLink } from "@/components/NavLink";
import { NotificationBadge } from "@/components/NotificationBadge";
import { useNotifications } from "@/hooks/useNotifications";
import { useChatUnread } from "@/hooks/useChat";
import { useIncomingTransferCount } from "@/hooks/useTransferOrders";
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useSite } from "@/contexts/SiteContext";
import { useStores } from "@/hooks/useStores";
import { useStoreSidebarPrefs } from "@/hooks/useStoreSidebarPrefs";
import { SidebarVisibilityDialog } from "@/components/SidebarVisibilityDialog";

import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { canAccessRoute } from "@/lib/pageAccess";
import { AFTER_STAMPS_ITEM, STAFF_MODULE_PATHS } from "@/lib/staffModuleNav";
import { canOpenStaffPage, staffLevelOf } from "@/lib/staffModuleAccess";
import { useStaffAuth } from "@/contexts/StaffAuthContext";


/** Butikskartan är en egen flik i menyn — hela modulen med områden, ytor och redigering. */
const mapNav = [{ title: "Butikskarta", url: "/butikskarta", icon: Map }];

const overviewNav = [
  { title: "Översikt", url: "/store-map", icon: LayoutDashboard },
  { title: "Bildflöde", url: "/image-feed", icon: Images },

  { title: "Uppgifter", url: "/uppgifter", icon: ListTodo },
  { title: "Produktion", url: "/produktion-recept", icon: CookingPot },
  
  
  { title: "Egenkontroll", url: "/food-safety", icon: ClipboardCheck },
  { title: "HACCP dagsjournal", url: "/haccp", icon: ClipboardCheck },
  { title: "Kundbeställningar", url: "/customer-orders", icon: ClipboardList },
  { title: "Bokningsinställningar", url: "/booking-settings", icon: SlidersHorizontal },
  { title: "Helgdagskalender", url: "/booking-holidays", icon: CalendarOff },
];

const calendarNav = [
  { title: "Kalender", url: "/schedule", icon: CalendarDays },
  { title: "Mötesprotokoll", url: "/meetings", icon: FileText },
  { title: "Kalenderuppgifter", url: "/tasks", icon: ListTodo },
];

const salesNav = [
  { title: "Ordrar", url: "/orders", icon: ShoppingCart },
  { title: "Kunder", url: "/customers", icon: Users },
  { title: "Önskemål", url: "/wishes", icon: Star },
];


const inventoryNav = [
  { title: "Lager", url: "/inventory", icon: Package },
  { title: "Räkna varor", url: "/rakna", icon: ClipboardCheck },
  { title: "Dagens beställning", url: "/dagens-bestallning", icon: ShoppingCart },
  { title: "Inkomna beställningar", url: "/inkomna-bestallningar", icon: Truck },
  { title: "Inleveranser", url: "/receiving", icon: Truck },
  { title: "Leverantörer", url: "/suppliers", icon: Truck },
];

const orgNav = [
  { title: "Personal & Schema", url: "/personal", icon: UserCheck },
  AFTER_STAMPS_ITEM,
  { title: "Utrustning & material", url: "/utrustning", icon: Boxes },
  { title: "Viktiga papper", url: "/viktiga-papper", icon: Receipt },
  { title: "Aktivitetslogg", url: "/audit", icon: ClipboardList },
];

const helpNav = [
  { title: "Manual", url: "/manual", icon: BookOpen },
];

const financeNav = [
  { title: "Rapporter", url: "/reports", icon: BarChart3 },
  { title: "Dagsrapport", url: "/dagsrapport", icon: FileText },
];


type NavItem = { title: string; url: string; icon: any };
type NavSection = { label: string; items: NavItem[]; collapsible?: boolean };

const sections: NavSection[] = [
  { label: "Butikskarta", items: mapNav },
  { label: "Översikt", items: overviewNav },
  { label: "Inköp", items: salesNav },
  { label: "Lagerstyrning", items: inventoryNav },
  { label: "Organisation", items: orgNav },
  { label: "Rapporter", items: financeNav },
  { label: "Kalender", items: calendarNav },
  { label: "Hjälp", items: helpNav },
];

export function ShopSidebar({ collapsible = "icon" }: { collapsible?: "icon" | "offcanvas" } = {}) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const closeMobileSidebar = () => { if (isMobile) setOpenMobile(false); };
  const collapsed = state === "collapsed";
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;
  const { getCount, markAsRead } = useNotifications();
  const chatUnread = useChatUnread();

  const { activeStoreId, activeStoreName } = useSite();
  const { data: stores } = useStores();
  const activeStore = stores?.find(s => s.id === activeStoreId);
  const incomingTransfers = useIncomingTransferCount(activeStoreId || null);
  const { staff } = useStaffAuth();
  const staffLevel = staffLevelOf(staff);
  const canEditStamps = useCanEditStamps();

  const { hiddenUrls, itemOrder, sectionLabels, sectionOrder } = useStoreSidebarPrefs();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const LOCKED_URLS = ["/store-map", "/butikskarta"];

  const visibleSections = sections
    .map((section, sIdx) => ({
      ...section,
      label: sectionLabels.get(section.label) ?? section.label,
      sortOrder: sectionOrder.get(section.label) ?? sIdx,
      fallback: sIdx,
      items: section.items
        .filter(
          item =>
            canAccessRoute("shop", item.url) &&
            (!STAFF_MODULE_PATHS.includes(item.url) || canOpenStaffPage(staffLevel, item.url, canEditStamps)) &&
            (LOCKED_URLS.includes(item.url) || !hiddenUrls.includes(item.url))
        )
        .map((item, i) => ({ ...item, sortOrder: itemOrder.get(item.url) ?? i, fallback: i }))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.fallback - b.fallback),
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.fallback - b.fallback)
    .filter(section => section.items.length > 0);




  const calendarRoutes = calendarNav.map(n => n.url);
  const isCalendarActive = calendarRoutes.some(r => isActive(r));
  const [calendarOpen, setCalendarOpen] = useState(isCalendarActive);

  useEffect(() => {
    if (isCalendarActive && !calendarOpen) setCalendarOpen(true);
  }, [isCalendarActive]);

  useEffect(() => {
    const count = getCount(location.pathname);
    if (count > 0) {
      markAsRead.mutate(location.pathname);
    }
  }, [location.pathname]);

  const renderSection = (section: NavSection) => {
    if (section.collapsible) {
      return (
        <SidebarGroup key={section.label}>
          <Collapsible open={calendarOpen} onOpenChange={setCalendarOpen}>
            <CollapsibleTrigger className="w-full">
              <SidebarGroupLabel className="cursor-pointer flex items-center justify-between pr-2">
                {section.label}
                <ChevronDown className={cn("h-3 w-3 transition-transform", calendarOpen && "rotate-180")} />
              </SidebarGroupLabel>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  {section.items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive(item.url)}>
                        <NavLink to={item.url} end onClick={closeMobileSidebar}>
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span>{item.title}</span>}
                          {!collapsed && <NotificationBadge count={getCount(item.url) + (item.url === "/chat" ? chatUnread.total : 0) + (item.url === "/stock-transfers" || item.url === "/inventory" ? incomingTransfers : 0)} />}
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
            {section.items.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild isActive={isActive(item.url)}>
                  <NavLink to={item.url} end onClick={closeMobileSidebar}>
                    <item.icon className="h-4 w-4" />
                    {!collapsed && <span>{item.title}</span>}
                    {!collapsed && <NotificationBadge count={getCount(item.url) + (item.url === "/chat" ? chatUnread.total : 0) + (item.url === "/stock-transfers" || item.url === "/inventory" ? incomingTransfers : 0)} />}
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
    <Sidebar collapsible={collapsible} className="border-r-2 border-r-emerald-700/30" style={{ background: 'hsl(160 30% 12%)' }}>
      <SidebarHeader className="p-4 space-y-2">
        <SidebarProfile collapsed={collapsed} />
        <PortalLogo
          portalName="shop"
          fallbackIcon={Store}
          iconColorClass="text-emerald-400"
          iconBgClass="bg-emerald-500/20"
          title={activeStoreName || "Butiksportal"}
          subtitle="Butiksvy"
          collapsed={collapsed}
          storeId={activeStoreId}
          storeLogoUrl={activeStore?.logo_url}
        />
      </SidebarHeader>

      <SidebarContent>
        {visibleSections.map(section => renderSection(section))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => setCustomizeOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" />
              {!collapsed && <span>Anpassa meny</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={isActive("/settings")}>
              <NavLink to="/settings" end onClick={closeMobileSidebar}>
                <Settings className="h-4 w-4" />
                {!collapsed && <span>Inställningar</span>}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {!collapsed && (
          <p className="px-2 pb-1 text-[10px] leading-tight text-muted-foreground">{versionLabel()}</p>
        )}
      </SidebarFooter>

      <SidebarVisibilityDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        sections={sections.map(s => ({
          label: s.label,
          items: s.items.map(i => ({ title: i.title, url: i.url })),
        }))}
        lockedUrls={LOCKED_URLS}
      />
    </Sidebar>
  );

}
