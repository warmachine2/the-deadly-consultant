// Shared job-board filter state (KAN-413).
//
// The board lands pre-filtered to Canada + Ontario/Remote/City Not Listed +
// Hassan's Recruiter Network without removing any underlying rows. Clicking
// "Clear Filters" resets to EMPTY_JOB_FILTERS so every job across North America
// is immediately visible.

import { ONTARIO_REMOTE_UNLISTED_VALUE } from "./countryUtils";

export const DEFAULT_LANDING_SOURCE = "Hassan's recruiter Network";

export type JobFilterState = {
  searchQuery: string;
  selectedCountry: string;
  selectedLocation: string;
  selectedRoleType: string;
  startDate: Date | undefined;
  endDate: Date | undefined;
  experienceFilter: string;
  salaryFilter: string;
  workTypeFilter: string;
  selectedSources: string[];
  currentPage: number;
};

export const INITIAL_JOB_FILTERS: JobFilterState = {
  searchQuery: "",
  selectedCountry: "Canada",
  selectedLocation: ONTARIO_REMOTE_UNLISTED_VALUE,
  selectedRoleType: "all",
  startDate: undefined,
  endDate: undefined,
  experienceFilter: "all",
  salaryFilter: "all",
  workTypeFilter: "all",
  selectedSources: [DEFAULT_LANDING_SOURCE],
  currentPage: 1,
};

export const EMPTY_JOB_FILTERS: JobFilterState = {
  searchQuery: "",
  selectedCountry: "all",
  selectedLocation: "all",
  selectedRoleType: "all",
  startDate: undefined,
  endDate: undefined,
  experienceFilter: "all",
  salaryFilter: "all",
  workTypeFilter: "all",
  selectedSources: [],
  currentPage: 1,
};

// Clearing returns a fresh copy of the empty state so every job across North
// America is visible and date bounds are never rebuilt from "today".
export const clearedJobFilters = (): JobFilterState => ({
  ...EMPTY_JOB_FILTERS,
  selectedSources: [],
});

// KAN-444: how many filters are actually narrowing the feed right now.
// Each single-select filter counts once, every selected source counts once, and
// a date range (either bound set) counts once. Used for the "N Active" badge and
// the mobile "Clear All Filters" shortcut, so both always agree with the board.
export const countActiveJobFilters = (
  filters: Pick<
    JobFilterState,
    | "searchQuery"
    | "selectedCountry"
    | "selectedLocation"
    | "selectedRoleType"
    | "startDate"
    | "endDate"
    | "experienceFilter"
    | "salaryFilter"
    | "workTypeFilter"
    | "selectedSources"
  >,
): number => {
  let count = 0;
  if (filters.searchQuery !== "") count += 1;
  if (filters.selectedRoleType !== "all") count += 1;
  if (filters.selectedCountry !== "all") count += 1;
  if (filters.selectedLocation !== "all") count += 1;
  if (filters.experienceFilter !== "all") count += 1;
  if (filters.salaryFilter !== "all") count += 1;
  if (filters.workTypeFilter !== "all") count += 1;
  if (filters.selectedSources.length > 0) count += filters.selectedSources.length;
  if (filters.startDate || filters.endDate) count += 1;
  return count;
};
