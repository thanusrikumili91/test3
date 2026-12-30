/** PROVISIONAL request/response types and mock contract; align them with the backend owner. */
export const API_CONTRACT_STATUS = "PROVISIONAL" as const;

export const INTEREST_OPTIONS = [
  { value: "historical", label: "Historical" },
  { value: "cultural", label: "Cultural" },
  { value: "nature", label: "Nature" },
  { value: "museums", label: "Museums" },
  { value: "entertainment", label: "Entertainment" },
  { value: "shopping", label: "Shopping" },
  { value: "religious", label: "Religious" },
] as const;

export type TripInterest = (typeof INTEREST_OPTIONS)[number]["value"];

export const ACCESSIBILITY_OPTIONS = [
  { value: "step-free", label: "Step-free access" },
  { value: "low-walking", label: "Keep walking distances low" },
  { value: "wheelchair", label: "Wheelchair accessible" },
  { value: "accessible-restrooms", label: "Accessible restrooms" },
] as const;

export type AccessibilityNeed = (typeof ACCESSIBILITY_OPTIONS)[number]["value"];

export const WEATHER_OPTIONS = [
  { value: "avoid-rain", label: "Avoid outdoor stops if rain is expected" },
  { value: "prefer-indoors-heat", label: "Favor indoor stops during peak heat" },
  { value: "cooler-hours", label: "Prefer cooler hours for outdoor visits" },
] as const;

export type WeatherPreference = (typeof WEATHER_OPTIONS)[number]["value"];
export type CrowdTolerance = "low" | "moderate" | "high";

export interface FixedCommitment {
  id: string;
  day: number;
  title: string;
  startsAt: string;
  endsAt: string;
}

export interface PlannerDraft {
  startDate: string;
  days: number;
  budgetInr: string;
  accessibilityNeeds: AccessibilityNeed[];
  interests: TripInterest[];
  crowdTolerance: CrowdTolerance;
  weatherPreferences: WeatherPreference[];
  dailyStart: string;
  dailyEnd: string;
  commitments: FixedCommitment[];
}

export interface TripPlanningRequest {
  mandatory: {
    startDate: string;
    days: 2 | 3;
    budgetInr: number;
    accessibilityNeeds: AccessibilityNeed[];
    dailyHours: { start: string; end: string };
    commitments: Array<Omit<FixedCommitment, "id">>;
  };
  flexible: {
    interests: TripInterest[];
    crowdTolerance: CrowdTolerance;
    weatherPreferences: WeatherPreference[];
  };
}

export interface ItineraryStop {
  time: string;
  title: string;
  area: string;
  description: string;
  category: string;
  fixed?: boolean;
}

export interface ItineraryDay {
  day: number;
  title: string;
  stops: ItineraryStop[];
}

export interface TripSubmissionResult {
  tripId: string;
  status: "accepted";
  source: "sample" | "rest";
  contract: typeof API_CONTRACT_STATUS;
  fallbackReason?: string;
  itinerary?: ItineraryDay[];
  estimatedBudgetInr?: number;
}

const apiBaseUrl = import.meta.env["VITE_API_BASE_URL"]?.trim().replace(/\/+$/, "") ?? "";

export const isSampleMode = apiBaseUrl.length === 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const SAMPLE_DAY_STOPS: ItineraryStop[][] = [
  [
    { time: "09:00", title: "Charminar", area: "Old City", description: "Explore Hyderabad’s landmark and the surrounding heritage streets.", category: "Heritage" },
    { time: "11:30", title: "Chowmahalla Palace", area: "Khilwat", description: "Discover the palace courtyards, architecture, and history.", category: "Culture" },
    { time: "14:30", title: "Salar Jung Museum", area: "Musi River", description: "Browse the art, antiques, and curated collections.", category: "Museum" },
    { time: "17:00", title: "Hussain Sagar Lake", area: "Tank Bund", description: "Finish with a relaxed lakeside visit.", category: "Leisure" },
  ],
  [
    { time: "09:00", title: "Golconda Fort", area: "West Hyderabad", description: "Visit the historic fort and enjoy the panoramic views.", category: "Heritage" },
    { time: "12:00", title: "Qutb Shahi Tombs", area: "Ibrahim Bagh", description: "Explore the domes, gardens, and tomb architecture.", category: "Heritage" },
    { time: "15:00", title: "Shilparamam", area: "Madhapur", description: "Explore traditional crafts, local art, and cultural stalls.", category: "Culture" },
    { time: "17:30", title: "Durgam Cheruvu", area: "Madhapur", description: "Take a relaxed break near the lake.", category: "Nature" },
  ],
  [
    { time: "09:30", title: "Birla Science Museum", area: "Naubat Pahad", description: "Explore science exhibits and the planetarium area.", category: "Museum" },
    { time: "12:00", title: "Birla Mandir", area: "Naubat Pahad", description: "Visit the hilltop temple and city viewpoint.", category: "Religious" },
    { time: "15:00", title: "KBR National Park", area: "Jubilee Hills", description: "Enjoy a nature-focused walk at a comfortable pace.", category: "Nature" },
    { time: "17:00", title: "Inorbit Mall", area: "HITEC City", description: "Keep the final stop flexible for shopping or refreshments.", category: "Shopping" },
  ],
];

function makeSampleResult(payload: TripPlanningRequest, fallbackReason?: string): TripSubmissionResult {
  const days = payload.mandatory.days;
  const itinerary = Array.from({ length: days }, (_, index) => {
    const dayNumber = index + 1;
    const commitments = payload.mandatory.commitments
      .filter((item) => item.day === dayNumber)
      .map((item) => ({
        time: item.startsAt,
        title: item.title || "Fixed commitment",
        area: "User-provided location",
        description: `Protected fixed commitment until ${item.endsAt}.`,
        category: "Fixed commitment",
        fixed: true,
      }));
    const stops = [...SAMPLE_DAY_STOPS[index], ...commitments].sort((a, b) =>
      a.time.localeCompare(b.time),
    );
    return {
      day: dayNumber,
      title: `Day ${dayNumber} · ${dayNumber === 1 ? "Heritage and city highlights" : dayNumber === 2 ? "Fort, culture and local experiences" : "Museums and relaxed exploration"}`,
      stops,
    };
  });

  return {
    tripId: `sample-${Date.now()}`,
    status: "accepted",
    source: "sample",
    contract: API_CONTRACT_STATUS,
    fallbackReason,
    itinerary,
    estimatedBudgetInr: Math.min(
      payload.mandatory.budgetInr,
      Math.round(payload.mandatory.budgetInr * 0.72),
    ),
  };
}

export async function submitTripPlanningRequest(
  payload: TripPlanningRequest,
): Promise<TripSubmissionResult> {
  if (isSampleMode) {
    return makeSampleResult(payload, "No backend URL is configured.");
  }

  try {
    // PROVISIONAL endpoint: confirm POST /api/trips and its payload with the backend owner.
    const response = await fetch(`${apiBaseUrl}/api/trips`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return makeSampleResult(payload, `Backend returned HTTP ${response.status}.`);
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      return makeSampleResult(payload, "Backend returned an unreadable response.");
    }

    if (
      !isRecord(responseBody) ||
      typeof responseBody["tripId"] !== "string" ||
      responseBody["status"] !== "accepted"
    ) {
      return makeSampleResult(payload, "Backend response did not match the expected contract.");
    }

    return {
      tripId: responseBody["tripId"],
      status: "accepted",
      source: "rest",
      contract: API_CONTRACT_STATUS,
    };
  } catch {
    return makeSampleResult(payload, "Backend could not be reached.");
  }
}
