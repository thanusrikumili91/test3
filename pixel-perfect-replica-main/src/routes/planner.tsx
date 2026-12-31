
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  LoaderCircle,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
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
import {
  validatePlannerDraft,
  type PlannerValidationErrors,
} from "@/lib/planner-validation";
import { Button } from "@/components/ui/button";

type PlannerItinerary = NonNullable<TripSubmissionResult["itinerary"]>;
type PlannerDay = PlannerItinerary[number];
type PlannerStop = PlannerDay["stops"][number];

type RecoverySuggestion = {
  level: string;
  message: string;
  replacement: string;
};

type StopTemplate = {
  title: string;
  area: string;
  category: string;
  description: string;
};

const STATIC_STOP_OPTIONS: StopTemplate[] = [
  {
    title: "KBR National Park",
    area: "Jubilee Hills, Hyderabad",
    category: "Nature",
    description:
      "A suggested green space for a nature-focused visit. Verify entry timings and local conditions before travelling.",
  },
  {
    title: "Salar Jung Museum",
    area: "Darulshifa, Hyderabad",
    category: "Museum",
    description:
      "A suggested indoor museum visit. Check opening hours and availability before travelling.",
  },
  {
    title: "Birla Science Museum",
    area: "Khairatabad, Hyderabad",
    category: "Museum",
    description:
      "A suggested indoor science and museum visit. Check current timings before travelling.",
  },
  {
    title: "Chowmahalla Palace",
    area: "Khilwat, Hyderabad",
    category: "Historical",
    description:
      "A suggested heritage attraction. Verify opening hours and ticket availability.",
  },
  {
    title: "Golconda Fort",
    area: "Ibrahim Bagh, Hyderabad",
    category: "Historical",
    description:
      "A suggested historical attraction. Check weather and visiting conditions.",
  },
  {
    title: "Inorbit Mall",
    area: "HITEC City, Hyderabad",
    category: "Entertainment",
    description:
      "A suggested indoor shopping and entertainment stop. Check current opening hours.",
  },
];

