// packages/core/src/i18n.ts
// Shared, framework-agnostic label model for grid localization.
//
// Every user-visible string the grid renders is sourced from `GridLabels`
// (English defaults below). Wrappers pass a resolved `GridLabels` instance
// down to their filter popup / body components, so a user only has to
// override the labels they care about via the `labels` prop/input.

import { defaultAnnouncementLabels, type GridAnnouncementLabels } from "./i18n-announcements";

/** Labels for the filter operator dropdowns, keyed by semantic meaning. */
export interface GridFilterOperatorLabels {
  /** Text operator: contains */
  contains: string;
  /** Text operator: does not contain */
  notContains: string;
  /** Text operator: starts with */
  startsWith: string;
  /** Text operator: ends with */
  endsWith: string;
  /** Shared "equals" (= for number, equals for text) */
  equals: string;
  /** Shared "does not equal" (!= / notEquals) */
  notEquals: string;
  /** Number operator: greater than */
  greaterThan: string;
  /** Number operator: less than */
  lessThan: string;
  /** Number operator: greater than or equal */
  greaterThanOrEqual: string;
  /** Number operator: less than or equal */
  lessThanOrEqual: string;
  /** Number/date operator: between */
  between: string;
  /** Date operator: on the same day or minute */
  on: string;
  /** Date operator: not on the same day or minute */
  notOn: string;
  /** Date operator: after */
  after: string;
  /** Date operator: before */
  before: string;
  /** Shared "is blank" operator */
  blank: string;
  /** Shared "is not blank" operator */
  notBlank: string;
}

/**
 * Rejection messages of a column-group change, keyed by error code.
 * Token `{id}` names the group or column, `{limit}` the exceeded budget.
 */
export interface GridColumnSchemaErrorLabels {
  /** A group contains itself. Token: `{id}`. */
  cycle: string;
  /** Two groups share an id. Token: `{id}`. */
  duplicateGroup: string;
  /** A column is referenced twice. Token: `{id}`. */
  repeatedLeaf: string;
  /** A reference names no column. Token: `{id}`. */
  unknownLeaf: string;
  /** A column is not referenced. Token: `{id}`. */
  missingLeaf: string;
  /** A group sits under two parents. Token: `{id}`. */
  multipleParents: string;
  /** A group id equals a column id. Token: `{id}`. */
  idCollision: string;
  /** A child is neither a column id nor a group. */
  malformed: string;
  /** A budget is exceeded. Token: `{limit}`. */
  limit: string;
}

/** Group and total row labels (PRD 008). */
export interface GridRowGroupLabels {
  /** Group row label. Tokens: `{value}`, the formatted key, and `{count}`, its records. */
  label: string;
  /** Grand total row label. Token: `{count}`. */
  grandTotal: string;
  /** Title of a group's label cell after its children failed to load (PRD 009). */
  loadFailed: string;
}

/**
 * All user-visible grid labels. Strings containing `{token}` placeholders are
 * templates interpolated by {@link formatLabel}; the documented tokens are
 * `{column}`, `{count}`, `{message}`, `{effective}`, `{requested}`, `{id}`,
 * `{limit}` and `{priority}`.
 */
export interface GridLabels {
  /** Filter popup title template. Token: `{column}`. */
  filterTitle: string;
  /** Combination toggle: AND */
  and: string;
  /** Combination toggle: OR */
  or: string;
  /** Filter value input placeholder */
  valuePlaceholder: string;
  /** "between" second-input separator */
  betweenSeparator: string;
  /** "+ Add condition" button */
  addCondition: string;
  /** Remove-condition button glyph */
  removeCondition: string;
  /** "+ Add group" button */
  addGroup: string;
  /** Remove-group button glyph */
  removeGroup: string;
  /** Clear button */
  clear: string;
  /** Apply button */
  apply: string;
  /** Values mode toggle */
  valuesMode: string;
  /** Condition mode toggle */
  conditionMode: string;
  /** Values-mode search input placeholder */
  searchPlaceholder: string;
  /** Select all button */
  selectAll: string;
  /** Deselect all button */
  deselectAll: string;
  /** "(Blanks)" checkbox label */
  blanks: string;
  /** Too-many-values message template. Token: `{count}`. */
  tooManyValues: string;
  /** Empty grid message */
  emptyState: string;
  /** Pin-left action accessible name */
  pinLeftColumn: string;
  /** Pin-right action accessible name */
  pinRightColumn: string;
  /** Unpin action accessible name */
  unpinColumn: string;
  /** Filter control accessible name */
  filterColumn: string;
  /** Filter control accessible name while the column has a filter */
  filterColumnActive: string;
  /** Description of a secondary ascending sort column. Token: `{priority}`. */
  sortPriorityAscending: string;
  /** Description of a secondary descending sort column. Token: `{priority}`. */
  sortPriorityDescending: string;
  /**
   * Frozen-prefix limit announcement. Tokens: `{effective}`, `{requested}`.
   * Announced when the effective count or its limit reason changes.
   */
  frozenRowsLimited: string;
  /** Error message prefix template. Token: `{message}`. */
  errorPrefix: string;
  /** Filter operator labels */
  operators: GridFilterOperatorLabels;
  /** Column-group rejection messages, also announced. */
  columnSchemaErrors: GridColumnSchemaErrorLabels;
  /** Group and total row labels. */
  rowGroups: GridRowGroupLabels;
  /** Sort, filter and pin announcements. */
  announcements: GridAnnouncementLabels;
}

