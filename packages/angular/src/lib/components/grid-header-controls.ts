// packages/angular/src/lib/components/grid-header-controls.ts
// The built-in header controls as components, for custom header templates and
// for the default header. Each takes the template's params; labels, icons and
// direction come from the grid header through `GRID_HEADER_CONTEXT`.

import {
  ChangeDetectionStrategy,
  Component,
  InjectionToken,
  computed,
  inject,
  input,
} from '@angular/core';
import type { Signal } from '@angular/core';
import {
  DEFAULT_ICON_VIEW_BOX,
  headerFilterLabel,
  nextHeaderPin,
  nextHeaderPinLabel,
} from '@gp-grid/core';
import type { GridIcon, GridIcons, GridLabels, HeaderRendererParams } from '@gp-grid/core';

/** What the grid header shares with the controls rendered inside it. */
export interface GridHeaderContext {
  rtl: Signal<boolean>;
  labels: Signal<GridLabels>;
  icons: Signal<GridIcons>;
  /** Column whose filter popup is open, or `null`. */
  openFilterColumnId: Signal<string | null>;
}

export const GRID_HEADER_CONTEXT = new InjectionToken<GridHeaderContext>('GP_GRID_HEADER_CONTEXT');

/** Keeps a control host out of the header cell's flex layout. */
const CONTROL_HOST = { class: 'gp-grid-header-control' };

const viewBoxOf = (icon: GridIcon): string => icon.viewBox ?? DEFAULT_ICON_VIEW_BOX;

/** A press on a control must neither start a column move nor take focus from the grid. */
const guardPointerDown = (event: Event): void => {
  event.stopPropagation();
  event.preventDefault();
};

/** Projected content replaces the default icon; the wrapper keeps it out of the accessible name. */
const CONTROL_ICON = `
  <span class="gp-grid-header-control-icon" aria-hidden="true">
    <ng-content>
      <svg aria-hidden="true" width="16" height="16" [attr.viewBox]="viewBox()">
        <path [attr.d]="icon().path" fill="currentColor"/>
      </svg>
    </ng-content>
  </span>`;

@Component({
  selector: 'gp-grid-header-label',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: CONTROL_HOST,
  template: `<span class="gp-grid-header-text">{{ params().column.headerName ?? params().column.field }}</span>`,
})
export class GridHeaderLabelComponent {
  params = input.required<HeaderRendererParams>();
}

@Component({
  selector: 'gp-grid-header-pin',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: CONTROL_HOST,
  template: `
    <button
      type="button"
      tabindex="-1"
      class="gp-grid-pin-button"
      [class.active]="params().pinned !== null"
      [attr.aria-label]="name()"
      [attr.aria-pressed]="params().pinned !== null"
      [title]="name()"
      (pointerdown)="guard($event)"
      (click)="toggle($event)">${CONTROL_ICON}
    </button>`,
})
export class GridHeaderPinComponent {
  params = input.required<HeaderRendererParams>();

  private readonly header = inject(GRID_HEADER_CONTEXT);
  protected readonly guard = guardPointerDown;
  protected readonly icon = computed(() => this.header.icons().pin);
  protected readonly viewBox = computed(() => viewBoxOf(this.icon()));
  protected readonly name = computed(() =>
    nextHeaderPinLabel(this.params().pinned, this.header.rtl(), this.header.labels()),
  );

  protected toggle(event: Event): void {
    event.stopPropagation();
    const params = this.params();
    params.onPinChange(nextHeaderPin(params.pinned, this.header.rtl()));
  }
}

@Component({
  selector: 'gp-grid-header-sort',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: CONTROL_HOST,
  template: `
    @if (params().sortable) {
      <span class="gp-grid-sort-arrows">
        <span class="gp-grid-sort-arrows-stack">
          <svg
            aria-hidden="true"
            class="gp-grid-sort-arrow-up"
            [class.active]="params().sortDirection === 'asc'"
            width="8" height="6" [attr.viewBox]="viewBox(icons().sortAscending)">
            <path [attr.d]="icons().sortAscending.path" fill="currentColor"/>
          </svg>
          <svg
            aria-hidden="true"
            class="gp-grid-sort-arrow-down"
            [class.active]="params().sortDirection === 'desc'"
            width="8" height="6" [attr.viewBox]="viewBox(icons().sortDescending)">
            <path [attr.d]="icons().sortDescending.path" fill="currentColor"/>
          </svg>
        </span>
        @if ((params().sortIndex ?? 0) > 0) {
          <span class="gp-grid-sort-index" aria-hidden="true">{{ params().sortIndex }}</span>
        }
      </span>
    }`,
})
export class GridHeaderSortComponent {
  params = input.required<HeaderRendererParams>();

  protected readonly icons = inject(GRID_HEADER_CONTEXT).icons;
  protected readonly viewBox = viewBoxOf;
}

@Component({
  selector: 'gp-grid-header-filter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: CONTROL_HOST,
  template: `
    @if (params().filterable) {
      <button
        type="button"
        tabindex="-1"
        class="gp-grid-filter-icon"
        [class.active]="params().hasFilter"
        [attr.aria-label]="name()"
        aria-haspopup="dialog"
        [attr.aria-expanded]="open()"
        (pointerdown)="guard($event)"
        (click)="toggle($event)">${CONTROL_ICON}
      </button>
    }`,
})
export class GridHeaderFilterComponent {
  params = input.required<HeaderRendererParams>();

  private readonly header = inject(GRID_HEADER_CONTEXT);
  protected readonly guard = guardPointerDown;
  protected readonly icon = computed(() => this.header.icons().filter);
  protected readonly viewBox = computed(() => viewBoxOf(this.icon()));
  protected readonly name = computed(() =>
    headerFilterLabel(this.params().hasFilter, this.header.labels()),
  );
  protected readonly open = computed(
    () => this.header.openFilterColumnId() === this.params().columnId,
  );

  protected toggle(event: Event): void {
    event.stopPropagation();
    this.params().onFilterClick();
  }
}

export const GRID_HEADER_CONTROLS = [
  GridHeaderLabelComponent,
  GridHeaderPinComponent,
  GridHeaderSortComponent,
  GridHeaderFilterComponent,
] as const;
