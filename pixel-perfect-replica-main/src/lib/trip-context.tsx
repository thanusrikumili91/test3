import { createContext, useContext, useState, type ReactNode } from "react";

import type { PlannerDraft } from "./api";

interface TripPlannerContextValue {
  draft: PlannerDraft;
  updateDraft: (patch: Partial<PlannerDraft>) => void;
  clearDraft: () => void;
}

const initialDraft: PlannerDraft = {
  startDate: "",
  days: 2,
  budgetInr: "",
  accessibilityNeeds: [],
  interests: [],
  crowdTolerance: "moderate",
  weatherPreferences: [],
  dailyStart: "09:00",
  dailyEnd: "18:00",
  commitments: [],
};

const TripPlannerContext = createContext<TripPlannerContextValue | null>(null);

export function TripPlannerProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<PlannerDraft>(initialDraft);

  const updateDraft = (patch: Partial<PlannerDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  const clearDraft = () => setDraft(initialDraft);

  return (
    <TripPlannerContext.Provider value={{ draft, updateDraft, clearDraft }}>
      {children}
    </TripPlannerContext.Provider>
  );
}

export function useTripPlanner() {
  const context = useContext(TripPlannerContext);
  if (!context) {
    throw new Error("useTripPlanner must be used inside TripPlannerProvider.");
  }
  return context;
}