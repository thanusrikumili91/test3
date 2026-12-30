import { describe, expect, it } from "vitest";

import type { PlannerDraft } from "./api";
import { validatePlannerDraft } from "./planner-validation";

const validDraft: PlannerDraft = {
  startDate: "2027-01-10",
  days: 2,
  budgetInr: "5000",
  accessibilityNeeds: [],
  interests: [],
  crowdTolerance: "moderate",
  weatherPreferences: [],
  dailyStart: "09:00",
  dailyEnd: "18:00",
  commitments: [],
};

describe("planner validation", () => {
  it("requires a start date that is not in the past", () => {
    expect(validatePlannerDraft({ ...validDraft, startDate: "" }, "2027-01-01").startDate).toBe(
      "Choose a start date.",
    );
    expect(
      validatePlannerDraft({ ...validDraft, startDate: "2026-12-31" }, "2027-01-01").startDate,
    ).toBe("The start date must be today or later.");
  });

  it("allows only 2- or 3-day trips", () => {
    expect(validatePlannerDraft({ ...validDraft, days: 1 }, "2027-01-01").days).toBe(
      "Choose a 2-day or 3-day trip.",
    );
    expect(validatePlannerDraft({ ...validDraft, days: 3 }, "2027-01-01").days).toBeUndefined();
  });

  it("requires a non-negative numeric budget", () => {
    expect(validatePlannerDraft({ ...validDraft, budgetInr: "" }, "2027-01-01").budgetInr).toBe(
      "Enter a budget of ₹0 or more.",
    );
    expect(
      validatePlannerDraft({ ...validDraft, budgetInr: "-1" }, "2027-01-01").budgetInr,
    ).toBe("Enter a budget of ₹0 or more.");
  });

  it("requires daily hours to end after they start", () => {
    expect(
      validatePlannerDraft({ ...validDraft, dailyStart: "18:00", dailyEnd: "09:00" }, "2027-01-01")
        .dailyHours,
    ).toBe("The end time must be later than the start time.");
  });

  it("keeps fixed commitments inside the trip and in a valid time window", () => {
    const invalidCommitment = {
      id: "fixed-1",
      day: 3,
      title: "Family lunch",
      startsAt: "14:00",
      endsAt: "13:00",
    };
    expect(
      validatePlannerDraft(
        { ...validDraft, commitments: [invalidCommitment] },
        "2027-01-01",
      ).commitments,
    ).toBe("Add a name, choose a trip day, and set a valid time window.");
  });
});