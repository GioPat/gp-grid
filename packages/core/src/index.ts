// @gp-grid/core/src/index.ts

// =============================================================================
// New Architecture Exports
// =============================================================================

/** Grid Core orchestrator */
export { GridCore } from "./grid-core";
export type { GridRowsApi } from "./grid-core-rows";
export type { GridCellsApi } from "./grid-core-cells";
export type { GridHistoryApi } from "./grid-core-history";
export type { GridEditApi } from "./grid-core-edit";
export type { GridColumnsApi } from "./grid-core-column-api";
export type { GridHeaderApi } from "./grid-core-header";
export type { GridFrozenRowsApi } from "./grid-core-frozen-rows";
export type { GridRowHeightsApi } from "./grid-core-row-heights";
export type { GridRowDragApi } from "./grid-core-row-drag";
export type { GridRowGroupsApi } from "./grid-core-row-groups";
export type { GridViewportApi, ScrollMotionHandle } from "./grid-core-viewport";

/** Input handler (wired by the framework wrappers) */
export { InputHandler } from "./input-handler";
export { TransactionManager } from "./managers";
export { DEFAULT_ICON_VIEW_BOX, defaultGridIcons, defaultPinIcon, resolveGridIcons } from "./icons";
export type { GridIcon, GridIcons } from "./icons";

/** Data sources */
export {
  createClientDataSource,
  createServerDataSource,
  createDataSourceFromArray,
  createMutableClientDataSource,
  createColumnarDataSource,
  isMutableDataSource,
} from "./data-source";
export { isColumnarDataSource, isHierarchicalRowAccess } from "./types";

/** Local row grouping engine (PRD 008) */
export { createRowGrouping } from "./row-grouping";

/** Server grouping source (PRD 009) */
export { createServerGroupingSource } from "./server-grouping";
export type { ServerGroupingConfig, ServerGroupingSource } from "./server-grouping";

/** Group ids over named-tag paths (PRD 009) */
export { encodeGroupId, decodeGroupId } from "./hierarchy/group-path";
export type {
  ColumnarField,
  ColumnarDataSourceOptions,
  ColumnarAccess,
  ColumnarDataSource,
  RowAccess,
} from "./types";

/** Pivot (PRD 012) */
export { createPivotSource } from "./pivot";
export { buildPivotSchema } from "./hierarchy/pivot-schema";
export {
  PIVOT_LABEL_COLUMN_ID,
  encodePivotColumnId,
  decodePivotColumnId,
  encodePivotGroupId,
} from "./hierarchy/pivot-ids";

/** Transaction system */
export { IndexedDataStore } from "./indexed-data-store/index";

/** Data source types */
export type {
  MutableDataSource,
  MutableClientDataSourceOptions,
  DataChangeListener,
  ServerDataSourceOptions,
} from "./data-source";
export type { IndexedDataStoreOptions } from "./indexed-data-store/index";

/** Filtering utilities (from indexed-data-store) */
export {
  evaluateTextCondition,
  evaluateNumberCondition,
  evaluateDateCondition,
  evaluateColumnFilter,
  rowPassesFilter,
} from "./indexed-data-store/index";
export {
  isLegacyColumnFilterModel,
  normalizeColumnFilterModel,
} from "./filtering/normalize";

/** Values-mode filter popup helpers (raw values grouped under display labels) */
export {
  groupDistinctValues,
  labelsForSelectedValues,
  rawValuesForLabels,
  isBlankCellValue,
} from "./filtering/distinct-entries";
export type { DistinctValueEntry } from "./filtering/distinct-entries";
export {
  getDateFilterInputType,
  formatDateFilterInput,
} from "./filtering/date-values";
export type { DateFilterInputType } from "./filtering/date-values";

/** Field helpers (from indexed-data-store) */
export { getFieldValue, setFieldValue } from "./indexed-data-store/index";
export type {
  Transaction,
  TransactionChange,
  TransactionResult,
  TransactionManagerOptions,
} from "./managers";