/**
 * Consumer overrides for grid labels. Every top-level label and every nested
 * operator, schema-error, row-group and announcement label can be changed independently.
 */
export type GridLabelOverrides = Omit<
  Partial<GridLabels>,
  "operators" | "columnSchemaErrors" | "rowGroups" | "announcements"
> & {
  operators?: Partial<GridFilterOperatorLabels>;
  columnSchemaErrors?: Partial<GridColumnSchemaErrorLabels>;
  rowGroups?: Partial<GridRowGroupLabels>;
  announcements?: Partial<GridAnnouncementLabels>;
};

/** English defaults for every grid label. */
export const defaultGridLabels: GridLabels = {
  filterTitle: "Filter: {column}",
  and: "AND",
  or: "OR",
  valuePlaceholder: "Value",
  betweenSeparator: "to",
  addCondition: "+ Add condition",
  removeCondition: "\u00d7",
  addGroup: "+ Add group",
  removeGroup: "\u00d7",
  clear: "Clear",
  apply: "Apply",
  valuesMode: "Values",
  conditionMode: "Condition",
  searchPlaceholder: "Search...",
  selectAll: "Select All",
  deselectAll: "Deselect All",
  blanks: "(Blanks)",
  tooManyValues:
    "Too many unique values ({count}). Use conditions to filter.",
  emptyState: "No data to display",
  pinLeftColumn: "Pin left",
  pinRightColumn: "Pin right",
  unpinColumn: "Unpin",
  filterColumn: "Filter",
  filterColumnActive: "Filter (active)",
  sortPriorityAscending: "Sorted ascending, priority {priority}",
  sortPriorityDescending: "Sorted descending, priority {priority}",
  frozenRowsLimited: "{effective} of {requested} rows frozen",
  errorPrefix: "Error: {message}",
  operators: {
    contains: "Contains",
    notContains: "Does not contain",
    startsWith: "Starts with",
    endsWith: "Ends with",
    equals: "Equals",
    notEquals: "Does not equal",
    greaterThan: "Greater than",
    lessThan: "Less than",
    greaterThanOrEqual: "Greater than or equal",
    lessThanOrEqual: "Less than or equal",
    between: "Between",
    on: "On",
    notOn: "Not on",
    after: "After",
    before: "Before",
    blank: "Is blank",
    notBlank: "Is not blank",
  },
  columnSchemaErrors: {
    cycle: 'Column group "{id}" contains itself',
    duplicateGroup: 'Column group id "{id}" is used more than once',
    repeatedLeaf: 'Column "{id}" is referenced more than once',
    unknownLeaf: 'Column groups reference unknown column "{id}"',
    missingLeaf: 'Column "{id}" is missing from the column groups',
    multipleParents: 'Column group "{id}" has more than one parent',
    idCollision: 'Column group id "{id}" is also a column id',
    malformed: "Column groups contain an invalid entry",
    limit: "Column groups exceed the {limit} budget",
  },
  rowGroups: {
    label: "{value} ({count})",
    grandTotal: "Grand total",
    loadFailed: "Loading failed. Expand again to retry.",
  },
  announcements: defaultAnnouncementLabels,
};

/**
 * Merge a partial label set over the English defaults, producing a complete
 * `GridLabels`. Top-level keys are shallow-merged, and `operators`,
 * `columnSchemaErrors`, `rowGroups` and `announcements` one level deep; the
 * defaults are never mutated.
 */
export const resolveGridLabels = (
  overrides?: GridLabelOverrides,
): GridLabels => ({
  ...defaultGridLabels,
  ...overrides,
  operators: {
    ...defaultGridLabels.operators,
    ...overrides?.operators,
  },
  columnSchemaErrors: {
    ...defaultGridLabels.columnSchemaErrors,
    ...overrides?.columnSchemaErrors,
  },
  rowGroups: {
    ...defaultGridLabels.rowGroups,
    ...overrides?.rowGroups,
  },
  announcements: {
    ...defaultGridLabels.announcements,
    ...overrides?.announcements,
  },
});

/**
 * Interpolate `{token}` placeholders in a label template. Unknown tokens are
 * left untouched and missing params are skipped, so this never throws.
 */
export const formatLabel = (
  template: string,
  params: Record<string, string | number> = {},
): string =>
  template.replace(/\{(\w+)\}/g, (match, token: string) => {
    const value = params[token];
    return value !== undefined ? String(value) : match;
  });

export {
  getTextOperatorOptions,
  getNumberOperatorOptions,
  getDateOperatorOptions,
} from "./i18n-operator-options";
export type { FilterOperatorOption } from "./i18n-operator-options";
export type { GridAnnouncementLabels } from "./i18n-announcements";