export const Route = createFileRoute("/planner")({
  head: () => ({
    meta: [
      { title: "Trip planner — SmartTrip" },
      {
        name: "description",
        content:
          "Set required commitments and flexible preferences for a 2–3 day Hyderabad trip.",
      },
      { property: "og:title", content: "Trip planner — SmartTrip" },
      {
        property: "og:description",
        content:
          "Define what is fixed and what can flex before planning your Hyderabad trip.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerPage,
});

function toggleChoice<T extends string>(
  values: T[],
  value: T,
  isChecked: boolean,
): T[] {
  return isChecked
    ? [...values, value]
    : values.filter((item) => item !== value);
}

function shiftTime(time: string, minutesToAdd: number): string {
  const [hours, minutes] = time.split(":").map(Number);

  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return time;
  }

  const totalMinutes =
    (hours * 60 + minutes + minutesToAdd + 24 * 60) % (24 * 60);

  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(
    totalMinutes % 60,
  ).padStart(2, "0")}`;
}

function parseRequestedTime(request: string): string | null {
  const match = request.match(
    /\b(?:start|begin|shift|move)\s+(?:the\s+day\s+)?(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i,
  );

  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  const period = match[3]?.toLowerCase();

  if (hours > 23 || minutes > 59) return null;

  if (period === "pm" && hours < 12) hours += 12;
  if (period === "am" && hours === 12) hours = 0;

  if (hours > 23) return null;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function getRequestedDay(request: string): number | null {
  const match = request.match(/\bday\s*(\d+)\b/i);

  if (!match) return null;

  const day = Number(match[1]);

  return Number.isInteger(day) && day > 0 ? day : null;
}

function findMentionedStop(
  stops: PlannerStop[],
  request: string,
): number {
  const normalizedRequest = request.toLowerCase();

  return stops.findIndex((stop) =>
    normalizedRequest.includes(stop.title.toLowerCase()),
  );
}

function getStopTemplate(request: string): StopTemplate | null {
  const text = request.toLowerCase();

  const explicitlyMentioned = STATIC_STOP_OPTIONS.find((option) =>
    text.includes(option.title.toLowerCase()),
  );

  if (explicitlyMentioned) return explicitlyMentioned;

  if (/nature|park|garden|green|outdoor/.test(text)) {
    return STATIC_STOP_OPTIONS[0];
  }

  if (/museum|indoor|rain|storm|heat|flood/.test(text)) {
    return STATIC_STOP_OPTIONS[1];
  }

  if (/historical|history|heritage|palace|fort/.test(text)) {
    return STATIC_STOP_OPTIONS[3];
  }

  if (/entertainment|shopping|mall/.test(text)) {
    return STATIC_STOP_OPTIONS[5];
  }

  if (/cultural|culture/.test(text)) {
    return STATIC_STOP_OPTIONS[3];
  }

  return null;
}

function createStop(
  template: StopTemplate,
  previousStop?: PlannerStop,
  time = "10:00",
): PlannerStop {
  return {
    ...(previousStop ?? {}),
    ...template,
    fixed: false,
    time,
  } as PlannerStop;
}

function getNextStopTime(stops: PlannerStop[]): string {
  const flexibleStops = stops.filter((stop) => !stop.fixed);
  const lastStop = flexibleStops[flexibleStops.length - 1];

  if (!lastStop) return "10:00";

  return shiftTime(lastStop.time, 90);
}

function hasChanged(
  previous: PlannerItinerary,
  next: PlannerItinerary,
): boolean {
  if (previous.length !== next.length) return true;

  return previous.some((day, index) => {
    const nextDay = next[index];

    if (!nextDay || day.stops.length !== nextDay.stops.length) {
      return true;
    }

    return day.stops.some((stop, stopIndex) => {
      const nextStop = nextDay.stops[stopIndex];

      return (
        !nextStop ||
        stop.title !== nextStop.title ||
        stop.time !== nextStop.time ||
        stop.area !== nextStop.area ||
        stop.description !== nextStop.description
      );
    });
  });
}

/**
 * Frontend-only demonstration replanning.
 *
 * Supports deterministic feedback rules.
 * Does not call the backend or claim live route optimization.
 * Fixed commitments are never removed or replaced.
 */
function createStaticReplan(
  itinerary: PlannerItinerary,
  request: string,
): PlannerItinerary {
  const text = request.toLowerCase().trim();

  const requestedDay = getRequestedDay(text);
  const requestedTime = parseRequestedTime(text);

  const wantsRemove = /\b(remove|delete|skip|drop)\b/.test(text);
  const wantsAdd = /\b(add|include|insert)\b/.test(text);
  const wantsReplace =
    /\b(replace|change|switch|instead|alternative|completely)\b/.test(text);

  const isWeather = /\b(rain|storm|heat|weather|flood)\b/.test(text);
  const isClosure = /\b(closed|closure|unavailable|cancel)\b/.test(text);
  const isDelay = /\b(traffic|delay|late|slow)\b/.test(text);

  const wantsLater =
    /\b(later|late start|start late|start later)\b/.test(text);

  const wantsEarlier =
    /\b(earlier|start early|start earlier)\b/.test(text);

  const wantsLessTravel =
    /\b(less travel|reduce travel|less travelling|less traveling|nearby)\b/.test(
      text,
    );

  const wantsCheaper =
    /\b(cheaper|reduce cost|lower budget|less expensive)\b/.test(text);

  const template = getStopTemplate(text);

  const nextItinerary = itinerary.map((day) => {
    let stops = [...day.stops];

    if (requestedDay !== null && day.day !== requestedDay) {
      return day;
    }

    const mentionedIndex = findMentionedStop(stops, text);

    // Named fixed stops cannot be changed.
    const namedStopIsFixed =
      mentionedIndex >= 0 && stops[mentionedIndex].fixed;

    let targetIndex =
      mentionedIndex >= 0 && !namedStopIsFixed
        ? mentionedIndex
        : stops.findIndex((stop) => !stop.fixed);

    /*
     * 1. Remove a specifically named flexible stop.
     * If no stop was named, remove the first flexible stop.
     */
    if (wantsRemove) {
      if (mentionedIndex >= 0) {
        if (!namedStopIsFixed) {
          stops = stops.filter((_, index) => index !== mentionedIndex);
        }
      } else if (targetIndex >= 0) {
        stops = stops.filter((_, index) => index !== targetIndex);
      }

      return { ...day, stops };
    }

    /*
     * 2. Add a new stop.
     * If a day is specified, add to that day.
     * Otherwise add to the first day with available itinerary content.
     */
    if (wantsAdd && template) {
      const nextTime = getNextStopTime(stops);

      stops = [
        ...stops,
        createStop(template, stops[stops.length - 1], nextTime),
      ];

      return { ...day, stops };
    }

    /*
     * 3. Replace an existing flexible stop.
     * Examples:
     * - Replace outdoor activities with indoor places.
     * - Change Day 2 to nature places.
     * - Replace a named stop with a museum.
     */
    if (
      (wantsReplace || isWeather || isClosure) &&
      template &&
      targetIndex >= 0
    ) {
      if (!stops[targetIndex].fixed) {
        stops[targetIndex] = createStop(
          template,
          stops[targetIndex],
          stops[targetIndex].time,
        );
      }

      return { ...day, stops };
    }

    /*
     * 4. Replace a flexible stop with a default alternative
     * when the user requests a complete day change but does
     * not mention a category.
     */
    if (
      wantsReplace &&
      /\bcompletely|entire day|whole day\b/.test(text) &&
      targetIndex >= 0
    ) {
      stops[targetIndex] = createStop(
        STATIC_STOP_OPTIONS[1],
        stops[targetIndex],
        stops[targetIndex].time,
      );

      return { ...day, stops };
    }

    /*
     * 5. Change the starting time.
     * Shift all flexible stops by the difference between
     * the first flexible stop and the requested time.
     */
    if (requestedTime) {
      const firstFlexible = stops.find((stop) => !stop.fixed);

      if (firstFlexible) {
        const [oldHours, oldMinutes] = firstFlexible.time
          .split(":")
          .map(Number);

        const [newHours, newMinutes] = requestedTime
          .split(":")
          .map(Number);

        const difference =
          newHours * 60 + newMinutes - (oldHours * 60 + oldMinutes);

        stops = stops.map((stop) =>
          stop.fixed
            ? stop
            : {
                ...stop,
                time: shiftTime(stop.time, difference),
              },
        );
      }

      return { ...day, stops };
    }

    /*
     * 6. Relative time adjustments.
     */
    if (wantsLater || wantsEarlier || isDelay) {
      const shiftBy = wantsEarlier ? -30 : wantsLater ? 60 : 30;

      stops = stops.map((stop) =>
        stop.fixed
          ? stop
          : {
              ...stop,
              time: shiftTime(stop.time, shiftBy),
            },
      );

      return { ...day, stops };
    }

    /*
     * 7. Reduce the number of flexible stops.
     * Fixed commitments remain untouched.
     */
    if (wantsLessTravel) {
      let keptFlexibleStop = false;

      stops = stops.filter((stop) => {
        if (stop.fixed) return true;

        if (!keptFlexibleStop) {
          keptFlexibleStop = true;
          return true;
        }

        return false;
      });

      return { ...day, stops };
    }

    /*
     * 8. A cheaper request cannot be accurately calculated
     * without price data. Do not invent costs.
     */
    if (wantsCheaper) {
      return day;
    }

    return { ...day, stops };
  });

  /*
   * If no day was specified and the request is an add request,
   * add the stop to the first day only rather than every day.
   */
  if (wantsAdd && template && requestedDay === null) {
    const firstDayIndex = itinerary.findIndex((day) => day.stops.length >= 0);

    return nextItinerary.map((day, index) =>
      index === firstDayIndex ? day : itinerary[index],
    );
  }

  /*
   * For requests without a day number, apply a named-stop
   * operation only to the day containing that named stop.
   */
  if (
    requestedDay === null &&
    mentionedStopExists(itinerary, text) &&
    (wantsRemove || wantsReplace || isWeather || isClosure)
  ) {
    const matchingDay = itinerary.find((day) =>
      day.stops.some((stop) =>
        text.includes(stop.title.toLowerCase()),
      ),
    );

    if (matchingDay) {
      return nextItinerary.map((day) =>
        day.day === matchingDay.day
          ? day
          : itinerary.find((original) => original.day === day.day) ?? day,
      );
    }
  }

  return nextItinerary;
}

function mentionedStopExists(
  itinerary: PlannerItinerary,
  request: string,
): boolean {
  return itinerary.some((day) =>
    day.stops.some((stop) =>
      request.includes(stop.title.toLowerCase()),
    ),
  );
}

function PlannerPage() {
  const { draft, updateDraft } = useTripPlanner();

  const [errors, setErrors] = useState<PlannerValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submission, setSubmission] =
    useState<TripSubmissionResult | null>(null);

  const [planFeedback, setPlanFeedback] = useState("");
  const [disruption, setDisruption] = useState("");
  const [recovery, setRecovery] = useState<RecoverySuggestion | null>(null);
  const [appliedMessage, setAppliedMessage] = useState("");

  const today = new Date().toISOString().slice(0, 10);

  const update = (patch: Parameters<typeof updateDraft>[0]) => {
    const nextDraft = { ...draft, ...patch };

    updateDraft(patch);

    setErrors((current) =>
      Object.keys(current).length > 0
        ? validatePlannerDraft(nextDraft, today)
        : current,
    );

    setSubmission(null);
    setSubmitError("");
    setAppliedMessage("");
    setRecovery(null);
  };

  const updateCommitment = (
    id: string,
    patch: Partial<FixedCommitment>,
  ) => {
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
    setAppliedMessage("");

    const nextErrors = validatePlannerDraft(draft, today);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);

    try {
      // Existing backend request remains unchanged.
      const result = await submitTripPlanningRequest({
        mandatory: {
          startDate: draft.startDate,
          days: draft.days === 3 ? 3 : 2,
          budgetInr: Number(draft.budgetInr),
          accessibilityNeeds: draft.accessibilityNeeds,
          dailyHours: {
            start: draft.dailyStart,
            end: draft.dailyEnd,
          },
          commitments: draft.commitments.map(
            ({ id: _id, ...commitment }) => commitment,
          ),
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
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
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

    update({
      commitments: [...draft.commitments, commitment],
    });
  };

  /**
   * Applies a frontend-only itinerary update.
   * Does not call the backend or change the original API contract.
   */
  const applyStaticPlanChange = (request: string) => {
    if (!submission?.itinerary || !request.trim()) return;

    const previousItinerary = submission.itinerary;
    const updatedItinerary = createStaticReplan(
      previousItinerary,
      request,
    );

    if (!hasChanged(previousItinerary, updatedItinerary)) {
      const fixedStopMentioned = previousItinerary.some((day) =>
        day.stops.some(
          (stop) =>
            stop.fixed &&
            request.toLowerCase().includes(stop.title.toLowerCase()),
        ),
      );

      setAppliedMessage(
        fixedStopMentioned
          ? "That place is a fixed commitment, so it was protected and not changed."
          : "No itinerary change was made. Try specifying a place, day, activity type, or time. Cost and distance optimization require real pricing and route data.",
      );

      setRecovery(null);
      return;
    }

    setSubmission((current) => {
      if (!current?.itinerary) return current;

      return {
        ...current,
        itinerary: updatedItinerary,
      };
    });

    setAppliedMessage(
      "Your displayed itinerary has been updated using frontend demonstration rules. Fixed commitments were protected. Verify venue availability, timings, costs, and travel distances before travelling.",
    );

    setRecovery(null);
  };

  const checkDisruption = () => {
    const value = disruption.toLowerCase();

    const weather = /rain|storm|heat|weather|flood/.test(value);
    const closure = /closed|closure|unavailable|cancel/.test(value);
    const delay = /traffic|delay|late|slow/.test(value);

    const level =
      weather || closure
        ? "Level 1 · Local repair"
        : delay
          ? "Level 2 · Same-day repair"
          : "Level 1 · Local repair";

    const replacement = weather
      ? "Replace an affected flexible outdoor activity with an indoor alternative such as Salar Jung Museum."
      : closure
        ? "Replace the unavailable flexible attraction with an alternative while keeping fixed commitments."
        : delay
          ? "Shift flexible activities to account for the reported delay while keeping fixed commitments unchanged."
          : "Apply a small adjustment to a flexible activity while preserving fixed commitments.";

    setRecovery({
      level,
      message:
        "The disruption category was identified from your description. This is a frontend demonstration, not a live disruption check.",
      replacement,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader activePage="planner" />

      <main className="mx-auto max-w-7xl px-5 pb-20 pt-9 sm:px-8 sm:pt-14">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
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
              <span className="font-editorial font-normal italic text-primary">
                non-negotiables.
              </span>
            </h1>

            <p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">
              Separate what must hold from what can flex. This step captures
              your brief; it does not calculate or promise a feasible itinerary.
            </p>

            <div className="mt-8 rounded-3xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-soft text-primary">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>

                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Your boundaries are explicit
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Fixed commitments and accessibility needs are marked as
                    required. Interests, crowd comfort, and weather preferences
                    stay flexible.
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                    API contract · {API_CONTRACT_STATUS}
                  </span>

                  <span className="rounded-full bg-accent-soft px-2.5 py-1 font-mono text-[0.58rem] uppercase tracking-[0.11em] text-signal-foreground">
                    {isSampleMode
                      ? "Sample data mode"
                      : "REST endpoint configured"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-line-strong px-5 py-4">
              <div className="flex items-start gap-3">
                <CircleHelp
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                />
                <p className="text-xs leading-5 text-muted-foreground">
                  Once an itinerary is returned, you can review it, report
                  disruptions, and apply frontend demonstration changes.
                </p>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* SECTION 01 — TRIP BASICS */}
              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">
                    01
                  </span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-primary">
                      Required
                    </p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">
                      Trip basics
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Set your travel window and total trip budget.
                    </p>
                  </div>
                </div>

                <div className="mt-7 grid gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="start-date"
                      className="text-sm font-medium text-foreground"
                    >
                      Start date <span className="text-primary">*</span>
                    </label>

                    <input
                      id="start-date"
                      type="date"
                      value={draft.startDate}
                      onChange={(event) =>
                        update({ startDate: event.target.value })
                      }
                      aria-required="true"
                      aria-invalid={Boolean(errors.startDate)}
                      aria-describedby={
                        errors.startDate ? "start-date-error" : undefined
                      }
                      className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-hidden transition focus-visible:ring-2 focus-visible:ring-ring"
                    />

                    {errors.startDate && (
                      <p
                        id="start-date-error"
                        className="mt-2 text-xs font-medium text-destructive"
                      >
                        {errors.startDate}
                      </p>
                    )}
                  </div>

                  <fieldset>
                    <legend className="text-sm font-medium text-foreground">
                      Trip length <span className="text-primary">*</span>
                    </legend>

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
                            className={`flex min-h-12 items-center justify-center rounded-xl border px-3 text-sm font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring ${
                              draft.days === days
                                ? "border-primary bg-surface-soft text-primary"
                                : "border-input bg-background text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {days} days
                          </span>
                        </label>
                      ))}
                    </div>

                    {errors.days && (
                      <p className="mt-2 text-xs font-medium text-destructive">
                        {errors.days}
                      </p>
                    )}
                  </fieldset>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="budget-inr"
                      className="text-sm font-medium text-foreground"
                    >
                      Total trip budget{" "}
                      <span className="text-primary">*</span>
                    </label>

                    <div className="relative mt-2">
                      <span
                        className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-medium text-muted-foreground"
                        aria-hidden="true"
                      >
                        ₹
                      </span>

                      <input
                        id="budget-inr"
                        type="number"
                        min="0"
                        step="1"
                        inputMode="numeric"
                        placeholder="For example, 15000"
                        value={draft.budgetInr}
                        onChange={(event) =>
                          update({ budgetInr: event.target.value })
                        }
                        aria-required="true"
                        aria-invalid={Boolean(errors.budgetInr)}
                        aria-describedby={
                          errors.budgetInr ? "budget-error" : "budget-hint"
                        }
                        className="h-12 w-full rounded-xl border border-input bg-background pl-9 pr-4 text-sm text-foreground outline-hidden transition placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>

                    {errors.budgetInr ? (
                      <p
                        id="budget-error"
                        className="mt-2 text-xs font-medium text-destructive"
                      >
                        {errors.budgetInr}
                      </p>
                    ) : (
                      <p
                        id="budget-hint"
                        className="mt-2 text-xs text-muted-foreground"
                      >
                        A planning limit in Indian rupees; feasibility is
                        determined by the backend.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* SECTION 02 — REQUIRED CONSTRAINTS */}
              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">
                    02
                  </span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-primary">
                      Must hold
                    </p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">
                      Required constraints
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      These are mandatory requirements, not suggestions.
                    </p>
                  </div>
                </div>

                <fieldset className="mt-7">
                  <legend className="text-sm font-semibold text-foreground">
                    Accessibility needs
                  </legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Select every requirement the itinerary must respect.
                  </p>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {ACCESSIBILITY_OPTIONS.map((option) => {
                      const checked = draft.accessibilityNeeds.includes(
                        option.value,
                      );

                      return (
                        <label
                          key={option.value}
                          className="group flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-background px-3.5 transition-colors has-[:checked]:border-primary has-[:checked]:bg-surface-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) =>
                              update({
                                accessibilityNeeds: toggleChoice(
                                  draft.accessibilityNeeds,
                                  option.value,
                                  event.target.checked,
                                ),
                              })
                            }
                            className="size-4 accent-primary"
                          />

                          <span className="text-sm text-foreground">
                            {option.label}
                          </span>

                          {checked && (
                            <Check
                              aria-hidden="true"
                              className="ml-auto size-4 text-primary"
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <legend className="text-sm font-semibold text-foreground">
                        Fixed commitments
                      </legend>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        Required appointments or stops at a set time.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addCommitment}
                    >
                      <Plus aria-hidden="true" />
                      Add commitment
                    </Button>
                  </div>

                  {draft.commitments.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-line-strong bg-background px-4 py-4 text-sm text-muted-foreground">
                      No fixed commitments added. Add one if a specific time
                      or stop must not move.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {draft.commitments.map((commitment, index) => (
                        <div
                          key={commitment.id}
                          className="rounded-2xl border border-border bg-background p-4"
                        >
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <span className="font-mono text-[0.6rem] uppercase tracking-[0.13em] text-muted-foreground">
                              Commitment {index + 1}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                update({
                                  commitments: draft.commitments.filter(
                                    (item) => item.id !== commitment.id,
                                  ),
                                })
                              }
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
                                onChange={(event) =>
                                  updateCommitment(commitment.id, {
                                    title: event.target.value,
                                  })
                                }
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
                                onChange={(event) =>
                                  updateCommitment(commitment.id, {
                                    day: Number(event.target.value),
                                  })
                                }
                                className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                              />
                            </label>

                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-xs font-medium text-muted-foreground">
                                From
                                <input
                                  type="time"
                                  value={commitment.startsAt}
                                  onChange={(event) =>
                                    updateCommitment(commitment.id, {
                                      startsAt: event.target.value,
                                    })
                                  }
                                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-2 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                                />
                              </label>

                              <label className="text-xs font-medium text-muted-foreground">
                                Until
                                <input
                                  type="time"
                                  value={commitment.endsAt}
                                  onChange={(event) =>
                                    updateCommitment(commitment.id, {
                                      endsAt: event.target.value,
                                    })
                                  }
                                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-card px-2 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {errors.commitments && (
                    <p
                      role="alert"
                      className="mt-3 text-xs font-medium text-destructive"
                    >
                      {errors.commitments}
                    </p>
                  )}
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">
                    Daily hours
                  </legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Required window for planned activities each day.
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <label className="text-xs font-medium text-muted-foreground">
                      Start
                      <input
                        type="time"
                        value={draft.dailyStart}
                        onChange={(event) =>
                          update({ dailyStart: event.target.value })
                        }
                        aria-invalid={Boolean(errors.dailyHours)}
                        className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </label>

                    <label className="text-xs font-medium text-muted-foreground">
                      End
                      <input
                        type="time"
                        value={draft.dailyEnd}
                        onChange={(event) =>
                          update({ dailyEnd: event.target.value })
                        }
                        aria-invalid={Boolean(errors.dailyHours)}
                        aria-describedby={
                          errors.dailyHours ? "hours-error" : undefined
                        }
                        className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </label>
                  </div>

                  {errors.dailyHours && (
                    <p
                      id="hours-error"
                      className="mt-2 text-xs font-medium text-destructive"
                    >
                      {errors.dailyHours}
                    </p>
                  )}
                </fieldset>
              </section>

              {/* SECTION 03 — FLEXIBLE PREFERENCES */}
              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="font-editorial text-2xl italic text-primary">
                    03
                  </span>
                  <div>
                    <p className="font-mono text-[0.61rem] uppercase tracking-[0.16em] text-muted-foreground">
                      Can flex
                    </p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-foreground">
                      Flexible preferences
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Use these to guide choices without treating them as hard
                      constraints.
                    </p>
                  </div>
                </div>

                <fieldset className="mt-7">
                  <legend className="text-sm font-semibold text-foreground">
                    Interests
                  </legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Pick the kinds of places you would enjoy prioritizing.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {INTEREST_OPTIONS.map((option) => {
                      const checked = draft.interests.includes(option.value);

                      return (
                        <label key={option.value} className="cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) =>
                              update({
                                interests: toggleChoice(
                                  draft.interests,
                                  option.value,
                                  event.target.checked,
                                ),
                              })
                            }
                            className="peer sr-only"
                          />
                          <span className="inline-flex min-h-10 items-center rounded-full border border-border bg-background px-4 text-sm text-muted-foreground transition-colors peer-checked:border-primary peer-checked:bg-surface-soft peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                            {option.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">
                    Crowd tolerance
                  </legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    A preference only; any later crowd figures will be labelled
                    simulated.
                  </p>

                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        ["low", "Prefer quieter"],
                        ["moderate", "Some crowds are okay"],
                        ["high", "Crowds are fine"],
                      ] as const
                    ).map(([value, label]) => (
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
                          className={`flex min-h-11 items-center rounded-xl border px-3 text-left text-xs font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring ${
                            draft.crowdTolerance === value
                              ? "border-primary bg-surface-soft text-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="mt-8 border-t border-border pt-6">
                  <legend className="text-sm font-semibold text-foreground">
                    Weather preferences
                  </legend>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Optional guidance for weather-sensitive choices.
                  </p>

                  <div className="mt-4 space-y-2">
                    {WEATHER_OPTIONS.map((option) => (
                      <label
                        key={option.value}
                        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-transparent px-3 transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                      >
                        <input
                          type="checkbox"
                          checked={draft.weatherPreferences.includes(
                            option.value,
                          )}
                          onChange={(event) =>
                            update({
                              weatherPreferences: toggleChoice(
                                draft.weatherPreferences,
                                option.value,
                                event.target.checked,
                              ),
                            })
                          }
                          className="size-4 accent-primary"
                        />
                        <span className="text-sm text-foreground">
                          {option.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </section>

              {Object.keys(errors).length > 0 && (
                <div
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm text-destructive"
                >
                  Review the highlighted fields before sending your trip brief.
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm text-destructive"
                >
                  {submitError}
                </div>
              )}

              {submission && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border border-primary/25 bg-surface-soft px-5 py-5"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-primary">
                      <Check aria-hidden="true" className="size-4" />
                    </span>

                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {submission.source === "sample"
                          ? "Sample data response"
                          : "Backend acknowledgement"}
                      </p>

                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {submission.source === "sample"
                          ? "The backend was unavailable, so SmartTrip generated a clearly labelled sample itinerary for demonstration."
                          : "The backend accepted your trip brief."}
                      </p>

                      <p className="mt-2 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {submission.source === "sample"
                          ? "Sample data"
                          : "REST response"}{" "}
                        · provisional reference {submission.tripId}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ITINERARY RESULTS */}
              {submission?.itinerary && (
                <section
                  aria-label="Itinerary results"
                  className="space-y-5 rounded-3xl border border-primary/25 bg-card p-5 shadow-sm sm:p-8"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-primary">
                        {submission.source === "sample"
                          ? "Generated demonstration results"
                          : "Trip planning results"}
                      </p>

                      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-foreground">
                        Your Hyderabad itinerary
                      </h2>

                      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                        {submission.source === "sample"
                          ? "Illustrative sample stops are shown because the backend did not respond. Verify timings, availability, travel time, and costs before travelling."
                          : "Review your returned itinerary. You can apply frontend demonstration changes below."}
                      </p>
                    </div>

                    <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-3 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-signal-foreground">
                      {submission.source === "sample"
                        ? "Sample · not live data"
                        : "Backend response"}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">
                        Trip duration
                      </p>
                      <p className="mt-1 text-xl font-semibold text-foreground">
                        {submission.itinerary.length} days
                      </p>
                    </div>

                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">
                        Budget input
                      </p>
                      <p className="mt-1 text-xl font-semibold text-foreground">
                        ₹{Number(draft.budgetInr).toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-surface-soft p-4">
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {submission.source === "sample"
                          ? "Demo estimate"
                          : "Estimated budget"}
                      </p>
                      <p className="mt-1 text-xl font-semibold text-foreground">
                        ₹
                        {(submission.estimatedBudgetInr ?? 0).toLocaleString(
                          "en-IN",
                        )}
                      </p>
                    </div>
                  </div>

                  {submission.fallbackReason && (
                    <p className="rounded-xl border border-border px-4 py-3 text-xs leading-5 text-muted-foreground">
                      Fallback reason: {submission.fallbackReason}
                    </p>
                  )}

                  {appliedMessage && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-xl border border-primary/25 bg-surface-soft px-4 py-3 text-sm leading-6 text-foreground"
                    >
                      <div className="flex items-start gap-2">
                        <Check
                          aria-hidden="true"
                          className="mt-0.5 size-4 shrink-0 text-primary"
                        />
                        {appliedMessage}
                      </div>
                    </div>
                  )}

                  {/* UPDATED ITINERARY AND GOOGLE MAPS */}
                  <div className="space-y-4">
                    {submission.itinerary.map((day) => (
                      <article
                        key={day.day}
                        className="rounded-2xl border border-border p-4 sm:p-5"
                      >
                        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
                          <div>
                            <p className="font-mono text-[0.58rem] uppercase tracking-[0.13em] text-primary">
                              Day {day.day}
                            </p>
                            <h3 className="mt-1 text-base font-semibold text-foreground">
                              {day.title}
                            </h3>
                          </div>

                          <span className="rounded-full bg-surface-soft px-3 py-1 text-xs text-muted-foreground">
                            {day.stops.length} stops
                          </span>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)] lg:items-start">
                          <div className="space-y-3">
                            {day.stops.length === 0 && (
                              <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
                                No activities currently listed for this day.
                              </p>
                            )}

                            {day.stops.map((stop, index) => (
                              <div
                                key={`${day.day}-${stop.time}-${stop.title}`}
                                className="flex gap-3"
                              >
                                <div className="flex w-14 shrink-0 flex-col items-center">
                                  <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                    {stop.time}
                                  </span>

                                  {index < day.stops.length - 1 && (
                                    <span className="mt-2 min-h-7 w-px flex-1 bg-border" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 rounded-xl bg-surface-soft/70 px-3 py-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-sm font-semibold text-foreground">
                                      {stop.title}
                                    </h4>

                                    <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.08em] text-muted-foreground">
                                      {stop.fixed ? "Fixed" : stop.category}
                                    </span>
                                  </div>

                                  <p className="mt-1 text-xs text-primary">
                                    {stop.area}
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                    {stop.description}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>

                          {day.stops.length > 0 && (
                            <aside className="overflow-hidden rounded-xl border border-border bg-background">
                              <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-3">
                                <div>
                                  <p className="text-sm font-semibold text-foreground">
                                    Day {day.day} route map
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted-foreground">
                                    Locations in itinerary order
                                  </p>
                                </div>

                                <span className="rounded-full bg-surface-soft px-2.5 py-1 text-xs text-muted-foreground">
                                  {day.stops.length} places
                                </span>
                              </div>

                              <iframe
                                title={`Google Maps locations for day ${day.day}`}
                                src={`https://www.google.com/maps?q=${encodeURIComponent(
                                  day.stops
                                    .map(
                                      (stop) =>
                                        `${stop.title}, ${stop.area}, Hyderabad`,
                                    )
                                    .join(" to "),
                                )}&output=embed`}
                                className="h-64 w-full border-0"
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                              />

                              <div className="space-y-2 p-3">
                                <p className="text-xs leading-5 text-muted-foreground">
                                  Open the full route in Google Maps to see
                                  road distances, travel times, and
                                  turn-by-turn directions between stops.
                                </p>

                                <a
                                  href={`https://www.google.com/maps/dir/${day.stops
                                    .map((stop) =>
                                      encodeURIComponent(
                                        `${stop.title}, ${stop.area}, Hyderabad`,
                                      ),
                                    )
                                    .join("/")}`}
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

                  {/* PLAN FEEDBACK */}
                  <section className="rounded-2xl border border-border bg-background p-4 sm:p-5">
                    <p className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-primary">
                      Plan review
                    </p>

                    <h3 className="mt-2 text-lg font-semibold text-foreground">
                      Does this plan work for you?
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Describe what you want changed. The frontend
                      demonstration will update the displayed itinerary.
                    </p>

                    <textarea
                      value={planFeedback}
                      onChange={(event) => {
                        setPlanFeedback(event.target.value);
                        setAppliedMessage("");
                      }}
                      rows={3}
                      placeholder="Examples: Start at 10 AM, add a nature park, remove Charminar, replace outdoor places with museums, or change Day 2 completely..."
                      className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />

                    <Button
                      type="button"
                      className="mt-3 rounded-full"
                      disabled={!planFeedback.trim()}
                      onClick={() => applyStaticPlanChange(planFeedback)}
                    >
                      Apply feedback and replan
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Button>

                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Supported demonstration changes: add or remove places,
                      change a day, switch activity types, adjust start times,
                      and simplify the number of stops. Real price and distance
                      optimization require live data.
                    </p>
                  </section>

                  {/* DISRUPTION RECOVERY */}
                  <section className="rounded-2xl border border-primary/25 bg-surface-soft/50 p-4 sm:p-5">
                    <p className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-primary">
                      Adaptive disruption recovery
                    </p>

                    <h3 className="mt-2 text-lg font-semibold text-foreground">
                      Has anything changed or gone wrong?
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Describe a possible disruption, such as heavy rain, a
                      closed attraction, traffic, delay, or a change in your
                      availability.
                    </p>

                    <textarea
                      value={disruption}
                      onChange={(event) => {
                        setDisruption(event.target.value);
                        setRecovery(null);
                        setAppliedMessage("");
                      }}
                      rows={3}
                      placeholder="Example: Heavy rain is expected near Golconda Fort, so that outdoor visit may not be possible."
                      className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />

                    <Button
                      type="button"
                      className="mt-3 rounded-full"
                      disabled={!disruption.trim()}
                      onClick={checkDisruption}
                    >
                      Check disruption
                    </Button>

                    {recovery && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="mt-4 rounded-xl border border-primary/20 bg-card p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          {recovery.level}
                        </p>

                        <p className="mt-2 text-sm font-semibold text-foreground">
                          Suggested plan adjustment
                        </p>

                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {recovery.replacement}
                        </p>

                        <p className="mt-3 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
                          {recovery.message}
                        </p>

                        <Button
                          type="button"
                          className="mt-4 rounded-full"
                          onClick={() => applyStaticPlanChange(disruption)}
                        >
                          Apply recovery and update itinerary
                          <ArrowRight aria-hidden="true" className="size-4" />
                        </Button>

                        <p className="mt-3 text-xs leading-5 text-muted-foreground">
                          Demonstration logic only: this is not a live weather,
                          traffic, venue-status prediction, or backend-optimized
                          route.
                        </p>
                      </div>
                    )}
                  </section>
                </section>
              )}

              <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                  Sending this brief does not calculate budget feasibility or
                  relax a requirement.
                </p>

                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="min-h-12 rounded-full px-6"
                >
                  {isSubmitting ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                  ) : null}

                  {isSubmitting ? "Sending brief…" : "Send trip brief"}

                  {!isSubmitting && (
                    <ArrowRight aria-hidden="true" className="size-4" />
                  )}
                </Button>
              </div>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <span
                className="size-1.5 rounded-full bg-signal"
                aria-hidden="true"
              />
              {isSampleMode
                ? "Sample data only — no real itinerary is created."
                : "The API endpoint is provisional; the response is not an optimized itinerary."}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