/** Parallel (worker) sorting configuration accepted by the data sources */
export type { ParallelSortOptions } from "./sorting";

/** Types */
export type {
  CellDataType,
  CellValue,
  RowId,
  SortDirection,
  SortModel,

  /** Filter types */
  FilterModel,
  ColumnFilterModel,
  LegacyColumnFilterModel,
  ColumnFilterInput,
  FilterCondition,
  LegacyFilterCondition,
  FilterConditionGroup,
  TextFilterCondition,
  NumberFilterCondition,
  DateFilterCondition,
  TextFilterOperator,
  NumberFilterOperator,
  DateFilterOperator,
  FilterCombination,

  /** Column definition */
  ColumnDefinition,
  ColumnState,
  ColumnStateUpdate,
  ColumnStateSnapshot,

  /** Nested column groups, schema results and header fragments (PRD 007) */
  ColumnGroupDefinition,
  ColumnGroupChild,
  ColumnGroupLimits,
  ColumnSchemaErrorCode,
  ColumnSchemaErrorSource,
  ColumnSchemaError,
  ColumnSchemaResult,
  HeaderRun,
  HeaderFragment,
  HeaderFragments,

  /** View row identity */
  ViewRow,

  /** Hierarchical rows and row grouping (PRD 008) */
  HierarchyRecordRow,
  HierarchyGroupRow,
  HierarchyTotalRow,
  HierarchyRow,
  HierarchyRowKind,
  HierarchyRecordChange,
  HierarchyChange,
  HierarchicalRowAccess,
  RowGroupResult,
  RowGrouping,
  RowGroupingConfig,
  RowGroupDimension,
  RowGroupMeasure,
  RowGroupAggregator,
  RowGroupBuiltInAggregate,
  RowGroupingState,
  RowGroupingRejection,
  RowGroupingResult,
  RowGroupToggledEvent,

  /** Server grouping service (PRD 009) */
  GroupPathStep,
  ServerGroupingSpec,
  ServerGroupChildrenRequest,
  ServerGroupNode,
  ServerGroupChildrenResponse,
  ServerLeavesRequest,
  ServerLeavesResponse,
  ServerGroupingService,

  /** Pivot (PRD 012) */
  PivotMeasure,
  PivotSchema,
  PivotSchemaOptions,
  PivotConfig,
  PivotSource,

  /** Interaction events */
  ColumnResizedEvent,
  ColumnMovedEvent,
  ColumnPinnedEvent,
  RowDragEndEvent,
  RowResizedEvent,

  /** One-shot measurement and fit results (PRD 007) */
  MeasurementHost,
  RowMeasurement,
  ColumnMeasurement,
  FitStatus,
  FitClamp,
  RowFitEntry,
  RowFitSkip,
  RowFitResult,
  ColumnFitEntry,
  ColumnFitSkip,
  ColumnFitResult,

  /** Cell Position coordinates: row and column, zero-based indices */
  CellPosition,
  /** Cell range: start and end row and column, zero-based indices */
  CellRange,

  /** Selection state */
  SelectionState,
  EditState,
  FillHandleState,
  CellValueChangedEvent,
  CellWriteRejectedEvent,
  WriteRejectionOperation,
  WriteRejectionReason,
  WriteOperation,
  WriteChange,
  WriteCommittedEvent,
  SlotState,
  /** Application-set row height by identity (PRD 006) */
  RowHeightUpdate,

  /** DataSource */
  DataSource,
  DataSourceRequest,
  DataSourceResponse,
  DataSourceRange,
  DataSourceLoadMode,

  // Instructions
  GridInstruction,
  CreateSlotInstruction,
  DestroySlotInstruction,
  AssignSlotInstruction,
  MoveSlotInstruction,
  SetActiveCellInstruction,
  SetSelectionRangeInstruction,
  StartEditInstruction,
  StopEditInstruction,
  CommitEditInstruction,
  StartPeekInstruction,
  StopPeekInstruction,
  SetContentSizeInstruction,
  UpdateHeaderInstruction,
  RemoveHeadersInstruction,
  StartFillInstruction,
  UpdateFillInstruction,
  CommitFillInstruction,
  CancelFillInstruction,
  OpenFilterPopupInstruction,
  CloseFilterPopupInstruction,
  DataLoadingInstruction,
  DataLoadedInstruction,
  DataErrorInstruction,
  ColumnsChangedInstruction,
  SetRowRegionsInstruction,
  SetHeaderBandsInstruction,
  SetAnnouncementInstruction,

  /** Options */
  GridCoreOptions,
  HistoryOptions,
  AutoFitOptions,
  FreezeRowsOptions,
  RowLoadingOptions,
  RowLoadingMode,
  RowCacheOptions,
  RowCacheEviction,

  // Renderer params (for adapters)
  CellRendererParams,
  GroupLabelRendererParams,
  EditRendererParams,
  HeaderRendererParams,
  HeaderControlOptions,
  HeaderControls,
  FilterRendererParams,
  FilterClearParams,
  FilterRendererDefinition,
  ColumnGroupHeaderParams,

  // Listener types
  InstructionListener,
  BatchInstructionListener,

  // Highlighting types
  HighlightContext,
  HighlightingOptions,
  SetHoverPositionInstruction,
} from "./types";

