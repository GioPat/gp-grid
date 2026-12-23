import {
  Component,
  ElementRef,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ViewChild,
  ChangeDetectionStrategy,
  PLATFORM_ID,
  inject,
  input,
  output,
  effect,
  computed,
} from '@angular/core';
import type {
  CellRendererTemplate,
  EditRendererTemplate,
  AngularFilterRenderer,
  HeaderRendererRegistry,
  HeaderRendererTemplate,
  HeaderSortEvent,
} from './components';
import type {
  AngularColumnDefinition,
  AngularColumnGroupChild,
  GroupLabelRendererTemplate,
} from './types';
import { isPlatformBrowser } from '@angular/common';
import type {
  AutoFitOptions,
  HistoryOptions,
  CellValue,
  CellValueChangedEvent,
  CellWriteRejectedEvent,
  WriteCommittedEvent,
  ColumnDefinition,
  ColumnFilterModel,
  ColumnGroupChild,
  ColumnGroupLimits,
  ColumnMovedEvent,
  ColumnLayoutMode,
  ColumnPin,
  ColumnPinnedEvent,
  ColumnResizedEvent,
  ColumnSchemaError,
  ColumnStateUpdate,
  DataSource,
  FreezeRowsOptions,
  FrozenRowsState,
  GridCore,
  GridIcon,
  GridIcons,
  GridLabelOverrides,
  HighlightingOptions,
  RowDragEndEvent,
  RowGrouping,
  RowGroupingRejection,
  RowGroupToggledEvent,
  RowLoadingOptions,
  RowId,
  RowResizedEvent,
  ResizeTarget,
} from '@gp-grid/core';
import { openHeaderFilterFromKey, resolveGridIcons, resolveGridLabels, returnFocusFromFilter, toInlineX } from '@gp-grid/core';
import {
  GridHeaderComponent,
  GridBodyComponent,
  GridOverlaysComponent,
  CellPeekComponent,
} from './components';
import type {
  HeaderPointerDownEvent,
  HeaderFilterOpenEvent,
  ResizePointerDownEvent,
  CellPointerDownEvent,
  CellPointerEnterEvent,
  CellDoubleClickEvent,
  FillHandlePointerDownEvent,
  RowResizePointerDownEvent,
} from './components';
import { GP_GRID_TEMPLATE } from './gp-grid.template';
import { GpGridViewModel } from './gp-grid-view-model';
import { GpGridBindings } from './gp-grid-bindings';
import { buildGridCore } from './gp-grid.factory';
import { createRowGroupCells } from './gp-grid-row-groups';

