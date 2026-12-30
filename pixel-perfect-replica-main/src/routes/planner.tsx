import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, LoaderCircle, Plus, ShieldCheck, X } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { SiteHeader } from "@/components/site-header";
import {
  ACCESSIBILITY_OPTIONS,
  API_CONTRACT_STATUS,
  INTEREST_OPTIONS,
  WEATHER_OPTIONS,
  isSampleMode,
  submitTripPlanningRequest,
  type FixedCommitment,
  type TripSubmissionResult,
} from "@/lib/api";
import { useTripPlanner } from "@/lib/trip-context";
import { validatePlannerDraft, type PlannerValidationErrors } from "@/lib/planner-validation";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/planner")({
  head: () => ({
    meta: [
      { title: "Trip planner — SmartTrip" },
      {
        name: "description",
        content: "Set required commitments and flexible preferences for a 2–3 day Hyderabad trip.",
      },
      { property: "og:title", content: "Trip planner — SmartTrip" },
      {
        property: "og:description",
        content: "Define what is fixed and what can flex before planning your Hyderabad trip.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerPage,
});

function toggleChoice<T extends string>(values: T[], value: T, isChecked: boolean): T[] {
  return isChecked ? [...values, value] : values.filter((item) => item !== value);
}

function PlannerPage() {
  const { draft, updateDraft } = useTripPlanner();
  const [errors, setErrors] = useState<PlannerValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submission, setSubmission] = useState<TripSubmissionResult | null>(null);
  const [planFeedback, setPlanFeedback] = useState("");
  const [disruption, setDisruption] = useState("");
  const [recovery, setRecovery] = useState<{ level: string; message: string; replacement: string } | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const update = (patch: Parameters<typeof updateDraft>[0]) => {
    const nextDraft = { ...draft, ...patch };
    updateDraft(patch);
    setErrors((current) =>
      Object.keys(current).length > 0 ? validatePlannerDraft(nextDraft, today) : current,
    );
    setSubmission(null);
    setSubmitError("");
  };

  const updateCommitment = (id: string, patch: Partial<FixedCommitment>) => {
    update({
      commitments: draft.commitments.map((commitment) =>
        commitment.id === id ? { ...commitment, ...patch } : commitment,
      ),
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmission(null);
    setSubmitError("");

    const nextErrors = validatePlannerDraft(draft, today);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await submitTripPlanningRequest({
        mandatory: {
          startDate: draft.startDate,
          days: draft.days === 3 ? 3 : 2,
          budgetInr: Number(draft.budgetInr),
          accessibilityNeeds: draft.accessibilityNeeds,
          dailyHours: { start: draft.dailyStart, end: draft.dailyEnd },
          commitments: draft.commitments.map(({ id: _id, ...commitment }) => commitment),
        },
        flexible: {
          interests: draft.interests,
          crowdTolerance: draft.crowdTolerance,
          weatherPreferences: draft.weatherPreferences,
        },
      });
      setSubmission(result);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const addCommitment = () => {
    const commitment: FixedCommitment = {
      id: crypto.randomUUID(),
      day: 1,
      title: "",
      startsAt: "12:00",
      endsAt: "13:00",
    };
    update({ commitments: [...draft.commitments, commitment] });
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader activePage="planner" />

      <main className="mx-auto max-w-7xl px-5 pb-20 pt-9 sm:px-8 sm:pt-14">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to overview
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(260px,0.72fr)_minmax(0,1.28fr)] lg:gap-16">
          <aside className="lg:sticky lg:top-8 lg:self-start">
            <p className="font-mono text-[0.65rem] font-medium uppercase tracking-[0.18em] text-primary">
              Hyderabad · trip setup
            </p>
            <h1 className="mt-4 max-w-sm text-4xl font-semibold leading-[1.03] tracking-[-0.05em] text-foreground sm:text-5xl">
              Start with the
              <br />
              <span className="font-editorial font-normal italic text-primary">non-negotiables.</span>
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">
              Separate what must hold from what can flex. This step captures your brief; it does not
              calculate or promise a feasible itinerary.
            </p>

            <div className="mt-8 rounded-3xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-soft text-primary">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Your boundaries are explicit</h2>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Fixed commitments and accessibility needs are marked as required. Interests,
                    crowd comfort, and weather preferences stay flexible.
                  </p>
                </div>
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                    API contract · {API_CONTRACT_STATUS}
                  </span>
                  <span className="rounded-full bg-accent-soft px-2.5 py-1 font-mono text-[0.58rem] uppercase tracking-[0.11em] text-signal-foreground">
                    {isSampleMode ? "Sample data mode" : "REST endpoint configured"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-line-strong px-5 py-4">
              <div className="flex items-start gap-3">
                <CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-xs leading-5 text-muted-foreground">
                  No itinerary exists yet. The Dashboard, recovery controls, map, and evaluation
                  views will be added in later stages.
                </p>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">01</span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-primary">Required</p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">Trip basics</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Set your travel window and total trip budget.</p>
                  </div>
                </div>

                <div className="mt-7 grid gap-6 sm:grid-cols-2">
                  <div>
                    <label htmlFor="start-date" className="text-sm font-medium text-foreground">Start date <span className="text-primary">*</span></label>
                    <input
                      id="start-date"
                      type="date"
                      value={draft.startDate}
                      onChange={(event) => update({ startDate: event.target.value })}
                      aria-required="true"
                      aria-invalid={Boolean(errors.startDate)}
                      aria-describedby={errors.startDate ? "start-date-error" : undefined}
                      className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-hidden transition focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    {errors.startDate && <p id="start-date-error" className="mt-2 text-xs font-medium text-destructive">{errors.startDate}</p>}
                  </div>

                  <fieldset>
                    <legend className="text-sm font-medium text-foreground">Trip length <span className="text-primary">*</span></legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {[2, 3].map((days) => (
                        <label key={days} className="cursor-pointer">
                          <input
                            type="radio"
                            name="trip-length"
                            value={days}
                            checked={draft.days === days}
                            onChange={() => update({ days })}
                            className="peer sr-only"
                          />
                          <span
                            className={`flex min-h-12 items-center justify-center rounded-xl border px-3 text-sm font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring ${draft.days === days ? "border-primary bg-surface-soft text-primary" : "border-input bg-background text-muted-foreground hover:bg-muted"}`}
                          >
                            {days} days
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors.days && <p className="mt-2 text-xs font-medium text-destructive">{errors.days}</p>}
                  </fieldset>

                  <div className="sm:col-span-2">
                    <label htmlFor="budget-inr" className="text-sm font-medium text-foreground">Total trip budget <span className="text-primary">*</span></label>
                    <div className="relative mt-2">
                      <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-medium text-muted-foreground" aria-hidden="true">₹</span>
                      <input
                        id="budget-inr"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        placeholder="For example, 15000"
                        value={draft.budgetInr}
                        onChange={(event) => update({ budgetInr: event.target.value })}
                        aria-required="true"
                        aria-invalid={Boolean(errors.budgetInr)}
                        aria-describedby={errors.budgetInr ? "budget-error" : "budget-hint"}
                        className="h-12 w-full rounded-xl border border-input bg-background pl-9 pr-4 text-sm text-foreground outline-hidden transition placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                    {errors.budgetInr ? <p id="budget-error" className="mt-2 text-xs font-medium text-destructive">{errors.budgetInr}</p> : <p id="budget-hint" className="mt-2 text-xs text-muted-foreground">A planning limit in Indian rupees; feasibility is determined by the backend.</p>}
                  </div>
                </div>
              </section>

              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">02</span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-primary">Must hold</p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">Required constraints</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">These are mandatory requirements, not suggestions.</p>
                  </div>
                </div>

                <fieldset className="mt-7">
                  <legend className="text-sm font-semibold text-foreground">Accessibility needs</legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Select every requirement the itinerary must respect.</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {ACCESSIBILITY_OPTIONS.map((option) => {
                      const checked = draft.accessibilityNeeds.includes(option.value);
                      return (
                        <label key={option.value} className="group flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-background px-3.5 transition-colors has-[:checked]:border-primary has-[:checked]:bg-surface-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => update({ accessibilityNeeds: toggleChoice(draft.accessibilityNeeds, option.value, event.target.checked) })}
                            className="size-4 accent-primary"
                          />
                          <span className="text-sm text-foreground">{option.label}</span>
                          {checked && <Check aria-hidden="true" className="ml-auto size-4 text-primary" />}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <legend className="text-sm font-semibold text-foreground">Fixed commitments</legend>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">Required appointments or stops at a set time.</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={addCommitment}>
                      <Plus aria-hidden="true" />
                      Add commitment
                    </Button>
                  </div>

                  {draft.commitments.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-line-strong bg-background px-4 py-4 text-sm text-muted-foreground">
                      No fixed commitments added. Add one if a specific time or stop must not move.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {draft.commitments.map((commitment, index) => (
                        <div key={commitment.id} className="rounded-2xl border border-border bg-background p-4">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <span className="font-mono text-[0.6rem] uppercase tracking-[0.13em] text-muted-foreground">Commitment {index + 1}</span>
                            <button
                              type="button"
                              onClick={() => update({ commitments: draft.commitments.filter((item) => item.id !== commitment.id) })}
                              className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                              aria-label={`Remove commitment ${index + 1}`}
                            >
                              <X aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
                              Commitment name
                              <input
                                type="text"
                                value={commitment.title}
                                onChange={(event) => updateCommitment(commitment.id, { title: event.target.value })}
                                placeholder="For example, a family lunch"
                                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal text-foreground outline-hidden placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring"
                              />
                            </label>
                            <label className="text-xs font-medium text-muted-foreground">
                              Trip day
                              <input
                                type="number"
                                min="1"
                                max={draft.days}
                                value={commitment.day}
                                onChange={(event) => updateCommitment(commitment.id, { day: Number(event.target.value) })}
                                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-xs font-medium text-muted-foreground">
                                From
                                <input type="time" value={commitment.startsAt} onChange={(event) => updateCommitment(commitment.id, { startsAt: event.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-2 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
                              </label>
                              <label className="text-xs font-medium text-muted-foreground">
                                Until
                                <input type="time" value={commitment.endsAt} onChange={(event) => updateCommitment(commitment.id, { endsAt: event.target.value })} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-2 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {errors.commitments && <p role="alert" className="mt-3 text-xs font-medium text-destructive">{errors.commitments}</p>}
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">Daily hours</legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Required window for planned activities each day.</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-muted-foreground">
                      Start
                      <input type="time" value={draft.dailyStart} onChange={(event) => update({ dailyStart: event.target.value })} aria-invalid={Boolean(errors.dailyHours)} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      End
                      <input type="time" value={draft.dailyEnd} onChange={(event) => update({ dailyEnd: event.target.value })} aria-invalid={Boolean(errors.dailyHours)} aria-describedby={errors.dailyHours ? "hours-error" : undefined} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
                    </label>
                  </div>
                  {errors.dailyHours && <p id="hours-error" className="mt-2 text-xs font-medium text-destructive">{errors.dailyHours}</p>}
                </fieldset>
              </section>

              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">03</span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-muted-foreground">Can flex</p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">Flexible preferences</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Use these to guide choices without treating them as hard constraints.</p>
                  </div>
                </div>

                <fieldset className="mt-7">
                  <legend className="text-sm font-semibold text-foreground">Interests</legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Pick the kinds of places you would enjoy prioritizing.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {INTEREST_OPTIONS.map((option) => {
                      const checked = draft.interests.includes(option.value);
                      return (
                        <label key={option.value} className="cursor-pointer">
                          <input type="checkbox" checked={checked} onChange={(event) => update({ interests: toggleChoice(draft.interests, option.value, event.target.checked) })} className="peer sr-only" />
                          <span className="inline-flex min-h-10 items-center rounded-full border border-border bg-background px-4 text-sm text-muted-foreground transition-colors peer-checked:border-primary peer-checked:bg-surface-soft peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                            {option.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">Crowd tolerance</legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">A preference only; any later crowd figures will be labelled simulated.</p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {([
                      ["low", "Prefer quieter"],
                      ["moderate", "Some crowds are okay"],
                      ["high", "Crowds are fine"],
                    ] as const).map(([value, label]) => (
                      <label key={value} className="cursor-pointer">
                        <input
                          type="radio"
                          name="crowd-tolerance"
                          value={value}
                          checked={draft.crowdTolerance === value}
                          onChange={() => update({ crowdTolerance: value })}
                          className="peer sr-only"
                        />
                        <span
                          className={`flex min-h-11 items-center rounded-xl border px-3 text-left text-xs font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring ${draft.crowdTolerance === value ? "border-primary bg-surface-soft text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}
                        >
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">Weather preferences</legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Optional guidance for weather-sensitive choices.</p>
                  <div className="mt-4 space-y-2">
                    {WEATHER_OPTIONS.map((option) => (
                      <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-transparent px-3 transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                        <input type="checkbox" checked={draft.weatherPreferences.includes(option.value)} onChange={(event) => update({ weatherPreferences: toggleChoice(draft.weatherPreferences, option.value, event.target.checked) })} className="size-4 accent-primary" />
                        <span className="text-sm text-foreground">{option.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </section>

              {Object.keys(errors).length > 0 && (
                <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm text-destructive">
                  Review the highlighted fields before sending your trip brief.
                </div>
              )}

              {submitError && (
                <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm text-destructive">
                  {submitError}
                </div>
              )}

              {submission && (
                <div role="status" aria-live="polite" className="rounded-2xl border border-primary/25 bg-surface-soft px-5 py-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-primary">
                      <Check aria-hidden="true" className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {submission.source === "sample" ? "Sample data response" : "Backend acknowledgement"}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {submission.source === "sample"
                          ? "The backend was unavailable, so SmartTrip generated a clearly labelled sample itinerary for demonstration."
                          : "The backend accepted your trip brief."}
                      </p>
                      <p className="mt-2 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {submission.source === "sample" ? "Sample data" : "REST response"} · provisional reference {submission.tripId}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {submission?.source === "sample" && submission.itinerary && (
                <section aria-label="Sample itinerary results" className="space-y-5 rounded-3xl border border-primary/25 bg-card p-5 shadow-sm sm:p-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-primary">Generated demonstration results</p>
                      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-foreground">Your Hyderabad itinerary</h2>
                      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                        Illustrative sample stops are shown because the backend did not respond. Verify timings, availability, travel time, and costs before travelling.
                      </p>
                    </div>
                    <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-3 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-signal-foreground">Sample · not live data</span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">Trip duration</p>
                      <p className="mt-1 text-xl font-semibold text-foreground">{submission.itinerary.length} days</p>
                    </div>
                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">Budget input</p>
                      <p className="mt-1 text-xl font-semibold text-foreground">₹{Number(draft.budgetInr).toLocaleString("en-IN")}</p>
                    </div>
                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">Demo estimate</p>
                      <p className="mt-1 text-xl font-semibold text-foreground">₹{(submission.estimatedBudgetInr ?? 0).toLocaleString("en-IN")}</p>
                    </div>
                  </div>

                  {submission.fallbackReason && (
                    <p className="rounded-xl border border-border px-4 py-3 text-xs leading-5 text-muted-foreground">
                      Fallback reason: {submission.fallbackReason}
                    </p>
                  )}

                  <div className="space-y-4">
                    {submission.itinerary.map((day) => (
                      <article key={day.day} className="rounded-2xl border border-border p-4 sm:p-5">
                        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
                          <div>
                            <p className="font-mono text-[0.58rem] uppercase tracking-[0.13em] text-primary">Day {day.day}</p>
                            <h3 className="mt-1 text-base font-semibold text-foreground">{day.title}</h3>
                          </div>
                          <span className="rounded-full bg-surface-soft px-3 py-1 text-xs text-muted-foreground">{day.stops.length} stops</span>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)] lg:items-start">
                        <div className="space-y-3">
                          {day.stops.map((stop, index) => (
                            <div key={`${day.day}-${stop.time}-${stop.title}`} className="flex gap-3">
                              <div className="flex w-14 shrink-0 flex-col items-center">
                                <span className="font-mono text-xs font-semibold tabular-nums text-foreground">{stop.time}</span>
                                {index < day.stops.length - 1 && <span className="mt-2 min-h-7 w-px flex-1 bg-border" />}
                              </div>
                              <div className="min-w-0 flex-1 rounded-xl bg-surface-soft/70 px-3 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-semibold text-foreground">{stop.title}</h4>
                                  <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.08em] text-muted-foreground">{stop.fixed ? "Fixed" : stop.category}</span>
                                </div>
                                <p className="mt-1 text-xs text-primary">{stop.area}</p>
                                <p className="mt-1 text-xs leading-5 text-muted-foreground">{stop.description}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                        {day.stops.length > 0 && (
                          <aside className="overflow-hidden rounded-xl border border-border bg-background">
                            <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-3">
                              <div>
                                <p className="text-sm font-semibold text-foreground">Day {day.day} route map</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">Locations in itinerary order</p>
                              </div>
                              <span className="rounded-full bg-surface-soft px-2.5 py-1 text-xs text-muted-foreground">{day.stops.length} places</span>
                            </div>
                            <iframe
                              title={`Google Maps locations for day ${day.day}`}
                              src={`https://www.google.com/maps?q=${encodeURIComponent(day.stops.map((stop) => `${stop.title}, ${stop.area}, Hyderabad`).join(" to "))}&output=embed`}
                              className="h-64 w-full border-0"
                              loading="lazy"
                              referrerPolicy="no-referrer-when-downgrade"
                            />
                            <div className="space-y-2 p-3">
                              <p className="text-xs leading-5 text-muted-foreground">Open the full route in Google Maps to see road distances, travel times, and turn-by-turn directions between stops.</p>
                              <a
                                href={`https://www.google.com/maps/dir/${day.stops.map((stop) => encodeURIComponent(`${stop.title}, ${stop.area}, Hyderabad`)).join("/")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                              >
                                View route & distances in Google Maps
                              </a>
                            </div>
                          </aside>
                        )}
                        </div>
                      </article>
                    ))}
                  </div>

                  <section className="rounded-2xl border border-border bg-background p-4 sm:p-5">
                    <p className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-primary">Plan review</p>
                    <h3 className="mt-2 text-lg font-semibold text-foreground">Does this plan work for you?</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Tell SmartTrip what you want changed. Your feedback is used here to demonstrate the next planning step.</p>
                    <textarea
                      value={planFeedback}
                      onChange={(event) => setPlanFeedback(event.target.value)}
                      rows={3}
                      placeholder="For example: Start later, add more nature places, reduce travel, or change Day 2..."
                      className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <p className="mt-2 text-xs text-muted-foreground">You can also report a disruption below at any time.</p>
                  </section>

                  <section className="rounded-2xl border border-primary/25 bg-surface-soft/50 p-4 sm:p-5">
                    <p className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-primary">Adaptive disruption recovery</p>
                    <h3 className="mt-2 text-lg font-semibold text-foreground">Has anything changed or gone wrong?</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Describe a possible or unexpected disruption—such as heavy rain, a closed attraction, traffic, delay, or a change in your availability. SmartTrip will identify the likely issue and demonstrate a suitable plan adjustment.</p>
                    <textarea
                      value={disruption}
                      onChange={(event) => { setDisruption(event.target.value); setRecovery(null); }}
                      rows={3}
                      placeholder="Example: Heavy rain is expected near Golconda Fort, so that outdoor visit may not be possible."
                      className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <Button
                      type="button"
                      className="mt-3 rounded-full"
                      disabled={!disruption.trim()}
                      onClick={() => {
                        const value = disruption.toLowerCase();
                        const weather = /rain|storm|heat|weather|flood/.test(value);
                        const closure = /closed|closure|unavailable|cancel/.test(value);
                        const delay = /traffic|delay|late|slow/.test(value);
                        const level = weather || closure ? "Level 1 · Local repair" : delay ? "Level 2 · Same-day repair" : "Level 1 · Local repair";
                        const replacement = weather
                          ? "Move the affected outdoor stop and use an indoor option such as Salar Jung Museum; keep unaffected activities in place."
                          : closure
                            ? "Replace the unavailable attraction with a nearby alternative and preserve the remaining schedule."
                            : delay
                              ? "Reorder the affected day's flexible stops, keeping fixed commitments and completed activities protected."
                              : "Treat the reported change as an affected activity, find a suitable alternative, and preserve the rest of the day where feasible.";
                        setRecovery({ level, message: "Likely disruption identified from your description. The smallest repair is attempted first; escalation to same-day or cross-day repair is needed only if this option is infeasible.", replacement });
                      }}
                    >
                      Check disruption and adjust plan
                    </Button>
                    {recovery && (
                      <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-primary/20 bg-card p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{recovery.level}</p>
                        <p className="mt-2 text-sm font-semibold text-foreground">Suggested plan adjustment</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">{recovery.replacement}</p>
                        <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">{recovery.message}</p>
                        <p className="mt-2 text-xs text-muted-foreground">Demonstration logic: this is a keyword-based suggestion, not a live weather, traffic, venue-status prediction or backend-optimized route.</p>
                      </div>
                    )}
                  </section>
                </section>
              )}

              <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                  Sending this brief does not calculate budget feasibility or relax a requirement.
                </p>
                <Button type="submit" size="lg" disabled={isSubmitting} className="min-h-12 rounded-full px-6">
                  {isSubmitting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
                  {isSubmitting ? "Sending brief…" : "Send trip brief"}
                  {!isSubmitting && <ArrowRight aria-hidden="true" className="size-4" />}
                </Button>
              </div>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
              {isSampleMode ? "Sample data only — no real itinerary is created." : "The API endpoint is provisional; the response is not an optimized itinerary."}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}