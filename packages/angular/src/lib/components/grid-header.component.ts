import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed,
  inject,
  forwardRef,
  ElementRef,
  Injector,
  TemplateRef,
  ViewChild,
} from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import type {
  HeaderData,
  ColumnWindowSnapshot,
  ResolvedColumn,
  ColumnDefinition,
  ColumnGroupDefinition,
  ColumnGroupHeaderParams,
  ColumnPin,
  GridCore,
  GridLabels,
  GridIcons,
  HeaderAssociations,
  HeaderBandLayout,
  HeaderBox,
  HeaderFragment,
  HeaderRendererParams,
  HeaderSortA11y,
  ResizeTarget,
  SortDirection,
} from '@gp-grid/core';
import {
  defaultGridIcons,
  defaultGridLabels,
  fragmentHeaderBox,
  fragmentHeaderId,
  headerSortDescriptionId,
  joinIdRefs,
  leafHeaderBox,
  leafHeaderId,
  resolveHeaderAssociations,
  resolveHeaderSortA11y,
} from '@gp-grid/core';
import { ResizeHandleComponent } from './resize-handle.component';
import type { ResizeHandlePointerDownEvent } from './resize-handle.component';
import { GRID_HEADER_TEMPLATE } from './grid-header.template';
import { GridHeaderInstanceIds } from './header-instance-ids';
import { GRID_HEADER_CONTEXT, GRID_HEADER_CONTROLS } from './grid-header-controls';
import type { GridHeaderContext } from './grid-header-controls';
import {
  NO_HEADER_FRAGMENTS,
  groupHeaderParams,
  leafHeaderBands,
  resolveGroupTemplate,
} from './grid-header-groups';
import type {
  GroupHeaderRendererTemplate,
  HeaderRendererRegistry,
  LeafHeaderBands,
} from './grid-header-groups';

export type HeaderRendererTemplate = TemplateRef<{ $implicit: HeaderRendererParams }>;

export interface HeaderSortEvent {
  colId: string;
  direction: SortDirection | null;
  addToExisting: boolean;
}

export interface HeaderPointerDownEvent {
  colIndex: number;
  colWidth: number;
  colHeight: number;
  event: PointerEvent;
}

export interface HeaderFilterOpenEvent {
  colIndex: number;
  anchorEl: HTMLElement;
}

export interface ResizePointerDownEvent {
  colIndex: number;
  colWidth: number;
  event: PointerEvent;
}

@Component({
  selector: 'gp-grid-header',
  standalone: true,
  imports: [NgTemplateOutlet, ResizeHandleComponent, ...GRID_HEADER_CONTROLS],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: GRID_HEADER_CONTEXT, useExisting: forwardRef(() => GridHeaderComponent) }],
  template: GRID_HEADER_TEMPLATE,
})
export class GridHeaderComponent implements GridHeaderContext {
  headerBands = input.required<HeaderBandLayout>();
  contentWidth = input.required<number>();
  totalWidth = input.required<number>();
  viewportWidth = input.required<number>();
  isLoading = input.required<boolean>();
  columnWindow = input.required<ColumnWindowSnapshot | null>();
  /** 0-based displayed index of a column id, for `aria-colindex`. */
  displayedIndexOf = input<(columnId: string) => number>(() => 0);
  headers = input.required<Map<string, HeaderData>>();
  sortingEnabled = input<boolean>(true);
  rtl = input<boolean>(false);
  labels = input<GridLabels>(defaultGridLabels);
  headerRenderers = input<HeaderRendererRegistry>({});
  globalHeaderRenderer = input<HeaderRendererTemplate | null>(null);
  icons = input<GridIcons>(defaultGridIcons);
  openFilterColumnId = input<string | null>(null);
  /** Resolves a fragment's group definition; `null` before the core exists. */
  core = input<GridCore<unknown> | null>(null);

  headerPointerDown = output<HeaderPointerDownEvent>();
  resizePointerDown = output<ResizePointerDownEvent>();
  resizeDoubleClick = output<ResizeTarget>();
  headerSort = output<HeaderSortEvent>();
  headerPin = output<{ columnId: string; pinned: ColumnPin | null }>();
  headerFilterOpen = output<HeaderFilterOpenEvent>();

  protected innerWidth = computed(() =>
    Math.max(this.contentWidth(), this.totalWidth())
  );

  /** Region partitions of the mounted column window; empty before it publishes. */
  protected startColumns = computed<readonly ResolvedColumn[]>(() => this.columnWindow()?.start ?? []);

  protected centerColumns = computed<readonly ResolvedColumn[]>(() => this.columnWindow()?.center ?? []);

  protected endColumns = computed<readonly ResolvedColumn[]>(() => this.columnWindow()?.end ?? []);

  protected startWidth = computed(() => this.columnWindow()?.layout.regions.startWidth ?? 0);

  protected endWidth = computed(() => this.columnWindow()?.layout.regions.endWidth ?? 0);

  protected endOffset = computed(() => this.columnWindow()?.layout.regions.endOffset ?? 0);

  @ViewChild('centerStrip', { static: true }) private centerStrip!: ElementRef<HTMLDivElement>;

