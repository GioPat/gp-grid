// packages/react/src/utils/focus.ts

/** Ref callback, stable so it runs once when the element mounts, not on every render. */
export const focusOnMount = (element: HTMLElement | null): void => element?.focus();

/**
 * Ref callback of a cell in edit mode: focuses a custom editor's `autoFocus` field.
 * React focuses it by itself and leaves no attribute, so there is nothing to find.
 * Preact only sets the attribute, which browsers ignore while the grid has the focus.
 */
export const focusAutoFocusField = (cell: HTMLElement | null): void =>
  cell?.querySelector<HTMLElement>("[autofocus]")?.focus();
