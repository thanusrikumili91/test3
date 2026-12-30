import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";

type SiteHeaderProps = {
  activePage: "home" | "planner";
};

export function SiteHeader({ activePage }: SiteHeaderProps) {
  return (
    <header className="border-b border-border/80 bg-background/90">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
        <Link to="/" aria-label="SmartTrip home" className="flex shrink-0 flex-col leading-none">
          <span className="text-[1.35rem] font-semibold tracking-[-0.07em] text-foreground">
            smart<span className="text-primary">trip</span>
          </span>
          <span className="mt-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground">
            adaptive itinerary system
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 sm:flex">
          <Link to="/" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Overview
          </Link>
          {activePage === "home" ? (
            <a
              href="#recovery-levels"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Recovery method
            </a>
          ) : (
            <span className="text-sm font-medium text-foreground" aria-current="page">
              Trip planner
            </span>
          )}
        </nav>

        <Link
          to="/planner"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 sm:px-5"
          aria-current={activePage === "planner" ? "page" : undefined}
        >
          <span>{activePage === "planner" ? "Planner open" : "Start planning"}</span>
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </header>
  );
}