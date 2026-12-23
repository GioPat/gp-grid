// packages/core/src/types/input.ts
// Framework-agnostic input types for InputHandler

import type { CellPosition, CellRange, RowId } from "./basic";
import type { RowRegion } from "./geometry";

// =============================================================================
// Event Data Types (framework-agnostic)
// =============================================================================

/** Framework-agnostic pointer/mouse event data */
export interface PointerEventData {
  /** X coordinate relative to viewport */
  clientX: number;
  /** Y coordinate relative to viewport */
  clientY: number;
  /** Mouse button (0 = left, 1 = middle, 2 = right) */
  button: number;
  /** Whether Shift key is pressed */
  shiftKey: boolean;
  /** Whether Ctrl key is pressed */
  ctrlKey: boolean;
  /** Whether Meta/Command key is pressed */
  metaKey: boolean;
  /** Pointer ID for setPointerCapture — only used by framework wrappers */
  pointerId?: number;
  /** Pointer type (mouse, touch, pen) — used to adapt drag behavior for touch */
  pointerType?: string;
}

/** Framework-agnostic keyboard event data */
export interface KeyEventData {
  /** Key value (e.g., 'Enter', 'ArrowUp', 'a') */
  key: string;
  /** Physical key (e.g., 'KeyO'); the header shortcuts match on it and stay off without it. */
  code?: string;
  /** Whether Shift key is pressed */
  shiftKey: boolean;
  /** Whether Ctrl key is pressed */
  ctrlKey: boolean;
  /** Whether Meta/Command key is pressed */
  metaKey: boolean;
  /** Whether Alt/Option is pressed; Alt+Arrow resizes or moves, Alt+Enter fits, Alt+O/L/P act on the header. */
  altKey?: boolean;
}

/** The edge handle a double-click acts on. */
export type ResizeTarget =
  | { axis: "column"; colIndex: number }
  | { axis: "row"; rowIndex: number };

/**
 * Container bounds and scroll position.
 *
 * Describes the client box (border and, in RTL, the left-hand scrollbar
 * excluded) with inline-start-relative scroll positions, so core input stays
 * direction-agnostic: `scrollLeft` is the offset from the inline-start edge,
 * which is the DOM value negated in RTL. Build it with the `readIsRtl`,
 * `toInlineX` and `toPhysicalX` helpers from the adapter kit.
 */
export interface ContainerBounds {
  /** Top of the client box, relative to the viewport */
  top: number;
  /** Left edge of the client box, relative to the viewport */
  left: number;
  /** Client box width */
  width: number;
  /** Client box height */
  height: number;
  /** Current scroll top position */
  scrollTop: number;
  /** Inline-start-relative scroll position (the DOM value, negated in RTL) */
  scrollLeft: number;
  /** Inline direction of the container; defaults to LTR */
  rtl?: boolean;
}

// =============================================================================
// Result Types (what framework should do)
// =============================================================================

/** Result from mouse/pointer input handlers */
export interface InputResult {
  /** Whether to call preventDefault() on the event */
  preventDefault: boolean;
  /** Whether to call stopPropagation() on the event */
  stopPropagation: boolean;
  /** Whether framework should focus the container element */
  focusContainer?: boolean;
  /** Type of drag operation to start (framework manages global listeners) */
  startDrag?:
    | "selection"
    | "fill"
    | "column-resize"
    | "row-resize"
    | "column-move"
    | "row-drag"
    | "row-drag-pending";
  /**
   * Whether the framework should track a pending cell tap (touch only).
   * Selection is deferred until the tap is confirmed on pointerup within
   * the tap slop, so scroll gestures never select a cell.
   */
  startTap?: boolean;
}

/** Result from keyboard input handler */
export interface KeyboardResult {
  /** Whether to call preventDefault() on the event */
  preventDefault: boolean;
  /** Cell to scroll into view (if navigation occurred) */
  scrollToCell?: CellPosition;
  /** The key closed the editor: the wrapper focuses the grid container before the input unmounts. */
  focusContainer?: boolean;
  /** Layout index of the column whose filter popup the wrapper opens and focuses. */
  openFilterCol?: number;
}

/** Result from drag move handler */
export interface DragMoveResult {
  /** Target row index */
  targetRow: number;
  /** Target column index */
  targetCol: number;
  /** Auto-scroll deltas (null if no auto-scroll needed) */
  autoScroll: { dx: number; dy: number } | null;
}

// =============================================================================
// Drag State (exposed for UI rendering)
// =============================================================================

/** Column resize drag state */
export interface ColumnResizeDragState {
  colIndex: number;
  initialWidth: number;
  currentWidth: number;
  /** Viewport-space x of the preview edge. */
  lineX: number;
}

/** Row resize drag state */
export interface RowResizeDragState {
  rowIndex: number;
  rowId: RowId;
  initialHeight: number;
  currentHeight: number;
  /** Viewport-space y of the preview edge; wrappers draw it below the header. */
  lineY: number;
  region: RowRegion;
}

/** Column move drag state */
export interface ColumnMoveDragState {
  sourceColIndex: number;
  currentX: number;
  currentY: number;
  dropTargetIndex: number | null;
  ghostWidth: number;
  ghostHeight: number;
  /** Viewport-space x of the drop indicator. */
  dropIndicatorX: number;
}

/** Row drag state */
export interface RowDragState {
  sourceRowIndex: number;
  /** Axis height of the dragged row; 0 when it has no bounds. */
  sourceRowHeight: number;
  currentX: number;
  currentY: number;
  dropTargetIndex: number | null;
  /**
   * Region the drop indicator renders in. A drop at the frozen boundary is
   * the last frozen row's bottom edge, inside the frozen container (C10).
   */
  dropIndicatorRegion: RowRegion;
  /** Pre-computed translateY for the drop indicator inside the rows wrapper */
  dropIndicatorY: number;
}

/** Current drag state for UI rendering */
export interface DragState {
  /** Whether any drag operation is active */
  isDragging: boolean;
  /** Type of active drag operation */
  dragType:
    | "selection"
    | "fill"
    | "column-resize"
    | "row-resize"
    | "column-move"
    | "row-drag"
    | null;
  /** Source range for fill operations */
  fillSourceRange: CellRange | null;
  /** Current fill target position */
  fillTarget: { row: number; col: number } | null;
  /** Column resize state (when dragType is "column-resize") */
  columnResize: ColumnResizeDragState | null;
  /** Row resize state (when dragType is "row-resize") */
  rowResize: RowResizeDragState | null;
  /** Column move state (when dragType is "column-move") */
  columnMove: ColumnMoveDragState | null;
  /** Row drag state (when dragType is "row-drag") */
  rowDrag: RowDragState | null;
}
