// packages/core/src/grid-core-column-announcer.ts
// Live-region messages for sort, filter and pin changes, whatever caused them.

import type { ColumnDefinition, ColumnPin, SortModel } from "./types";
import type { InstructionBatcher } from "./managers/instruction-batcher";
import { formatLabel, type GridLabels } from "./i18n";
import { inlineStartPin } from "./header-controls";

export interface ColumnAnnouncerDeps {
  batcher: InstructionBatcher;
  labels: GridLabels;
  getColumns: () => ColumnDefinition[];
  getRevision: () => number;
  isRtl: () => boolean;
}

export class ColumnAnnouncer {
  private readonly deps: ColumnAnnouncerDeps;

  constructor(deps: ColumnAnnouncerDeps) {
    this.deps = deps;
  }

  sortChanged(columnId: string, sortModel: readonly SortModel[]): void {
    const { announcements } = this.deps.labels;
    const index = sortModel.findIndex((sort) => sort.colId === columnId);
    if (index < 0) {
      const template = sortModel.length === 0 ? announcements.sortCleared : announcements.sortRemoved;
      this.announce(template, columnId);
      return;
    }
    const ascending = sortModel[index]?.direction === "asc";
    if (index === 0) {
      this.announce(ascending ? announcements.sortedAscending : announcements.sortedDescending, columnId);
      return;
    }
    const template = ascending
      ? announcements.sortedAscendingPriority
      : announcements.sortedDescendingPriority;
    this.announce(template, columnId, { priority: index + 1 });
  }

  filterChanged(columnId: string, active: boolean): void {
    const { filterApplied, filterCleared } = this.deps.labels.announcements;
    this.announce(active ? filterApplied : filterCleared, columnId);
  }

  pinChanged(columnId: string, pinned: ColumnPin | null): void {
    this.announce(this.pinTemplate(pinned), columnId);
  }

  private pinTemplate(pinned: ColumnPin | null): string {
    const { pinnedLeft, pinnedRight, unpinned } = this.deps.labels.announcements;
    if (pinned === null) return unpinned;
    return pinned === inlineStartPin(this.deps.isRtl()) ? pinnedLeft : pinnedRight;
  }

  private announce(template: string, columnId: string, params: Record<string, number> = {}): void {
    const definition = this.deps.getColumns().find((column) => (column.colId ?? column.field) === columnId);
    const message = formatLabel(template, {
      ...params,
      column: definition?.headerName ?? definition?.field ?? columnId,
    });
    const revision = this.deps.getRevision();
    this.deps.batcher.emit({ type: "SET_ANNOUNCEMENT", announcement: { message, revision }, revision });
  }
}
