import { createContext, useContext, useState, useEffect, useCallback, useMemo, lazy, Suspense, ComponentType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { recordNav } from "@/lib/navHistory";

export interface TabItem {
  path: string;
  title: string;
}

const PAGE_TITLES: Record<string, string> = {
  "/": "Översikt",
  "/image-feed": "Bildflöde",

  "/inventory": "Lagerhantering",
  "/orders": "Ordrar",
  "/customer-orders": "Kundbeställningar",
  "/personal": "Personal & Schema",
  "/efterstamplingar": "Registrera efterstämplingar",
  "/suppliers": "Leverantörer",
  "/customers": "Kunder",
  "/stores": "Butiker",
  "/wholesale": "Grossist",
  "/organisation": "Organisation",
  "/profile": "Min profil",
  "/staff": "Personal",
  "/reports": "Rapporter",
  "/finance": "Ekonomi",
  "/forecasts": "Prognoser",
  "/invoices": "Fakturor",
  "/purchase-reporting": "Inköpsrapporter",
  "/purchase-reconciliation": "Behovsavstämning",
  "/size-grades": "Storlekssortering",
  "/produktion-recept": "Produktion",
  "/transformation-recipes": "Omvandlingsrecept",
  "/etiketter": "Etiketter",
  "/jul": "Jul",
  "/jul/kolli": "Kollietiketter svenska varor",
  "/receiving": "Inleveranser",
  "/products": "Produkter",
  "/barcodes": "Streckkoder",
  "/pricing": "Prissättning",
  "/purchase-schedule": "Inköpsschema",
  "/production-schedule": "Produktionsschema",
  "/production-reporting": "Produktionsrapporter",
  "/audit": "Revision & Logg",
  "/bug-reports": "Felrapporter",

  "/settings": "Inställningar",
  "/shop-reports": "Butiksrapporter",
  "/schedule": "Kalender",
  "/map-settings": "Kartinställningar",
  "/meetings": "Mötesprotokoll",
  "/landing-settings": "Inloggningssida",
  "/chat": "Chatt",
  "/checklist": "Checklista",
  "/uppgifter": "Uppgifter",
  "/attestera": "Attestera",
  "/tavlan": "Tavlan",
  "/samtal": "Samtal",
  "/meddelanden": "Meddelanden",
  "/rostrapporter": "Röstrapporter",
  "/systemkontroll": "Systemkontroll",
  "/flow": "CaballaFlow",
  "/resultat": "Resultat",
  "/likviditet": "Likviditet",
  "/ny-butik": "Ny butik",
  "/myndighetsarenden": "Myndighetsärenden",
  "/manual": "Manual",
  "/dagsrapport": "Dagsrapport",
  "/rakna": "Räkna varor",
  "/m/inventering": "Räkna varor",
  "/dagens-bestallning": "Dagens beställning",
  "/inkomna-bestallningar": "Inkomna beställningar",
  "/viktiga-papper": "Viktiga papper",
  "/staff-rules": "Regler & OB",
  "/payroll-exports": "Löneunderlag",
  "/payroll-basis": "Löneunderlag per period",
  "/vehicles": "Bilar & Maskiner",
  "/establishments": "Anläggningar",
  "/legal-entities": "Bolag",
  "/food-safety": "Egenkontroll",
  "/haccp": "HACCP dagsjournal",
  "/production": "Produktion",
  "/stock-movements": "Lagerrörelser",
  "/stock-disappearance": "Försvunnet ur lagret",
  "/traceability": "Spårbarhet",
  "/coverage": "Datakvalitet",
  "/system-status": "Systemstatus",
  "/lager-blueprint": "Lagerblueprint",
  "/pos-live": "Kassa live",
  "/pos-fundament": "POS-fundament",
  "/pos-priser": "POS-priser",
};

export function getTitleForPath(path: string): string {
  if (path.startsWith("/customer-orders/kund/")) return "Kundkort";
  if (path.startsWith("/uppgift/")) return "Uppgift";
  if (path.startsWith("/lot/")) return "Parti";
  if (path.startsWith("/person/")) return "Person";
  return PAGE_TITLES[path] || "Sida";
}


interface TabsContextValue {
  tabs: TabItem[];
  activeTab: string;
  closeTab: (path: string) => void;
  switchTab: (path: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

export function TabsProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [tabs, setTabs] = useState<TabItem[]>([
    { path: location.pathname, title: getTitleForPath(location.pathname) },
  ]);
  const [activeTab, setActiveTab] = useState(location.pathname);

  // When location changes, add tab if not exists and persist route
  useEffect(() => {
    const path = location.pathname;
    setActiveTab(path);
    sessionStorage.setItem("erp_last_route", path);
    recordNav(`${path}${location.search}`, getTitleForPath(path));
    setTabs((prev) => {
      if (prev.some((t) => t.path === path)) return prev;
      return [...prev, { path, title: getTitleForPath(path) }];
    });
  }, [location.pathname]);

  // On mount, restore last route if we landed on "/"
  useEffect(() => {
    const saved = sessionStorage.getItem("erp_last_route");
    if (saved && saved !== "/" && location.pathname === "/") {
      navigate(saved, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeTab = useCallback(
    (path: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.findIndex((t) => t.path === path);
        const next = prev.filter((t) => t.path !== path);
        if (path === activeTab) {
          const newIdx = Math.min(idx, next.length - 1);
          navigate(next[newIdx].path);
        }
        return next;
      });
    },
    [activeTab, navigate]
  );

  const switchTab = useCallback(
    (path: string) => {
      navigate(path);
    },
    [navigate]
  );

  return (
    <TabsContext.Provider value={{ tabs, activeTab, closeTab, switchTab }}>
      {children}
    </TabsContext.Provider>
  );
}

/**
 * Flikarna är ren bekvämlighet. Saknas de av någon anledning ska sidan
 * fortfarande fungera — vanlig navigering används då istället för ett krasch-fel.
 */
export function useTabs(): TabsContextValue {
  const ctx = useContext(TabsContext);
  const location = useLocation();
  const navigate = useNavigate();
  const fallback = useMemo<TabsContextValue>(
    () => ({
      tabs: [{ path: location.pathname, title: getTitleForPath(location.pathname) }],
      activeTab: location.pathname,
      closeTab: () => {},
      switchTab: (path: string) => navigate(path),
    }),
    [location.pathname, navigate]
  );
  return ctx ?? fallback;
}
