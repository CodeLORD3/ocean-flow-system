import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { useStaffT } from "@/lib/staffI18n";
import { SidebarProfile } from "@/components/SidebarProfile";
import { versionLabel } from "@/lib/appVersion";
import {
  Images,
  LayoutDashboard,

  Fish,
  ShoppingCart,
  Users,
  Truck,
  BarChart3,
  Settings,
  Factory,
  CalendarDays,
  Package,
  FileText,
  ScanLine,
  MessageSquare,
  Scissors,
  Star,
  History,
  ArrowLeftRight,
  Trash2,
  ShieldCheck,
  ClipboardList,
  UserCheck,
  SlidersHorizontal,
  CalendarRange,
  Tag,
  Gift,
} from "lucide-react";
import { PortalLogo } from "@/components/PortalLogo";
import { NavLink } from "@/components/NavLink";
import { canAccessRoute } from "@/lib/pageAccess";
import { AFTER_STAMPS_ITEM, STAFF_MODULE_PATHS } from "@/lib/staffModuleNav";
import { canOpenStaffPage, staffLevelOf } from "@/lib/staffModuleAccess";
import { useStaffAuth } from "@/contexts/StaffAuthContext";
import { NotificationBadge } from "@/components/NotificationBadge";
import { useNotifications } from "@/hooks/useNotifications";
import { useChatUnread } from "@/hooks/useChat";
import { useIncomingTransferCount } from "@/hooks/useTransferOrders";
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useLocalSidebarPrefs } from "@/hooks/useLocalSidebarPrefs";
import { SidebarVisibilityDialog } from "@/components/SidebarVisibilityDialog";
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

const overviewNav = [
  { title: "Översikt", url: "/organisation", icon: LayoutDashboard },
  { title: "Bildflöde", url: "/image-feed", icon: Images },

  { title: "Kalender", url: "/schedule", icon: CalendarDays },
  { title: "Chatt", url: "/chat", icon: MessageSquare },
];

export const purchaseNav = [
  { title: "Lager", url: "/inventory", icon: Package },
  { title: "Inköpsschema", url: "/purchase-schedule", icon: CalendarRange },
  { title: "Inköpsrapportering", url: "/purchase-reporting", icon: FileText },
  { title: "Produktion", url: "/production", icon: Scissors },
  { title: "Etiketter", url: "/etiketter", icon: Tag },
  { title: "Leverantörer", url: "/suppliers", icon: Truck },
];

const salesNav = [
  { title: "Ordrar", url: "/orders", icon: ShoppingCart },
  { title: "Kundbeställningar", url: "/customer-orders", icon: ClipboardList },
  { title: "Önskemål", url: "/store-wishes", icon: Star },
];

const orgNav = [
  { title: "Personal & Schema", url: "/personal", icon: UserCheck },
  AFTER_STAMPS_ITEM,
];

const bottomNav = [
  { title: "Rapporter", url: "/reports", icon: BarChart3 },
  { title: "Administration", url: "/settings", icon: Settings },
];

const MENU_KEYS: Record<string, string> = {"Översikt": "overview", "Bildflöde": "images", "Kalender": "calendar", "Chatt": "chat", "Lager": "inventory", "Inköpsschema": "purchase_schedule", "Inköpsrapportering": "purchase_reporting", "Produktion": "production", "Etiketter": "labels", "Leverantörer": "suppliers", "Ordrar": "orders", "Kundbeställningar": "customer_orders", "Önskemål": "wishes", "Personal & Schema": "staff_schedule", "Rapporter": "reports", "Administration": "administration", "Inköp & Produktion": "purchase_production", "Försäljning": "sales", "Organisation": "organisation"};

type NavSection = { label: string; items: typeof overviewNav };

const sections: NavSection[] = [
  { label: "Översikt", items: overviewNav },
  { label: "Jul", items: [{ title: "Etiketter hela ordern", url: "/jul", icon: Gift }, { title: "Kollietiketter svenska varor", url: "/jul/kolli", icon: Package }] },
  { label: "Inköp & Produktion", items: purchaseNav },
  { label: "Försäljning", items: salesNav },
  { label: "Organisation", items: orgNav },
];

