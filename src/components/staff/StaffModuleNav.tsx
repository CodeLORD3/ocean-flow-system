import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSite } from "@/contexts/SiteContext";
import { staffItemOf, staffSectionsForSite, staffSectionOf } from "@/lib/staffModuleNav";
import { staffLevelOf } from "@/lib/staffModuleAccess";
import { useCanEditStamps } from "@/hooks/useCanEditStamps";
import { useStaffAuth } from "@/contexts/StaffAuthContext";

/**
 * Flikraden för personalmodulen: alla huvudmenyer högst upp. Undermenyn visas
 * först när man trycker på sin förälder — inget öppnas av sig självt förutom
 * sektionen man står i. Behörighetsfiltreringen ligger i staffSectionsForSite.
 */
export function StaffModuleNav() {
  const { site } = useSite();
  const { staff } = useStaffAuth();
  const location = useLocation();
  const canEditStamps = useCanEditStamps();
  const sections = staffSectionsForSite(site, staffLevelOf(staff), canEditStamps);

  const active = staffSectionOf(sections, location.pathname);
  const activeKey = active?.key ?? (location.pathname === "/personal" ? "start" : null);
  const [openKey, setOpenKey] = useState<string | null>(activeKey);

  /** Byter man sida hör undermenyn till den nya sektionen. */
  useEffect(() => {
    setOpenKey(activeKey);
  }, [activeKey]);

  if (sections.length === 0) return null;

  const openSection = sections.find((section) => section.key === openKey) ?? null;
  const subItems = openSection?.direct ? [] : openSection?.items ?? [];
  const activeItem = staffItemOf(active, location.pathname);
  const views = activeItem && openSection?.key === active?.key && activeItem.views.length > 1 ? activeItem.views : [];

  return (
    <div className="sticky top-0 z-20 max-md:static -mx-3 mb-4 bg-[var(--sl-bg)] px-3 sm:-mx-5 sm:px-5">
      <nav className="sl-tabs -mx-3 rounded-b-[var(--sl-radius)] px-3 sm:-mx-5 sm:px-5" aria-label="Personal och schema">
        {sections.map((section) => {
          const isOpen = openKey === section.key;
          const isActive = activeKey === section.key;
          if (section.items.length === 0 || section.direct) {
            return (
              <NavLink
                key={section.key}
                to={section.url || "/personal"}
                end
                onClick={() => setOpenKey(section.key)}
                className={cn("sl-tab", isActive && "sl-tab--active")}
              >
                <section.icon size={15} />
                <span>{section.label}</span>
              </NavLink>
            );
          }
          return (
            <button
              key={section.key}
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenKey(isOpen ? null : section.key)}
              className={cn("sl-tab", (isActive || isOpen) && "sl-tab--active")}
            >
              <section.icon size={15} />
              <span>{section.label}</span>
              <ChevronDown size={13} className={cn("transition-transform", isOpen && "rotate-180")} />
            </button>
          );
        })}
      </nav>
      {subItems.length > 0 ? (
        <div className="sl-subtabs" aria-label={`${openSection?.label} — sidor`}>
          {subItems.map((item) => (
            <NavLink
              key={item.url}
              to={item.url}
              end
              title={item.desc}
              className={cn("sl-subtab", item.views.some((v) => v.url === location.pathname) && "sl-subtab--active")}
            >
              {item.title}
            </NavLink>
          ))}
        </div>
      ) : null}
      {views.length > 0 ? (
        <div className="sl-views" aria-label={`${activeItem?.title} — vyer`}>
          {views.map((view) => (
            <NavLink
              key={view.url}
              to={view.url}
              end
              className={cn("sl-view", view.url === location.pathname && "sl-view--active")}
            >
              {view.title}
            </NavLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}


/** Tunn wrapper som lägger flikraden ovanför en befintlig personalsida. */
export function WithStaffNav({ children }: { children: ReactNode }) {
  return (
    <div className="staff-light staff-mobile-page flex h-full w-full flex-col overflow-auto px-3 pb-5 sm:px-5 max-md:h-auto max-md:overflow-visible">
      <StaffModuleNav />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
