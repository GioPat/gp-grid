// packages/core/src/grid-core-managers.ts
// Manager construction for GridCore. Extracted from grid-core.ts to keep
// the orchestrator focused on public API and lifecycle — the factory owns
// the subsystem wiring (per-manager deps + instruction-forwarding).

import { SelectionManager } from "./selection";
import { FillManager } from "./fill";
import { SlotPoolManager } from "./slot-pool";
import { EditManager } from "./edit-manager";
import {
  HighlightManager,
  InstructionBatcher,
  ScrollVirtualizationManager,
  SortFilterManager,
  ViewportState,
} from "./managers";
import { RowDataManager } from "./managers/row-data-manager";
import type {
  RowLoadContext,
  RowPageBudgetInput,
} from "./managers/row-window-loader";
import { ViewSync } from "./grid-core-view-sync";
import type { GridGeometryService } from "./geometry/grid-geometry";
import type { FrozenRowsState } from "./geometry";
import type { HeaderBandLayout } from "./types/geometry";
import { isRootRtl, type GridCoreConfig } from "./grid-core-config";
import type { CellValue, ColumnDefinition, HierarchyChange } from "./types";
import { createRecordWrites, type RecordWrites } from "./grid-core-record-writes";
import { WriteHistory } from "./history/write-history";
import { ColumnAnnouncer } from "./grid-core-column-announcer";

export interface GridManagersDeps<TData> {
  batcher: InstructionBatcher;
  config: GridCoreConfig<TData>;
  // Columns are owned (and replaced) by GridCore.
  getColumns: () => ColumnDefinition[];
  /** Built after the managers; only read once construction has finished. */
  getGeometry: () => GridGeometryService;
  /** C9 baseline: the core's first frozen-rows resolution. */
  getFrozenRowsBaseline: () => FrozenRowsState;
  /** D8 header bands; bound lazily to the header controller. */
  getHeaderBands: () => HeaderBandLayout;
  /** Bounded keep-alive for the edited column (B7). */
  retainEditColumn: (columnId: string | null) => void;
  /**
   * A row window arrived from a fire-and-forget load (scroll-triggered), so
   * nobody is awaiting it: the view must be synced from here. Bound lazily to
   * the row-heights controller, which may place heights on arrival.
   */
  onRowsLoaded: (totalRowsChanged: boolean) => void;
  /** The view-rows applier; it reads controllers built after the managers, so it is called lazily. */
  applyViewRowsChange: (change: () => boolean) => boolean;
  /** PRD 009 D4; bound lazily to the row-groups controller. */
  onHierarchyChange: (change: HierarchyChange) => void;
  /** The full reload, for a by-id write whose record has no view row (PRD 013 D3). */
  reload: () => Promise<void>;
}

export interface GridManagers<TData> {
  rowData: RowDataManager<TData>;
  selection: SelectionManager;
  highlight: HighlightManager<TData> | null;
  fill: FillManager;
  scrollVirtualization: ScrollVirtualizationManager;
  viewport: ViewportState;
  slotPool: SlotPoolManager;
  editManager: EditManager;
  sortFilter: SortFilterManager<TData>;
  view: ViewSync<TData>;
  recordWrites: RecordWrites;
  history: WriteHistory | null;
  announcer: ColumnAnnouncer;
}

