/** Framework-neutral SVG icon accepted by the grid wrappers. */
export interface GridIcon {
  /** SVG path data rendered with `currentColor`. */
  path: string;
  /** SVG view box. Default: `0 0 24 24`. */
  viewBox?: string;
}

/** Icons of the built-in header controls. */
export interface GridIcons {
  pin: GridIcon;
  filter: GridIcon;
  sortAscending: GridIcon;
  sortDescending: GridIcon;
}

/** Default push-pin icon used by the header pin toggle. */
export const defaultPinIcon: GridIcon = {
  path: "M16 12V4h1V2H7v2h1v8l-2 2v2h5v6h2v-6h5v-2l-2-2Z",
};

export const DEFAULT_ICON_VIEW_BOX = "0 0 24 24";

export const defaultGridIcons: GridIcons = {
  pin: defaultPinIcon,
  filter: { path: "M4 4h16l-6 8v5l-4 2v-7L4 4z" },
  sortAscending: { path: "M4 0L8 6H0L4 0Z", viewBox: "0 0 8 6" },
  sortDescending: { path: "M4 6L0 0H8L4 6Z", viewBox: "0 0 8 6" },
};

/** Complete icon set; `icons.pin` wins over the deprecated `pinIcon`. */
export const resolveGridIcons = (
  icons?: Partial<GridIcons>,
  pinIcon?: GridIcon,
): GridIcons => ({
  pin: icons?.pin ?? pinIcon ?? defaultGridIcons.pin,
  filter: icons?.filter ?? defaultGridIcons.filter,
  sortAscending: icons?.sortAscending ?? defaultGridIcons.sortAscending,
  sortDescending: icons?.sortDescending ?? defaultGridIcons.sortDescending,
});