@Component({
  selector: 'gp-grid',
  standalone: true,
  imports: [GridHeaderComponent, GridBodyComponent, GridOverlaysComponent, CellPeekComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`:host { display: block; height: 100%; min-height: 0; }`],
  template: GP_GRID_TEMPLATE,
})
export class GpGridComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('container', { static: true }) container!: ElementRef<HTMLDivElement>;
  @ViewChild(GridBodyComponent) body!: GridBodyComponent;
  @ViewChild(GridHeaderComponent) header!: GridHeaderComponent;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  columns = input.required<AngularColumnDefinition[]>();
  /** Controlled per-column state; applied through the core whenever it changes. */
  columnState = input<ColumnStateUpdate[] | null | undefined>(null);
  rows = input<unknown[]>([]);
  dataSource = input<DataSource<unknown> | null>(null);
  getRowId = input<((row: unknown) => RowId) | null>(null);
  rowHeight = input<number>(32);
  headerHeight = input<number>(32);
  /** Height of each header band, indexed by band; a band without one is `headerHeight`. Changeable at runtime. */
  headerBandHeights = input<readonly number[] | undefined>(undefined);
  /**
   * Nested header groups over the column ids; every column is referenced
   * once, ungrouped ones at the root. Applied together with `columns`.
   */
  columnGroups = input<readonly AngularColumnGroupChild[] | undefined>(undefined);
  /** Budgets of `columnGroups`. Creation-only. */
  columnGroupLimits = input<ColumnGroupLimits | undefined>(undefined);
  darkMode = input<boolean>(false);
  cellRenderers = input<Record<string, CellRendererTemplate>>({});
  /** Header renderer registry, keyed by a column's or a group's `headerRenderer`. */
  headerRenderers = input<HeaderRendererRegistry>({});
  editRenderers = input<Record<string, EditRendererTemplate>>({});
  cellRenderer = input<CellRendererTemplate | null>(null);
  headerRenderer = input<HeaderRendererTemplate | null>(null);
  /** Filter renderer registry, keyed by a column's `filterRenderer`. */
  filterRenderers = input<Record<string, AngularFilterRenderer>>({});
  /** Replaces the built-in filter popup content for every column. */
  filterRenderer = input<AngularFilterRenderer | null>(null);
  /** SVG icons of the header controls: pin, filter and the two sort arrows. */
  icons = input<Partial<GridIcons> | undefined>(undefined);
  /** @deprecated Use `icons.pin`. */
  pinIcon = input<GridIcon | undefined>(undefined);
  editRenderer = input<EditRendererTemplate | null>(null);
  highlighting = input<HighlightingOptions | null>(null);
  rowDragEntireRow = input<boolean>(false);
  overscan = input<number>(3);
  /** Column overscan in CSS px per side for the mounted center window. */
  columnOverscan = input<number | undefined>(undefined);
  /** Frozen prefix configuration; applied at runtime without recreating the core. */
  freezeRows = input<FreezeRowsOptions | undefined>(undefined);
  /** Displayed-width policy: "fit" (default) expands columns to the viewport. */
  columnLayout = input<ColumnLayoutMode>('fit');
  /** Max accumulated touch-fling velocity (logical px/ms) when scroll virtualization is active. Pair higher values with overscan 10-12. */
  maxFlingVelocity = input<number | undefined>(undefined);
  rowLoading = input<RowLoadingOptions | null>(null);
  sortingEnabled = input<boolean>(true);
  wheelDampening = input<number>(0.1);
  /**
   * Whether the user can resize rows: every cell renders the row edge handle,
   * and Alt+ArrowUp/Down and Alt+Shift+Enter act. Changeable at runtime.
   */
  rowResize = input<boolean>(false);
  /** Bounds of the fit commands and the row resize gestures; read at creation. */
  autoFit = input<AutoFitOptions | undefined>(undefined);
  /** Undo and redo of the write commands; read at creation, requires getRowId. */
  history = input<HistoryOptions | undefined>(undefined);
  onRowDragEnd = output<RowDragEndEvent>();
  onCellValueChanged = output<CellValueChangedEvent<unknown>>();
  onWriteRejected = output<CellWriteRejectedEvent>();
  onWriteCommitted = output<WriteCommittedEvent>();
  onColumnResized = output<ColumnResizedEvent>();
  onRowResized = output<RowResizedEvent>();
  onColumnMoved = output<ColumnMovedEvent>();
  onColumnPinned = output<ColumnPinnedEvent>();
  /** C9: fires on a published change of the effective frozen count or its limit. */
  onFrozenRowsChanged = output<FrozenRowsState>();
  /** Fires when a column change is rejected; the previous schema stays. */
  onColumnSchemaRejected = output<ColumnSchemaError>();
  /** Groups the resident rows; a new value regroups without recreating the core. */
  rowGrouping = input<RowGrouping | null | undefined>(undefined);
  /** Column showing a group's expander and label; the first displayed column when absent or hidden. */
  groupLabelColumn = input<string | undefined>(undefined);
  /** Renders the label of a group or total row. */
  groupLabelRenderer = input<GroupLabelRendererTemplate | null>(null);
  /** Fires per group a pointer or key gesture toggled; commands stay silent. */
  onRowGroupToggled = output<RowGroupToggledEvent>();
  /** Fires when `rowGrouping` cannot apply to the bound source; the grid keeps the source's rows. */
  onRowGroupingRejected = output<RowGroupingRejection>();
  labels = input<GridLabelOverrides>({});

  protected readonly resolvedLabels = computed(() => resolveGridLabels(this.labels()));
  protected readonly resolvedIcons = computed(() => resolveGridIcons(this.icons(), this.pinIcon()));
  protected readonly openFilterColumnId = computed(() => {
    const column = this.vm.filterPopup()?.column;
    return column === undefined ? null : column.colId ?? column.field;
  });

  /** Rendered on the root; a fit measured under another revision is stale. */
  protected readonly layoutRevision = computed(() => this.vm.columnWindow()?.layout.revision ?? null);

  // Assigned once `bindings` exists; the view model must not reference it
  // directly or the two initializers would form a type cycle.
  private readonly boundCore: { current: GridCore<unknown> | null } = { current: null };

  protected readonly vm = new GpGridViewModel({
    getRows: () => this.rows(),
    getCore: () => this.boundCore.current,
  });

  private readonly bindings = new GpGridBindings<unknown>({
    vm: this.vm,
    isBrowser: this.isBrowser,
    getContainer: () => this.container?.nativeElement ?? null,
    getBody: () => this.body?.scrollContainer?.nativeElement ?? null,
  });

  protected readonly rowGroupCells = createRowGroupCells({
    hierarchical: this.vm.hierarchical,
    layout: this.vm.layout,
    columns: this.vm.effectiveColumns,
    labels: this.resolvedLabels,
    groupLabelColumn: this.groupLabelColumn,
    groupLabelRenderer: this.groupLabelRenderer,
    onTogglePointerDown: (rowIndex, event) => this.bindings.input.groupTogglePointerDown(rowIndex, event),
    onToggle: (rowIndex) => this.bindings.coreRef?.input.handleGroupToggle(rowIndex),
  });

  // The Angular group type differs from core's only by its template renderer.
  private readonly coreColumnGroups = computed(
    () => this.columnGroups() as readonly ColumnGroupChild[] | undefined,
  );

  constructor() {
    effect(() => this.bindings.applyPendingScroll(), { allowSignalWrites: true });
    effect(() => this.bindings.syncHighlighting(this.highlighting()));
    effect(
      () => this.bindings.syncColumns(this.columns() as unknown as ColumnDefinition[], this.coreColumnGroups()),
      { allowSignalWrites: true },
    );
    effect(() => this.bindings.syncHeaderBandHeights(this.headerBandHeights()), { allowSignalWrites: true });
    effect(() => this.bindings.syncColumnState(this.columnState() ?? []), { allowSignalWrites: true });
    effect(() => this.bindings.syncRows(this.rows(), this.dataSource() ?? null), { allowSignalWrites: true });
    effect(() => this.bindings.syncColumnLayout(this.columnLayout()), { allowSignalWrites: true });
    effect(() => this.bindings.syncFreezeRows(this.freezeRows()), { allowSignalWrites: true });
    effect(() => this.bindings.syncRowResize(this.rowResize()));
    effect(() => this.bindings.syncRowGrouping(this.rowGrouping()), { allowSignalWrites: true });
  }

  ngOnInit(): void {
    const columns = this.columns() as unknown as ColumnDefinition[];
    const dataSource = this.bindings.dataSourceOwner.initialize(this.dataSource() ?? null, this.rows());
    this.bindings.syncRowGrouping(this.rowGrouping());
    const core = buildGridCore<unknown>(
      {
        columns,
        columnGroups: this.coreColumnGroups(),
        columnGroupLimits: this.columnGroupLimits(),
        dataSource,
        rowHeight: this.rowHeight(),
        headerHeight: this.headerHeight(),
        headerBandHeights: this.headerBandHeights(),
        overscan: this.overscan(),
        columnOverscan: this.columnOverscan(),
        freezeRows: this.freezeRows(),
        columnLayout: this.columnLayout(),
        maxFlingVelocity: this.maxFlingVelocity(),
        rowLoading: this.rowLoading() ?? undefined,
        sortingEnabled: this.sortingEnabled(),
        highlighting: (this.highlighting() ?? undefined) as HighlightingOptions<unknown> | undefined,
        getRowId: this.getRowId() ?? undefined,
        rowDragEntireRow: this.rowDragEntireRow(),
        labels: this.labels(),
        rowResize: this.rowResize(),
        autoFit: this.autoFit(),
        history: this.history(),
        rowGrouping: this.rowGrouping(),
        measureRoot: this.isBrowser ? () => this.container?.nativeElement ?? null : null,
      },
      {
        onRowDragEnd: (event) => this.onRowDragEnd.emit(event),
        onCellValueChanged: (event) => this.onCellValueChanged.emit(event),
        onWriteRejected: (event) => this.onWriteRejected.emit(event),
        onWriteCommitted: (event) => this.onWriteCommitted.emit(event),
        onColumnResized: (event) => this.onColumnResized.emit(event),
        onRowResized: (event) => this.onRowResized.emit(event),
        onColumnMoved: (event) => this.onColumnMoved.emit(event),
        onColumnPinned: (event) => this.onColumnPinned.emit(event),
        onFrozenRowsChanged: (state) => this.onFrozenRowsChanged.emit(state),
        onColumnSchemaRejected: (error) => this.onColumnSchemaRejected.emit(error),
        onRowGroupToggled: (event) => this.onRowGroupToggled.emit(event),
        onRowGroupingRejected: (rejection) => this.onRowGroupingRejected.emit(rejection),
      },
    );
    this.vm.seedHeaderBands({
      initialColumns: columns,
      initialColumnLayout: this.columnLayout(),
      initialHeaderHeight: this.headerHeight(),
      initialHeaderBandHeights: this.headerBandHeights(),
      initialColumnGroups: this.coreColumnGroups(),
    });
    this.boundCore.current = core;
    this.bindings.attach(core, dataSource);
    // The columnState effect ran before the core existed; apply it now.
    this.bindings.syncColumnState(this.columnState() ?? []);
  }

  ngAfterViewInit(): void {
    if (this.isBrowser === false) return;
    this.bindings.observeViewport(this.body.scrollContainer.nativeElement);
    document.addEventListener('pointermove', this.onDocumentPointerMove, { passive: false });
    document.addEventListener('pointerup', this.onDocumentPointerUp);
  }

  ngOnDestroy(): void {
    this.boundCore.current = null;
    this.bindings.destroy();
    if (this.isBrowser) {
      document.removeEventListener('pointermove', this.onDocumentPointerMove);
      document.removeEventListener('pointerup', this.onDocumentPointerUp);
    }
  }

  /**
   * The underlying core instance, mirroring the `core` exposed by the React
   * and Vue wrappers. Use it to read values or refresh after a columnar source
   * adopts a new revision.
   */
  get core(): GridCore<unknown> | null {
    return this.bindings.coreRef;
  }

  /** Body scroll element, provided to overlays that need its screen origin. */
  protected get bodyScrollContainer(): HTMLElement | null {
    return this.body?.scrollContainer?.nativeElement ?? null;
  }

  protected onBodyScroll(scrollLeft: number): void {
    const el = this.body.scrollContainer.nativeElement;
    const logicalScrollLeft = toInlineX(scrollLeft, this.bindings.isRtl);
    // The header strip undoes the native scroll, so it takes the DOM value.
    this.header.syncScroll(scrollLeft);
    this.bindings.coreRef?.setViewport(
      el.scrollTop,
      logicalScrollLeft,
      el.clientWidth,
      el.clientHeight,
    );
  }

  protected onHeaderPointerDown(evt: HeaderPointerDownEvent): void {
    if (this.bindings.input.headerPointerDown(evt.colIndex, evt.colWidth, evt.colHeight, evt.event)) {
      evt.event.preventDefault();
    }
  }

  protected onHeaderFilterOpen(evt: HeaderFilterOpenEvent): void {
    this.vm.setFilterAnchor(evt.anchorEl);
    const rect = evt.anchorEl.getBoundingClientRect();
    this.bindings.coreRef?.sortFilter.openFilterPopup(evt.colIndex, {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }

  protected onCellPointerDown(evt: CellPointerDownEvent): void {
    const action = this.bindings.input.cellPointerDown(evt.rowIndex, evt.colIndex, evt.event);
    if (action.preventDefault) evt.event.preventDefault();
    if (action.focusContainer) {
      this.container.nativeElement.focus({ preventScroll: true });
    }
  }

  protected onCellPointerEnter(evt: CellPointerEnterEvent): void {
    this.bindings.input.cellPointerEnter(evt.rowIndex, evt.colIndex);
  }

  protected onFillHandlePointerDown(evt: FillHandlePointerDownEvent): void {
    const action = this.bindings.input.fillHandlePointerDown(
      this.vm.activeCell(),
      this.vm.selectionRange(),
      evt.event,
    );
    if (action.preventDefault) evt.event.preventDefault();
    if (action.stopPropagation) evt.event.stopPropagation();
  }

  protected onCellPointerLeave(): void {
    this.bindings.input.cellPointerLeave();
  }

  protected computeRowClassesFn = (rowIndex: number, rowData: unknown): string[] => {
    return this.bindings.coreRef?.highlight?.computeRowClasses(rowIndex, rowData) ?? [];
  };

  /** Raw value reader shared with the body and peek: record-less rows work. */
  protected readCellValueFn = (rowIndex: number, colIndex: number): CellValue =>
    this.bindings.coreRef?.cells.getValue(rowIndex, colIndex) ?? null;

  protected readFieldValueFn = (rowIndex: number, field: string): CellValue =>
    this.bindings.coreRef?.cells.getFieldValue(rowIndex, field) ?? null;

  protected readRowIdFn = (rowIndex: number): RowId | undefined =>
    this.bindings.coreRef?.rows.getId(rowIndex);

  protected computeCellClassesFn = (
    rowIndex: number,
    colIndex: number,
    column: ColumnDefinition,
    rowData: unknown,
  ): string[] => {
    return this.bindings.coreRef?.highlight?.computeCombinedCellClasses(
      rowIndex,
      colIndex,
      column,
      rowData,
    ) ?? [];
  };

  protected onCellDoubleClick(evt: CellDoubleClickEvent): void {
    this.bindings.coreRef?.input.handleCellDoubleClick(evt.rowIndex, evt.colIndex);
  }

  protected onPeekClose(): void {
    this.bindings.coreRef?.edit.stopPeek();
  }

  protected peekContext = computed(() => {
    const peek = this.vm.peekCell();
    if (peek === null) return null;
    const column = this.vm.effectiveColumns()[peek.col];
    if (!column) return null;
    const slot = [...this.vm.slots().values()].find((s) => s.rowIndex === peek.row);
    if (!slot) return null;
    return { peek, column, rowData: slot.rowData };
  });

  protected onEditValueChange(value: string): void {
    this.bindings.coreRef?.edit.updateValue(value, this.vm.editingCell()?.editId);
  }

  protected onEditCommit(): void {
    this.bindings.coreRef?.edit.commit(this.vm.editingCell()?.editId);
  }

  protected onEditCancel(): void {
    this.bindings.coreRef?.edit.cancel(this.vm.editingCell()?.editId);
  }

  protected onHeaderSort(evt: HeaderSortEvent): void {
    this.bindings.coreRef?.sortFilter.setSort(evt.colId, evt.direction, evt.addToExisting);
  }

  protected onHeaderPin(evt: { columnId: string; pinned: ColumnPin | null }): void {
    this.bindings.coreRef?.columns.setPinned(evt.columnId, evt.pinned);
  }

  protected onWheel(event: WheelEvent): void {
    const bodyEl = this.body?.scrollContainer?.nativeElement;
    if (!bodyEl) return;
    const dampened = this.bindings.input.wheel(event, this.wheelDampening());
    if (dampened) {
      event.preventDefault();
      if (this.bindings.touchScroll.scrollByWheel(dampened.dy) === false) bodyEl.scrollTop += dampened.dy;
      // Wheel deltaX is physical, unlike the inline-relative deltas core emits.
      if (dampened.dx !== 0) bodyEl.scrollLeft += dampened.dx;
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const editing = this.vm.editingCell();
    const result = this.bindings.input.keyDown(
      event,
      this.vm.activeCell(),
      editing === null ? null : { row: editing.row, col: editing.col },
      this.vm.filterPopup() !== null,
    );
    if (result.preventDefault) event.preventDefault();
    if (result.focusContainer) this.container.nativeElement.focus({ preventScroll: true });
    if (result.scrollToCell) this.bindings.scrollToCell(result.scrollToCell);
    if (result.openFilterCol !== undefined) this.openFilterFromKey(result.openFilterCol);
  }

  private openFilterFromKey(colIndex: number): void {
    openHeaderFilterFromKey(this.container.nativeElement, colIndex, (anchorEl) =>
      this.onHeaderFilterOpen({ colIndex, anchorEl }),
    );
  }

  protected onPaste(event: ClipboardEvent): void {
    const editing = this.vm.editingCell();
    const handled = this.bindings.input.pasteText(
      event.clipboardData?.getData('text/plain') ?? '',
      editing === null ? null : { row: editing.row, col: editing.col },
      this.vm.filterPopup() !== null,
    );
    if (handled) event.preventDefault();
  }

  protected onResizePointerDown(evt: ResizePointerDownEvent): void {
    if (this.bindings.input.resizePointerDown(evt.colIndex, evt.colWidth, evt.event)) {
      evt.event.preventDefault();
    }
  }

  protected onRowResizePointerDown(evt: RowResizePointerDownEvent): void {
    if (this.bindings.input.rowResizePointerDown(evt.rowIndex, evt.rowHeight, evt.event)) {
      evt.event.preventDefault();
    }
  }

  protected onResizeDoubleClick(target: ResizeTarget): void {
    this.bindings.input.resizeDoubleClick(target);
  }

  protected onFilterApply(event: { colId: string; filter: ColumnFilterModel | null }): void {
    this.bindings.coreRef?.sortFilter.setFilter(event.colId, event.filter);
    this.onFilterClose();
  }

  protected onFilterClose(): void {
    returnFocusFromFilter(this.container.nativeElement);
    this.bindings.coreRef?.sortFilter.closeFilterPopup();
    this.vm.filterPopup.set(null);
  }

  private onDocumentPointerMove = (event: PointerEvent): void => {
    if (this.bindings.input.documentPointerMove(event)) event.preventDefault();
  };

  private onDocumentPointerUp = (_event: PointerEvent): void => {
    const { wasRowDrag } = this.bindings.input.documentPointerUp();
    if (wasRowDrag) this.bindings.pendingRowDrag.releaseLocks();
  };
}
