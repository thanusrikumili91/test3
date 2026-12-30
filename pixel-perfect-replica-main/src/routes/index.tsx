import { ArrowDown, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmartTrip — Trips change. Your must-haves stay." },
      {
        name: "description",
        content:
          "Plan a 2–3 day Hyderabad trip with an adaptive itinerary that protects what matters when plans change.",
      },
      { property: "og:title", content: "SmartTrip — Adaptive itinerary planning" },
      {
        property: "og:description",
        content: "A Hyderabad itinerary planner built to recover when the day changes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const recoveryLevels = [
  {
    number: "01",
    eyebrow: "FIRST RESPONSE",
    title: "Replace one affected activity",
    description:
      "Start with the smallest possible repair, leaving the rest of the day in place where feasible.",
    tag: "Same day · one activity",
  },
  {
    number: "02",
    eyebrow: "IF NEEDED",
    title: "Rearrange that day",
    description:
      "If a simple swap is not enough, reshape the day around its fixed commitments and requirements.",
    tag: "Same day · broader repair",
  },
  {
    number: "03",
    eyebrow: "LAST RESORT",
    title: "Rework the remaining days",
    description:
      "Only when the day cannot be repaired, consider the remaining trip—preserving completed and fixed plans where feasible.",
    tag: "Remaining trip · escalated",
  },
];

function HomePage() {
  return (
    <div className="min-h-screen overflow-hidden bg-background">
      <SiteHeader activePage="home" />

      <main>
        <section className="relative isolate">
          <div className="smarttrip-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[38rem] opacity-70" />
          <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-24 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(390px,0.9fr)] lg:items-center lg:gap-16 lg:pb-32 lg:pt-28">
            <div className="max-w-2xl">
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line-strong bg-background/80 px-3 py-1.5 font-mono text-[0.65rem] font-medium uppercase tracking-[0.16em] text-primary">
                <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
                A more resilient way to explore Hyderabad
              </p>
              <h1 className="max-w-[13ch] text-5xl font-semibold leading-[0.98] tracking-[-0.055em] text-foreground sm:text-6xl lg:text-[4.5rem]">
                Trips change.
                <br />
                <span className="font-editorial font-normal italic text-primary">Your must-haves</span>
                <br />
                stay in view.
              </h1>
              <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                SmartTrip builds around your requirements, then repairs the itinerary when
                weather, crowds, or a closed door disrupt the day.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  to="/planner"
                  className="group inline-flex min-h-13 items-center gap-3 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
                >
                  Start planning
                  <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <a
                  href="#recovery-levels"
                  className="inline-flex min-h-12 items-center gap-2 px-2 text-sm font-medium text-foreground"
                >
                  See the recovery method
                  <ArrowDown aria-hidden="true" className="size-4 text-muted-foreground" />
                </a>
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-5 font-mono text-[0.68rem] uppercase tracking-[0.13em] text-muted-foreground">
                <span>Hyderabad only</span>
                <span className="text-line-strong" aria-hidden="true">/</span>
                <span>2–3 day trips</span>
                <span className="text-line-strong" aria-hidden="true">/</span>
                <span>No silent trade-offs</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[550px] lg:ml-auto">
              <div className="absolute -right-4 -top-5 z-10 rounded-2xl border border-border bg-card px-4 py-3 shadow-md sm:-right-6 sm:top-7">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <span className="flex size-6 items-center justify-center rounded-full bg-surface-soft text-primary">
                    <ShieldCheck aria-hidden="true" className="size-3.5" />
                  </span>
                  Constraints stay visible
                </div>
              </div>
              <div className="relative overflow-hidden rounded-[2rem] bg-primary p-6 text-primary-foreground shadow-xl sm:p-9">
                <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-signal/20 blur-3xl" />
                <div className="relative">
                  <div className="flex items-center justify-between gap-3 border-b border-primary-foreground/15 pb-5">
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.17em] text-primary-foreground/65">
                        The recovery sequence
                      </p>
                      <p className="mt-1 text-sm font-medium">Escalate only when needed</p>
                    </div>
                    <span className="rounded-full border border-primary-foreground/20 px-3 py-1 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-primary-foreground/70">
                      3 levels
                    </span>
                  </div>

                  <div className="relative mt-7 space-y-3 before:absolute before:bottom-7 before:left-[1.22rem] before:top-7 before:w-px before:bg-primary-foreground/20">
                    {recoveryLevels.map((level, index) => (
                      <div
                        key={level.number}
                        className={`relative flex gap-4 rounded-2xl border p-4 transition-colors ${
                          index === 0
                            ? "border-primary-foreground/25 bg-primary-foreground/10"
                            : "border-transparent bg-primary-foreground/[0.045]"
                        }`}
                      >
                        <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-primary-foreground/25 bg-primary text-xs font-semibold tabular-nums">
                          {level.number}
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <p className="font-mono text-[0.57rem] uppercase tracking-[0.15em] text-primary-foreground/60">
                            {level.eyebrow}
                          </p>
                          <p className="mt-1 text-sm font-semibold leading-5 sm:text-base">
                            {level.title}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-primary-foreground/65">
                            {level.tag}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex items-start gap-3 rounded-xl bg-primary-foreground/10 px-4 py-3.5">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-signal" />
                    <p className="text-xs leading-5 text-primary-foreground/80">
                      Completed, fixed, and unaffected activities are preserved where feasible.
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-center font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                A planning method · not a sample itinerary
              </p>
            </div>
          </div>
        </section>

        <section id="recovery-levels" className="scroll-mt-8 border-y border-border bg-card/60">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
            <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
              <div>
                <p className="font-mono text-[0.67rem] font-medium uppercase tracking-[0.18em] text-primary">
                  A deliberate fallback
                </p>
                <h2 className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-[-0.04em] text-foreground sm:text-4xl">
                  Repair the smallest part first.
                </h2>
              </div>
              <p className="max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
                One disruption should not rewrite an entire trip. SmartTrip works through a
                recovery sequence and only expands the change when a smaller repair is not feasible.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {recoveryLevels.map((level) => (
                <article key={level.number} className="rounded-3xl border border-border bg-background p-6 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <span className="font-editorial text-4xl italic text-primary/70">{level.number}</span>
                    <span className="rounded-full bg-surface-soft px-3 py-1 font-mono text-[0.58rem] uppercase tracking-[0.13em] text-primary">
                      {level.eyebrow}
                    </span>
                  </div>
                  <h3 className="mt-8 text-xl font-semibold tracking-[-0.03em] text-foreground">
                    {level.title}
                  </h3>
                  <p className="mt-3 min-h-[5.25rem] text-sm leading-6 text-muted-foreground">
                    {level.description}
                  </p>
                  <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-xs font-medium text-foreground">
                    <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
                    {level.tag}
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-border bg-surface-soft/70 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div className="flex items-start gap-3">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                <p className="max-w-3xl text-sm leading-6 text-foreground">
                  If the requirements cannot all be met, the conflict should be shown—not quietly
                  relaxed to make a plan look feasible.
                </p>
              </div>
              <Link to="/planner" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-primary">
                Set your requirements
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="flex flex-col gap-7 rounded-[2rem] bg-accent-soft p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
            <div className="max-w-2xl">
              <p className="font-mono text-[0.65rem] uppercase tracking-[0.17em] text-signal-foreground">
                Start with what matters
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                Build the boundaries before the itinerary.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                Choose your dates, must-haves, and flexible preferences for a short Hyderabad trip.
              </p>
            </div>
            <Link
              to="/planner"
              className="inline-flex min-h-13 shrink-0 items-center justify-center gap-3 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5"
            >
              Open trip planner
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-7 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-semibold tracking-[-0.03em] text-foreground">smarttrip</span>
          <span>Adaptive planning for Hyderabad · 2–3 day trips</span>
          <span>Made for changing plans.</span>
        </div>
      </footer>
    </div>
  );
}
