// packages/react/src/hooks/useInputHandler.ts

import { useRef, useEffect, useCallback, useState } from "react";
import type {
  GridCore,
  CellPosition,
  CellRange,
  PointerEventData,
  ContainerBounds,
  DragState,
  InputResult,
  ResizeTarget,
} from "@gp-grid/core";
import {
  scrollCellIntoView,
  readContainerBounds,
  readIsRtl,
  normalizeHorizontalKey,
  toPhysicalX,
  PendingCellTapController,
  TAP_SLOP_PX,
  ROW_DRAG_HOLD_MS,
} from "@gp-grid/core";

// =============================================================================
// Types
// =============================================================================

export interface UseInputHandlerOptions {
  activeCell: CellPosition | null;
  selectionRange: CellRange | null;
  editingCell: { row: number; col: number } | null;
  filterPopupOpen: boolean;
  /** Cancel an active synthetic fling before a programmatic scroll target. */
  onBeforeProgrammaticScroll?: () => void;
  /** Apply a dampened wheel delta keeping its fraction; false writes it directly. */
  scrollByWheel?: (domDy: number) => boolean;
  /** Open and focus the filter popup a shortcut asked for. */
  onOpenFilter: (colIndex: number) => void;
}

export interface UseInputHandlerResult {
  // Event handlers
  handleCellMouseDown: (rowIndex: number, colIndex: number, e: React.PointerEvent) => void;
  handleCellDoubleClick: (rowIndex: number, colIndex: number) => void;
  handleFillHandleMouseDown: (e: React.PointerEvent) => void;
  handleHeaderClick: (colIndex: number, e: React.MouseEvent) => void;
  handleHeaderMouseDown: (colIndex: number, colWidth: number, colHeight: number, e: React.PointerEvent) => void;
  handleHeaderResizeMouseDown: (colIndex: number, colWidth: number, e: React.PointerEvent) => void;
  handleRowResizeMouseDown: (rowIndex: number, rowHeight: number, e: React.PointerEvent) => void;
  handleResizeDoubleClick: (target: ResizeTarget) => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  handlePaste: (e: React.ClipboardEvent) => void;
  handleWheel: (e: React.WheelEvent, wheelDampening: number) => void;
  // Drag state for UI rendering
  dragState: DragState;
}

// =============================================================================
// Constants
// =============================================================================

const AUTO_SCROLL_INTERVAL = 16; // ~60fps

// =============================================================================
// Hook
// =============================================================================

/**
 * Hook for managing all input handling using core's InputHandler
 */
