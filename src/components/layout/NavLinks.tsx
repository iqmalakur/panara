"use client";

import { usePathname } from "next/navigation";
import { navItem } from "@/data/nav-item";
import { ScoringNavigationLink } from "./ScoringNavigation";

export const NavLinks = () => {
  const pathname = usePathname();

  return (
    <>
      {navItem.map(({ label, url, icon: NavIcon }) => {
        const isCurrentPage = pathname === url;
        const current = isCurrentPage ? "page" : "location";
        const isActive =
          isCurrentPage ||
          (url !== "/" && pathname.startsWith(`${url}/`));

        return (
          <ScoringNavigationLink
            key={url}
            href={url}
            aria-current={isActive ? current : undefined}
            className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl p-1
              text-xs whitespace-nowrap transition-colors focus-visible:outline-2
              focus-visible:outline-offset-2 focus-visible:outline-primary
              md:flex-row md:gap-2 md:px-3 md:text-sm ${
              isActive
                ? "font-semibold text-primary-dark md:bg-primary-soft"
                : "font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <span
              className={`flex h-7 w-14 items-center justify-center rounded-full md:size-auto ${
                isActive ? "bg-primary-soft" : ""
              }`}
            >
              <NavIcon className="size-5" />
            </span>
            {label}
          </ScoringNavigationLink>
        );
      })}
    </>
  );
};