/** Direction type from selection */
export type { Direction } from "./selection";

/** Geometry query surface */
export type {
  ColumnLayoutMode,
  ColumnLayoutSnapshot,
  ColumnPin,
  ColumnRegion,
  ColumnRegionLayout,
  ColumnWindowSnapshot,
  DisplayedColumn,
  ResolvedColumn,
  HeaderBandLayout,
  GeometrySpace,
  AxisBounds,
  CellBounds,
  ViewportPoint,
  GridHit,
  ScrollTarget,
  RowScrollEdges,
  ContentSize,
  GridGeometry,
  RowRegion,
  FrozenRowsState,
  RowRegionLayout,
} from "./types/geometry";

/** Input handler types */
export type {
  PointerEventData,
  KeyEventData,
  ContainerBounds,
  InputResult,
  KeyboardResult,
  DragMoveResult,
  DragState,
  ColumnResizeDragState,
  ColumnMoveDragState,
  RowDragState,
  RowResizeDragState,
  ResizeTarget,
} from "./types/input";

// =============================================================================
// Shared UI Utilities (for framework wrappers)
// =============================================================================

/** Positioning utilities (standalone known-width lists) */
export {
  calculateColumnPositions,
  getTotalWidth,
  findColumnAtX,
} from "./utils/positioning";

/** Class name utilities */
export {
  isCellSelected,
  isCellActive,
  isRowVisible,
  isCellEditing,
  isCellInFillPreview,
  buildCellClasses,
} from "./utils/classNames";

/** UI State types (shared between framework wrappers) */
export type {
  SlotData,
  HeaderData,
  FilterPopupState,
  GridState,
  GridAnnouncement,
  InitialStateArgs,
} from "./types/ui-state";

export { createInitialState } from "./types/ui-state";

/** State reducer (shared instruction handler for framework wrappers) */
export { applyInstruction } from "./state-reducer";

/** Scroll helpers */
export { scrollCellIntoView } from "./utils/scroll-helpers";

/** Format helpers */
export { formatCellValue } from "./utils/format-helpers";

/** Fill handle helpers */
export { calculateFillHandlePosition } from "./utils/fill-helpers";
export type {
  CalculateFillHandlePositionParams,
  FillHandlePosition,
} from "./utils/fill-helpers";

/** Popup positioning helpers */
export { calculateFilterPopupPosition } from "./utils/popup-position";
export type { PopupPosition } from "./utils/popup-position";