export function useInputHandler<TData>(
  coreRef: React.RefObject<GridCore<TData> | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  columns: { colId?: string; field: string }[],
  options: UseInputHandlerOptions
): UseInputHandlerResult {
  const {
    activeCell,
    selectionRange,
    editingCell,
    filterPopupOpen,
    onBeforeProgrammaticScroll,
    scrollByWheel,
    onOpenFilter,
  } = options;

  // Auto-scroll interval ref
  const autoScrollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Store last mouse event for re-processing during auto-scroll
  const lastMouseEventRef = useRef<PointerEventData | null>(null);
  // Pending row drag timer (touch long-press)
  const rowDragTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Pending row drag capture info (for setPointerCapture on confirmation)
  const rowDragCaptureRef = useRef<{ pointerId: number; target: Element } | null>(null);
  // Scroll-lock: saved container overflow so we can restore it after row drag ends
  const savedContainerOverflowRef = useRef<string | null>(null);
  // Touchmove blocker — stable ref so addEventListener/removeEventListener use the same reference
  const blockTouchMove = useCallback((e: TouchEvent): void => { e.preventDefault(); }, []);
  // Tap confirmation controller (touch): selection is deferred until the
  // finger lifts within the tap slop, so scroll gestures never select.
  const tapControllerRef = useRef<PendingCellTapController<TData> | null>(null);
  const getTapController = useCallback((): PendingCellTapController<TData> => {
    tapControllerRef.current ??= new PendingCellTapController<TData>({
      getCore: () => coreRef.current,
      isBrowser: true,
      onTapConfirmed: () => containerRef.current?.focus(),
    });
    return tapControllerRef.current;
  }, [coreRef, containerRef]);

  // Drag state for UI (mirrors core's InputHandler state)
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    dragType: null,
    fillSourceRange: null,
    fillTarget: null,
    columnResize: null,
    rowResize: null,
    columnMove: null,
    rowDrag: null,
  });

  // Get container bounds (client box, inline-relative scroll)
  const getContainerBounds = useCallback((): ContainerBounds | null => {
    const container = containerRef.current;
    if (container === null) return null;
    return readContainerBounds(container);
  }, [containerRef]);

  // Auto-scroll helpers. Horizontal deltas are inline-relative, so the
  // direction is sampled once when the loop starts.
  const startAutoScroll = useCallback((dx: number, dy: number) => {
    if (autoScrollRef.current) {
      clearInterval(autoScrollRef.current);
    }
    const rtl = readIsRtl(containerRef.current);
    autoScrollRef.current = setInterval(() => {
      const container = containerRef.current;
      const core = coreRef.current;
      if (container) {
        container.scrollTop += dy;
        container.scrollLeft += toPhysicalX(dx, rtl);

        // Re-process drag move with last known mouse position so the
        // drop target stays in sync as the grid scrolls
        const lastEvent = lastMouseEventRef.current;
        if (lastEvent && core?.input) {
          const bounds = getContainerBounds();
          if (bounds) {
            core.input.handleDragMove(lastEvent, bounds);
            setDragState(core.input.getDragState());
          }
        }
      }
    }, AUTO_SCROLL_INTERVAL);
  }, [containerRef, coreRef, getContainerBounds]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRef.current) {
      clearInterval(autoScrollRef.current);
      autoScrollRef.current = null;
    }
  }, []);

  // Convert pointer event to PointerEventData
  const toPointerEventData = (e: React.PointerEvent | PointerEvent): PointerEventData => ({
    clientX: e.clientX,
    clientY: e.clientY,
    button: e.button,
    shiftKey: e.shiftKey,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
  });

  // ===========================================================================
  // Global Drag Listeners
  // ===========================================================================

  const startGlobalDragListeners = useCallback(() => {
    const handlePointerMove = (e: PointerEvent) => {
      // Prevent browser scroll/pan during any active drag
      e.preventDefault();

      const core = coreRef.current;
      const bounds = getContainerBounds();
      if (!core?.input || !bounds) return;

      const eventData = toPointerEventData(e);
      lastMouseEventRef.current = eventData;
      const result = core.input.handleDragMove(eventData, bounds);
      if (result) {
        if (result.autoScroll) {
          startAutoScroll(result.autoScroll.dx, result.autoScroll.dy);
        } else {
          stopAutoScroll();
        }
        // Update UI drag state
        setDragState(core.input.getDragState());
      }
    };

    const handlePointerUp = () => {
      const core = coreRef.current;
      if (core?.input) {
        core.input.handleDragEnd();
        setDragState(core.input.getDragState());
      }
      lastMouseEventRef.current = null;
      stopAutoScroll();
      // Restore scroll locks after row drag ends
      document.removeEventListener("touchmove", blockTouchMove);
      if (savedContainerOverflowRef.current !== null && containerRef.current) {
        containerRef.current.style.overflow = savedContainerOverflowRef.current;
        savedContainerOverflowRef.current = null;
      }
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
    };

    // { passive: false } is required so that preventDefault() works in handlePointerMove
    document.addEventListener("pointermove", handlePointerMove, { passive: false });
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);
  }, [coreRef, getContainerBounds, startAutoScroll, stopAutoScroll]);

  // ===========================================================================
  // Event Handlers
  // ===========================================================================

  const cancelPendingRowDrag = useCallback(() => {
    if (rowDragTimerRef.current !== null) {
      clearTimeout(rowDragTimerRef.current);
      rowDragTimerRef.current = null;
      coreRef.current?.input?.cancelPendingRowDrag();
    }
    rowDragCaptureRef.current = null;
  }, [coreRef]);

  const handleCellMouseDown = useCallback(
    (rowIndex: number, colIndex: number, e: React.PointerEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;

      const result = core.input.handleCellMouseDown(
        rowIndex,
        colIndex,
        toPointerEventData(e)
      );

      if (result.focusContainer) {
        containerRef.current?.focus();
      }
      if (result.startTap) {
        getTapController().start(e.nativeEvent);
      }
      if (result.startDrag === "selection") {
        core.input.startSelectionDrag();
        setDragState(core.input.getDragState());
        startGlobalDragListeners();
      } else if (result.startDrag === "row-drag") {
        setDragState(core.input.getDragState());
        startGlobalDragListeners();
      } else if (result.startDrag === "row-drag-pending") {
        // Touch long-press: wait 300ms before activating row drag.
        // If the pointer moves (scroll), the pointermove handler cancels the timer.
        cancelPendingRowDrag();

        // Store capture info so we can setPointerCapture on confirmation
        rowDragCaptureRef.current = {
          pointerId: e.pointerId,
          target: e.currentTarget as Element,
        };

        const startX = e.clientX;
        const startY = e.clientY;

        // handlePendingMove and handlePendingUp call cleanup, which is declared
        // below. cleanup is initialized before these listeners ever fire.
        const handlePendingMove = (moveE: PointerEvent) => {
          const dx = moveE.clientX - startX;
          const dy = moveE.clientY - startY;
          // Allow jitter up to the tap slop — touch screens naturally move
          // slightly during a hold. Only cancel if the finger clearly moved
          // to scroll.
          if (Math.abs(dx) > TAP_SLOP_PX || Math.abs(dy) > TAP_SLOP_PX) {
            cancelPendingRowDrag();
            cleanup();
          }
        };
        const handlePendingUp = () => {
          cancelPendingRowDrag();
          cleanup();
        };
        const cleanup = () => {
          document.removeEventListener("pointermove", handlePendingMove);
          document.removeEventListener("pointerup", handlePendingUp);
          document.removeEventListener("pointercancel", handlePendingUp);
        };

        document.addEventListener("pointermove", handlePendingMove);
        document.addEventListener("pointerup", handlePendingUp, { once: true });
        document.addEventListener("pointercancel", handlePendingUp, { once: true });

        rowDragTimerRef.current = setTimeout(() => {
          rowDragTimerRef.current = null;
          cleanup();

          const capture = rowDragCaptureRef.current;
          rowDragCaptureRef.current = null;

          if (core.input.confirmPendingRowDrag()) {
            // Lock both container and body so neither can momentum-scroll
            // while the row drag is active
            if (containerRef.current) {
              savedContainerOverflowRef.current = containerRef.current.style.overflow;
              containerRef.current.style.overflow = "hidden";
            }
            // Also block touchmove at document level — on iOS this stops
            // any in-flight scroll gesture that started during the hold window
            document.addEventListener("touchmove", blockTouchMove, { passive: false });
            // Capture the pointer so the browser stops scrolling and routes
            // all future pointer events through our drag handler
            if (capture) {
              try {
                capture.target.setPointerCapture(capture.pointerId);
              } catch (_) {
                // Pointer may have already been released
              }
            }
            setDragState(core.input.getDragState());
            startGlobalDragListeners();
          }
        }, ROW_DRAG_HOLD_MS);
      }
    },
    [coreRef, containerRef, startGlobalDragListeners, cancelPendingRowDrag, getTapController]
  );

  const handleCellDoubleClick = useCallback(
    (rowIndex: number, colIndex: number) => {
      const core = coreRef.current;
      if (!core?.input) return;
      core.input.handleCellDoubleClick(rowIndex, colIndex);
    },
    [coreRef]
  );

  const handleFillHandleMouseDown = useCallback(
    (e: React.PointerEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;

      const result = core.input.handleFillHandleMouseDown(
        activeCell,
        selectionRange,
        toPointerEventData(e)
      );

      if (result.preventDefault) e.preventDefault();
      if (result.stopPropagation) e.stopPropagation();
      if (result.startDrag === "fill") {
        try { (e.target as Element).setPointerCapture(e.pointerId); } catch (_) { /* pointer may have been released */ }
        setDragState(core.input.getDragState());
        startGlobalDragListeners();
      }
    },
    [coreRef, activeCell, selectionRange, startGlobalDragListeners]
  );

  const handleHeaderClick = useCallback(
    (colIndex: number, e: React.MouseEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;

      const column = columns[colIndex];
      if (!column) return;

      const colId = column.colId ?? column.field;
      core.input.handleHeaderClick(colId, e.shiftKey);
    },
    [coreRef, columns]
  );

  const handleHeaderMouseDown = useCallback(
    (colIndex: number, colWidth: number, colHeight: number, e: React.PointerEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;

      const result = core.input.handleHeaderMouseDown(
        colIndex,
        colWidth,
        colHeight,
        toPointerEventData(e)
      );

      if (result.preventDefault) e.preventDefault();
      if (result.stopPropagation) e.stopPropagation();
      if (result.startDrag === "column-move") {
        try { (e.target as Element).setPointerCapture(e.pointerId); } catch (_) { /* pointer may have been released */ }
        setDragState(core.input.getDragState());
        startGlobalDragListeners();
      }
    },
    [coreRef, startGlobalDragListeners]
  );

  const applyResizeResult = useCallback(
    (
      core: GridCore<TData>,
      result: InputResult,
      dragType: "column-resize" | "row-resize",
      e: React.PointerEvent,
    ) => {
      if (result.preventDefault) e.preventDefault();
      if (result.stopPropagation) e.stopPropagation();
      if (result.startDrag === dragType) {
        setDragState(core.input.getDragState());
        startGlobalDragListeners();
      }
    },
    [startGlobalDragListeners]
  );

  const handleHeaderResizeMouseDown = useCallback(
    (colIndex: number, colWidth: number, e: React.PointerEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;
      const result = core.input.handleHeaderResizeMouseDown(colIndex, colWidth, toPointerEventData(e));
      applyResizeResult(core, result, "column-resize", e);
    },
    [coreRef, applyResizeResult]
  );

  const handleRowResizeMouseDown = useCallback(
    (rowIndex: number, rowHeight: number, e: React.PointerEvent) => {
      const core = coreRef.current;
      if (!core?.input) return;
      const result = core.input.handleRowResizeMouseDown(rowIndex, rowHeight, toPointerEventData(e));
      applyResizeResult(core, result, "row-resize", e);
    },
    [coreRef, applyResizeResult]
  );

  const handleResizeDoubleClick = useCallback(
    (target: ResizeTarget) => {
      coreRef.current?.input.handleResizeDoubleClick(target);
    },
    [coreRef]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const core = coreRef.current;
      const container = containerRef.current;
      if (!core?.input) return;

      // Arrows are normalized here, not in core: selection is direction-agnostic
      // and the editor must still see the physical key.
      const result = core.input.handleKeyDown(
        {
          key: normalizeHorizontalKey(e.key, readIsRtl(container)),
          code: e.code,
          shiftKey: e.shiftKey,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
        },
        activeCell,
        editingCell,
        filterPopupOpen
      );

      if (result.preventDefault) {
        e.preventDefault();
      }
      if (result.focusContainer) {
        container?.focus({ preventScroll: true });
      }
      if (result.scrollToCell && container) {
        // Cancel any active touch fling before a programmatic scroll target.
        onBeforeProgrammaticScroll?.();
        scrollCellIntoView(core, container, result.scrollToCell.row, result.scrollToCell.col);
      }
      if (result.openFilterCol !== undefined) onOpenFilter(result.openFilterCol);
    },
    [
      coreRef,
      containerRef,
      activeCell,
      editingCell,
      filterPopupOpen,
      onBeforeProgrammaticScroll,
      onOpenFilter,
    ]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const core = coreRef.current;
      if (!core) return;
      if (editingCell !== null) return;
      if (filterPopupOpen) return;

      const text = e.clipboardData.getData("text/plain");
      if (core.edit.paste(text)) {
        e.preventDefault();
      }
    },
    [coreRef, editingCell, filterPopupOpen]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent, wheelDampening: number) => {
      const core = coreRef.current;
      const container = containerRef.current;
      if (!core?.input || !container) return;

      const dampened = core.input.handleWheel(e.deltaY, e.deltaX, wheelDampening, e.deltaMode);
      if (dampened) {
        e.preventDefault();
        if (scrollByWheel?.(dampened.dy) !== true) container.scrollTop += dampened.dy;
        if (dampened.dx !== 0) container.scrollLeft += dampened.dx;
      }
    },
    [coreRef, containerRef, scrollByWheel]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAutoScroll();
      cancelPendingRowDrag();
      tapControllerRef.current?.cancel();
      // Release any lingering scroll locks
      document.removeEventListener("touchmove", blockTouchMove);
      if (savedContainerOverflowRef.current !== null && containerRef.current) {
        containerRef.current.style.overflow = savedContainerOverflowRef.current;
        savedContainerOverflowRef.current = null;
      }
    };
  }, [stopAutoScroll, cancelPendingRowDrag, blockTouchMove, containerRef]);

  return {
    handleCellMouseDown,
    handleCellDoubleClick,
    handleFillHandleMouseDown,
    handleHeaderClick,
    handleHeaderMouseDown,
    handleHeaderResizeMouseDown,
    handleRowResizeMouseDown,
    handleResizeDoubleClick,
    handleKeyDown,
    handlePaste,
    handleWheel,
    dragState,
  };
}