export function ProductionSidebar({ collapsible = "icon" }: { collapsible?: "icon" | "offcanvas" } = {}) {
  const { t, lang, dir } = useStaffT();
  const menuTitle = (title: string) => MENU_KEYS[title] ? t(`meny.${MENU_KEYS[title]}`) : title;
  const { state, isMobile, setOpenMobile } = useSidebar();
  const closeMobileSidebar = () => { if (isMobile) setOpenMobile(false); };
  const collapsed = state === "collapsed";
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;
  const { getCount, markAsRead } = useNotifications();
  const chatUnread = useChatUnread();
  const incomingTransfers = useIncomingTransferCount(null);
  const { staff } = useStaffAuth();
  const staffLevel = staffLevelOf(staff);
  const canEditStamps = useCanEditStamps();
  const { hiddenUrls, itemOrder, sectionLabels, sectionOrder } = useLocalSidebarPrefs("production");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const LOCKED_URLS = ["/organisation"];

  useEffect(() => {
    const count = getCount(location.pathname);
    if (count > 0) {
      markAsRead.mutate(location.pathname);
    }
  }, [location.pathname]);

  return (
    <Sidebar lang={lang} dir={dir} collapsible={collapsible} className="border-r-2 border-r-amber-700/30 bg-gradient-to-b from-sidebar-background to-amber-950/10">
      <SidebarHeader className="p-4 space-y-2">
        <SidebarProfile collapsed={collapsed} />
        <PortalLogo
          portalName="production"
          fallbackIcon={Factory}
          iconColorClass="text-amber-400"
          iconBgClass="bg-amber-500/20"
          title="FiskHandel"
          subtitle={t("meny.wholesale")}
          collapsed={collapsed}
        />
      </SidebarHeader>

      <SidebarContent>
        {sections
          .map((section, sIdx) => ({
            ...section,
            label: sectionLabels.get(section.label) ?? section.label,
            sortOrder: sectionOrder.get(section.label) ?? sIdx,
            fallback: sIdx,
            items: section.items
              .filter(
                 (item) =>
                   canAccessRoute("production", item.url) &&
                   (!STAFF_MODULE_PATHS.includes(item.url) || canOpenStaffPage(staffLevel, item.url, canEditStamps)) &&
                   (LOCKED_URLS.includes(item.url) || !hiddenUrls.includes(item.url))
              )
              .map((item, i) => ({ ...item, sortOrder: itemOrder.get(item.url) ?? i, fallback: i }))
              .sort((a, b) => a.sortOrder - b.sortOrder || a.fallback - b.fallback),
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.fallback - b.fallback)
          .filter((section) => section.items.length > 0)
          .map((section) => (
          <SidebarGroup key={section.label}>
            <SidebarGroupLabel>{menuTitle(section.label)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <NavLink to={item.url} end onClick={closeMobileSidebar}>
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{menuTitle(item.title)}</span>}
                        {!collapsed && <NotificationBadge count={getCount(item.url) + (item.url === "/chat" ? chatUnread.total : 0) + (item.url === "/stock-transfers" || item.url === "/inventory" ? incomingTransfers : 0)} />}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => setCustomizeOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" />
              {!collapsed && <span>{t("meny.customize")}</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
          {bottomNav.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild isActive={isActive(item.url)}>
                <NavLink to={item.url} end onClick={closeMobileSidebar}>
                  <item.icon className="h-4 w-4" />
                  {!collapsed && <span>{menuTitle(item.title)}</span>}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        {!collapsed && (
          <p className="px-2 pb-1 text-[10px] leading-tight text-muted-foreground">{versionLabel()}</p>
        )}
      </SidebarFooter>

      <SidebarVisibilityDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        localScope="production"
        sections={sections.map((s) => ({
          label: s.label,
          items: s.items.map((i) => ({ title: menuTitle(i.title), url: i.url })),
        }))}
        lockedUrls={LOCKED_URLS}
      />
    </Sidebar>
  );
}