/** Peek overlay Ctrl/Cmd+A scoping helper. */
export { bindPeekSelectAll } from "./utils/peek-select-all";

/** Returns the keyboard focus to the grid container after an editor closes. */
export { focusGridContainer } from "./utils/focus-container";

/** Header band placement, escaped DOM ids and ARIA associations (PRD 007 D9). */
export {
  escapeDomIdPart,
  fragmentHeaderBox,
  fragmentHeaderId,
  leafHeaderBox,
  leafHeaderId,
  resolveHeaderAssociations,
} from "./header-layout";
export type {
  HeaderAssociationInput,
  HeaderAssociations,
  HeaderBox,
} from "./header-layout";

/** Header control cycle, names and `columnheader` sort state shared by the wrappers. */
export {
  headerFilterLabel,
  headerSortDescriptionId,
  joinIdRefs,
  nextHeaderPin,
  nextHeaderPinLabel,
  resolveHeaderSortA11y,
} from "./header-controls";
export type { HeaderSortA11y, HeaderSortState } from "./header-controls";

/** Group definitions by id before a core exists (PRD 007 D9). */
export { createColumnGroupLookup } from "./column-groups/group-lookup";
export type { ColumnGroupLookup } from "./column-groups/group-lookup";

/** Group label column, text and markup (PRD 008) */
export { resolveGroupLabelColumnId, formatGroupLabel, isEmptyGroupCell } from "./row-group-layout";
export {
  hierarchyRowAttributes,
  groupCellOf,
  groupToggleClassName,
  groupLabelParams,
  GROUP_DEPTH_PROPERTY,
} from "./row-group-cells";
export type { HierarchyRowAttributes, GroupCell, GroupCellInput } from "./row-group-cells";

/** Localization: shared label model and helpers */
export {
  defaultGridLabels,
  resolveGridLabels,
  formatLabel,
  getTextOperatorOptions,
  getNumberOperatorOptions,
  getDateOperatorOptions,
} from "./i18n";
export type {
  GridLabels,
  GridLabelOverrides,
  GridRowGroupLabels,
  GridAnnouncementLabels,
  GridFilterOperatorLabels,
  GridColumnSchemaErrorLabels,
  FilterOperatorOption,
} from "./i18n";

/**
 * Framework-adapter kit. Reactivity-agnostic primitives shared by the
 * react/vue/angular wrappers so pointer-event serialization, batch state
 * fan-out, the auto-scroll loop, and the pending row-drag FSM live in one
 * place instead of being duplicated per framework.
 */
export {
  toPointerEventData,
  readIsRtl,
  toInlineX,
  toPhysicalX,
  inlineOffset,
  readContainerBounds,
  fixedLeftForInline,
  readFixedOrigin,
  normalizeHorizontalKey,
  AutoScrollDriver,
  PendingRowDragController,
  PendingCellTapController,
  TouchScrollController,
  applyBatchInstructions,
  PendingScrollLatch,
  DataSourceOwner,
  InputEventAdapter,
  createDomMeasurementHost,
  openHeaderFilter,
  openHeaderFilterFromKey,
  returnFocusFromFilter,
} from "./adapter";
export type {
  PendingRowDragDeps,
  PendingCellTapDeps,
  TouchScrollDeps,
  BatchChangeSetters,
  PendingScroll,
  InputEventAdapterDeps,
  CellPointerAction,
  FillPointerAction,
  DragEndResult,
  FixedOrigin,
} from "./adapter";

/** Shared pointer-interaction thresholds and the group expander's pointer down */
export { TAP_SLOP_PX, ROW_DRAG_HOLD_MS, groupTogglePointerDown } from "./input";
export type { GroupTogglePointerEvent } from "./input";

/** Stylesheet as a string (same rules as dist/styles.css) */
export { gridStyles } from "./styles/grid-styles";
