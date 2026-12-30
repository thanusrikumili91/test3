import type { PlannerDraft } from "./api";

export interface PlannerValidationErrors {
  startDate?: string;
  days?: string;
  budgetInr?: string;
  dailyHours?: string;
  commitments?: string;
}

export function validatePlannerDraft(
  draft: PlannerDraft,
  today: string,
): PlannerValidationErrors {
  const errors: PlannerValidationErrors = {};

  if (!draft.startDate) {
    errors.startDate = "Choose a start date.";
  } else if (draft.startDate < today) {
    errors.startDate = "The start date must be today or later.";
  }

  if (draft.days !== 2 && draft.days !== 3) {
    errors.days = "Choose a 2-day or 3-day trip.";
  }

  const budget = Number(draft.budgetInr);
  if (draft.budgetInr.trim() === "" || !Number.isFinite(budget) || budget < 0) {
    errors.budgetInr = "Enter a budget of ₹0 or more.";
  }

  if (!draft.dailyStart || !draft.dailyEnd || draft.dailyEnd <= draft.dailyStart) {
    errors.dailyHours = "The end time must be later than the start time.";
  }

  const hasInvalidCommitment = draft.commitments.some(
    (commitment) =>
      commitment.title.trim() === "" ||
      commitment.day < 1 ||
      commitment.day > draft.days ||
      commitment.startsAt === "" ||
      commitment.endsAt <= commitment.startsAt,
  );
  if (hasInvalidCommitment) {
    errors.commitments = "Add a name, choose a trip day, and set a valid time window.";
  }

  return errors;
}