export const buildGridManagers = <TData>(
  deps: GridManagersDeps<TData>,
): GridManagers<TData> => {
  const { batcher, config, getColumns } = deps;
  const getRowGeometry = () => deps.getGeometry().getRowGeometry();
  const getHeaderHeight = (): number => deps.getHeaderBands().totalHeight;

  // Managers cross-reference each other through lazy arrow-fn getters.
  // Forward-declare the late ones so callbacks resolve at call time, not at
  // construction; none of them run before buildGridManagers returns.
  let viewport!: ViewportState;
  let rowData!: RowDataManager<TData>;
  const getTotalRows = (): number => rowData.getTotalRows();
  const getCachedRows = (): Map<number, TData> => rowData.getCachedRows();
  const getCellValue = (row: number, col: number): CellValue =>
    rowData.getCellValue(row, col);

  // Viewport first: the scroll mapping and every later manager read it.
  viewport = new ViewportState();

  const slotPool = new SlotPoolManager({
    getRowWindow: () => getRowGeometry().getWindow(),
    getRowCount: getTotalRows,
    getRowRegions: () => deps.getGeometry().getRowRegions(),
    // Region-aware rows space: frozen rows keep their content offset (C4).
    getRowOffset: (rowIndex) => getRowGeometry().getRowRegionPosition(rowIndex),
    getRowSize: (rowIndex) => getRowGeometry().syncAxis().getSize(rowIndex),
    getRowData: (rowIndex) => rowData.getRowData(rowIndex),
    getRow: (rowIndex) => rowData.getHierarchyRow(rowIndex),
    isRowAvailable: (rowIndex) => rowData.hasRow(rowIndex),
    isHierarchical: () => rowData.getHierarchy() !== null,
  });
  slotPool.onBatchInstruction((instructions) => batcher.emitBatch(instructions));

  const history = config.history === null ? null : new WriteHistory(config.history.maxEntries);
  const recordWrites = createRecordWrites<TData>({
    getRowData: () => rowData,
    getColumns,
    applyViewRowsChange: (change) => deps.applyViewRowsChange(change),
    refreshSlots: () => slotPool.refreshAllSlots(),
    reload: () => deps.reload(),
    recordEntry: history === null ? undefined : (entry) => history.record(entry),
    onWriteRejected: config.onWriteRejected,
    onWriteCommitted: config.onWriteCommitted,
  });
  const writes = {
    setCellValue: recordWrites.setCellValue,
    isWritable: () => rowData.isWritable(),
    runWrites: recordWrites.run,
    onWriteRejected: recordWrites.reject,
  };

  const scrollVirtualization = new ScrollVirtualizationManager({
    getHeaderHeight,
    getViewportHeight: () => viewport.getViewportHeight(),
    getAxis: () => getRowGeometry().syncAxis(),
  });

  // selection.onInstruction closes over `highlight`, populated below.
  let highlight: HighlightManager<TData> | null = null;

  const selection = new SelectionManager({
    getRowCount: getTotalRows,
    getColumnCount: () => getColumns().length,
    isColumnDisplayed: (col) => getColumns()[col]?.hidden !== true,
    getCellValue,
    getRowData: (row) => rowData.getRowData(row),
    getColumn: (col) => getColumns()[col],
    ...writes,
    onWriteSkipped: recordWrites.skip,
  });
  selection.onInstruction((instruction) => {
    batcher.emit(instruction);
    highlight?.onSelectionChange();
  });

  if (config.highlighting) {
    highlight = new HighlightManager<TData>(
      {
        getActiveCell: () => selection.getActiveCell(),
        getSelectionRange: () => selection.getSelectionRange(),
        getColumn: (colIndex) => getColumns()[colIndex],
      },
      config.highlighting,
    );
    highlight.onInstruction((instruction) => batcher.emit(instruction));
  }

  const fill = new FillManager({
    getRowCount: getTotalRows,
    getColumnCount: () => getColumns().length,
    getCellValue,
    getColumn: (col) => getColumns()[col],
    ...writes,
  });
  fill.onInstruction((instruction) => batcher.emit(instruction));

  const editManager = new EditManager({
    getColumn: (col) => getColumns()[col],
    getCellValue,
    ...writes,
    isRowWritable: (row) => rowData.isRowWritable(row),
    onCommit: (row) => slotPool.updateSlot(row),
    getSlotGeneration: (row) => slotPool.getSlotGeneration(row),
    getRowId: (row) => rowData.getRowId(row),
    // The edited column stays mounted while the editor is open, so a window
    // move cannot unmount it mid-edit.
    onEditStart: (columnId) => deps.retainEditColumn(columnId),
    onEditEnd: () => deps.retainEditColumn(null),
  });
  editManager.onInstruction((instruction) => batcher.emit(instruction));

  const announcer = new ColumnAnnouncer({
    batcher,
    labels: config.labels,
    getColumns,
    getRevision: () => deps.getGeometry().revision,
    isRtl: () => isRootRtl(config),
  });

  const sortFilter = new SortFilterManager<TData>({
    getColumns,
    isSortingEnabled: () => config.sortingEnabled,
    getCachedRows,
    getRowAccess: () => rowData.getRowAccess(),
    isLoading: () => rowData.isLoading(),
    onSortFilterChange: async () => {
      // Size the first request from the view the reset is about to show, not
      // from the scroll position the user left behind.
      viewport.resetScrollTop();
      await rowData.loadInitial();
      batcher.start();
      try {
        batcher.emit({ type: "SCROLL_TO", scrollTop: 0 });
        view.reconcileAfterLoad();
      } finally {
        batcher.flush();
      }
    },
    onDataRefreshed: () => {
      // Handled in onSortFilterChange via batcher.start/flush
      // so all UI updates arrive as a single atomic batch.
    },
    onSortChanged: (colId, sortModel) => announcer.sortChanged(colId, sortModel),
    onFilterChanged: (colId, active) => announcer.filterChanged(colId, active),
  });
  sortFilter.onInstruction((instruction) => batcher.emit(instruction));

  const view = new ViewSync<TData>({
    batcher,
    scrollVirtualization,
    slotPool,
    viewport,
    sortFilter,
    highlight,
    overscan: config.overscan,
    getColumns,
    getGeometry: deps.getGeometry,
    getTotalRows,
    labels: config.labels,
    getFrozenRowsBaseline: deps.getFrozenRowsBaseline,
    onFrozenRowsChanged: config.onFrozenRowsChanged,
    getHeaderBands: deps.getHeaderBands,
    requestHierarchyRows: () => rowData.requestHierarchyRows(),
  });

  // C8 paging context. The budget input deliberately reads no region layout:
  // `row-geometry` resolves the layout lazily and calls `admitsPrefix` inside
  // that resolution, so a region read here would recurse.
  const getPageBudgetInput = (): RowPageBudgetInput => {
    const geometry = getRowGeometry();
    const mapper = geometry.getMapper();
    return {
      axis: geometry.syncAxis(),
      viewportHeight: viewport.getViewportHeight(),
      scrollTop: mapper.getLogicalScrollTop(),
      maxScrollTop: mapper.getMaxLogicalScrollTop(),
    };
  };
  const getLoadContext = (): RowLoadContext => ({
    ...getPageBudgetInput(),
    visibleWindow: getRowGeometry().getVisibleWindow(),
    overscanWindow: getRowGeometry().getWindow(),
    regions: deps.getGeometry().getRowRegions(),
  });

  rowData = new RowDataManager<TData>({
    dataSource: config.dataSource,
    rowLoading: config.rowLoading,
    batcher,
    getColumns,
    getSortModel: () => sortFilter.getSortModel(),
    getFilterModel: () => sortFilter.getFilterModel(),
    getRowWindow: () => getRowGeometry().getWindow(),
    getVisibleRowWindow: () => getRowGeometry().getVisibleWindow(),
    getBootstrapRowCount: () => getRowGeometry().getBootstrapRowCount(),
    getPageBudgetInput,
    getLoadContext,
    onCellValueChanged: config.onCellValueChanged,
    onWriteRejected: recordWrites.reject,
    getRowId: config.getRowId,
    rowGrouping: config.rowGrouping,
    onRowGroupingRejected: config.onRowGroupingRejected,
    onHierarchyChange: (change) => deps.onHierarchyChange(change),
    onRowsLoaded: (totalRowsChanged) => deps.onRowsLoaded(totalRowsChanged),
  });

  return {
    rowData,
    history,
    selection,
    highlight,
    fill,
    scrollVirtualization,
    viewport,
    slotPool,
    editManager,
    sortFilter,
    view,
    recordWrites,
    announcer,
  };
};