  /** Written outside change detection so the strip moves in the scroll event's frame. */
  syncScroll(domScrollLeft: number): void {
    this.centerStrip.nativeElement.style.transform = `translateX(${-domScrollLeft}px)`;
  }

  private readonly instance = inject(GridHeaderInstanceIds).next();

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  /** Lets the control components of a custom template reach this header. */
  protected readonly injector = inject(Injector);

  protected totalHeight = computed(() => this.headerBands().totalHeight);

  protected groups = computed(() => this.columnWindow()?.groups ?? NO_HEADER_FRAGMENTS);

  /** Grouped mode: present while the header has more than one band. */
  protected associations = computed<HeaderAssociations | null>(() => {
    const columnWindow = this.columnWindow();
    const bandCount = this.headerBands().count;
    if (columnWindow === null || bandCount <= 1) return null;
    return resolveHeaderAssociations({
      instance: this.instance,
      columnWindow,
      bandCount,
      displayedIndexOf: this.displayedIndexOf(),
    });
  });

  protected rootRole = computed(() => (this.associations() === null ? 'row' : 'rowgroup'));

  protected rootRowIndex = computed(() => (this.associations() === null ? 1 : null));

  protected leafId(columnId: string): string {
    return leafHeaderId(this.instance, columnId);
  }

  protected leafBox(headerBand: number): HeaderBox {
    return leafHeaderBox(this.headerBands(), headerBand);
  }

  protected leafBands(column: ResolvedColumn): LeafHeaderBands | null {
    return leafHeaderBands(this.associations(), this.headerBands().count, column);
  }

  protected fragmentId(fragmentId: string): string {
    return fragmentHeaderId(this.instance, fragmentId);
  }

  protected fragmentBox(band: number): HeaderBox {
    return fragmentHeaderBox(this.headerBands(), band);
  }

  protected groupOf(groupId: string): ColumnGroupDefinition | undefined {
    return this.core()?.columns.getGroup(groupId);
  }

  protected groupTemplate(group: ColumnGroupDefinition | undefined): GroupHeaderRendererTemplate | null {
    return resolveGroupTemplate(group, this.headerRenderers());
  }

  protected groupParams(fragment: HeaderFragment, group: ColumnGroupDefinition): ColumnGroupHeaderParams {
    return groupHeaderParams(fragment, group, this.columnWindow()?.layout.columns ?? []);
  }

  protected sortState(headerData: HeaderData | undefined): HeaderSortA11y {
    return resolveHeaderSortA11y(headerData, this.labels());
  }

  protected sortDescriptionIdOf(columnId: string, sortA11y: HeaderSortA11y): string | null {
    return sortA11y.description === undefined ? null : headerSortDescriptionId(this.leafId(columnId));
  }

  protected describedBy(...ids: Array<string | null | undefined>): string | null {
    return joinIdRefs(...ids) ?? null;
  }

  protected onHeaderPointerDown(
    event: PointerEvent,
    colIndex: number,
    colWidth: number,
    colHeight: number,
  ): void {
    this.headerPointerDown.emit({ colIndex, colWidth, colHeight, event });
  }

  /** The popup anchors to the header cell, wherever the control sits inside it. */
  private openFilter(colIndex: number): void {
    const anchorEl = this.host.nativeElement.querySelector<HTMLElement>(
      `.gp-grid-header-cell[data-col-index="${colIndex}"]`,
    );
    if (anchorEl) this.headerFilterOpen.emit({ colIndex, anchorEl });
  }

  protected onResizePointerDown(evt: ResizeHandlePointerDownEvent): void {
    this.resizePointerDown.emit({ colIndex: evt.index, colWidth: evt.size, event: evt.event });
  }

  protected headerTemplate(column: ColumnDefinition): HeaderRendererTemplate | null {
    const renderer: unknown = column.headerRenderer;
    if (renderer instanceof TemplateRef) {
      return renderer as HeaderRendererTemplate;
    }
    if (typeof renderer === 'string') {
      const registered = this.headerRenderers()[renderer] as HeaderRendererTemplate | undefined;
      if (registered) return registered;
    }
    return this.globalHeaderRenderer();
  }

  protected headerParams(
    column: ColumnDefinition,
    colIndex: number,
    headerData: HeaderData | undefined,
  ): HeaderRendererParams {
    const sortable = this.sortingEnabled() && column.sortable !== false;
    const filterable = column.filterable !== false;
    return {
      column,
      columnId: column.colId ?? column.field,
      colIndex,
      sortDirection: headerData?.sortDirection,
      sortIndex: headerData?.sortIndex,
      sortable,
      filterable,
      hasFilter: headerData?.hasFilter ?? false,
      pinned: column.pinned ?? null,
      onSort: (direction, addToExisting) => {
        if (sortable) {
          const colId = column.colId ?? column.field;
          this.headerSort.emit({ colId, direction, addToExisting });
        }
      },
      onPinChange: (pinned) => this.headerPin.emit({ columnId: column.colId ?? column.field, pinned }),
      onFilterClick: () => {
        if (filterable) this.openFilter(colIndex);
      },
    };
  }
}
