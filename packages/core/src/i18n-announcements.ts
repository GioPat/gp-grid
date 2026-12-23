// packages/core/src/i18n-announcements.ts
// Live-region messages for sort, filter and pin changes.

/** Sort, filter and pin announcements. Token `{column}` names the column. */
export interface GridAnnouncementLabels {
  /** The primary sort column is ascending. Token: `{column}`. */
  sortedAscending: string;
  /** The primary sort column is descending. Token: `{column}`. */
  sortedDescending: string;
  /** A secondary sort column is ascending. Tokens: `{column}`, `{priority}`. */
  sortedAscendingPriority: string;
  /** A secondary sort column is descending. Tokens: `{column}`, `{priority}`. */
  sortedDescendingPriority: string;
  /** A column left the sort and others remain. Token: `{column}`. */
  sortRemoved: string;
  /** No column is sorted any more. */
  sortCleared: string;
  /** Token: `{column}`. */
  filterApplied: string;
  /** Token: `{column}`. */
  filterCleared: string;
  /** Pinned to the physical left edge. Token: `{column}`. */
  pinnedLeft: string;
  /** Pinned to the physical right edge. Token: `{column}`. */
  pinnedRight: string;
  /** Token: `{column}`. */
  unpinned: string;
}

export const defaultAnnouncementLabels: GridAnnouncementLabels = {
  sortedAscending: "{column} sorted ascending",
  sortedDescending: "{column} sorted descending",
  sortedAscendingPriority: "{column} sorted ascending, priority {priority}",
  sortedDescendingPriority: "{column} sorted descending, priority {priority}",
  sortRemoved: "{column} removed from the sort",
  sortCleared: "Sort cleared",
  filterApplied: "Filter applied to {column}",
  filterCleared: "Filter cleared from {column}",
  pinnedLeft: "{column} pinned left",
  pinnedRight: "{column} pinned right",
  unpinned: "{column} unpinned",
};
