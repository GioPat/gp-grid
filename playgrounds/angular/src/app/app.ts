import { Component, signal, computed, effect, PLATFORM_ID, ViewChild, AfterViewInit, ChangeDetectorRef, inject, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { isPlatformBrowser } from '@angular/common';
import { GpGridComponent, GridHeaderFilterComponent, GridHeaderLabelComponent, GridHeaderPinComponent, GridHeaderSortComponent, provideGridData, injectGridData, createRowGrouping, PIVOT_LABEL_COLUMN_ID } from '@gp-grid/angular';
import type {
  AngularColumnDefinition,
  AngularColumnGroupChild,
  CellRendererTemplate,
  CellValue,
  EditRendererParams,
  EditRendererTemplate,
  FilterContentTemplate,
  FreezeRowsOptions,
  FrozenRowsState,
  GridLabels,
  HeaderRendererTemplate,
  HighlightingOptions,
  RowGrouping,
  RowId,
  WriteCommittedEvent,
} from '@gp-grid/angular';
import { createDemoServerSource } from './demo-server-groups';
import { createDemoPivotSource } from './demo-pivot';
import { createPivotSchemaBinding } from './pivot-schema-binding';
import { createDemoColumnarSource, createWideColumns, WIDE_COLUMN_COUNT } from './demo-columnar';
import { SearchFilterComponent } from './search-filter.component';

interface Person {
  id: number;
  name: string;
  age: number;
  city: string;
  bio: string;
  createdAt: Date;
  status: 'active' | 'inactive' | 'pending';
  salary: number;
}

const NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry'];
const CITIES = ['New York', 'London', 'Paris', 'Tokyo', 'Berlin', 'Rome', 'Sydney', 'Toronto'];
const STATUSES: Person['status'][] = ['active', 'inactive', 'pending'];

// Long bio strings pooled so the 1.5M-row dataset doesn't allocate millions of
// distinct strings. Each row references one of these by index modulo.
const BIOS: string[] = [
  "Seasoned backend engineer who spent the last decade chasing tail-latency outliers across distributed message brokers. Mentors junior engineers, writes too many internal docs, and is on a quiet mission to retire every YAML file in the company.",
  "Joined fresh out of a bootcamp three years ago and now leads the design system working group. Holds strong opinions about color tokens, accessible focus rings, and the perfect motion duration (always 180ms, never 200).",
  "Former data scientist turned product manager. Still keeps a Jupyter notebook open on the side. Argues that every roadmap should start with a histogram and end with a follow-up question.",
  "Lives in three time zones and is somehow always the first to reply on Slack. Hobbies include long walks, longer postmortems, and convincing reviewers that this PR is, in fact, small.",
  "Joined for the coffee, stayed for the codebase. Has opinions on monorepos, file organization, and whether `index.ts` should be allowed to re-export anything at all (it should not).",
  "Quietly rewrote the deployment pipeline over a long weekend and never told anyone — found out three months later when the on-call rotation noticed the alert volume had dropped by 80%.",
];

// Date pool: small set of timestamps reused across rows to keep memory flat.
const DATES: Date[] = Array.from(
  { length: 60 },
  (_, i) => new Date(Date.now() - i * 86400000 * 5),
);

// Three group levels over the demo columns: `id` stays ungrouped and `bio`
// sits one level shallower than `name` and `age`.
const demoColumnGroups: AngularColumnGroupChild[] = [
  'id',
  {
    groupId: 'person',
    headerName: 'Person',
    children: [
      {
        groupId: 'profile',
        headerName: 'Profile',
        children: [
          { groupId: 'basics', headerName: 'Basics', children: ['name', 'age'] },
          'bio',
        ],
      },
    ],
  },
  { groupId: 'record', headerName: 'Record', children: ['city', 'createdAt', 'status', 'salary'] },
];

// Row grouping (PRD 008): two dimensions, one `sum` and one `avg`.
const createDemoRowGrouping = (): RowGrouping =>
  createRowGrouping({
    dimensions: [{ field: 'city' }, { field: 'name' }],
    measures: [
      { field: 'id', aggregate: 'sum' },
      { field: 'age', aggregate: 'avg' },
    ],
    grandTotal: 'top',
  });

// Server grouping (PRD 009): the same groups and measures, asked of the mock service.
const DEMO_SERVER_ROWS = 100_000;
const createDemoServerGrouping = () =>
  createDemoServerSource(generateRows(DEMO_SERVER_ROWS), {
    dimensions: [{ field: 'city' }, { field: 'name' }],
    measures: [
      { field: 'id', aggregate: 'sum' },
      { field: 'age', aggregate: 'avg' },
    ],
  });

// A group's `avg` is fractional; leaf ages stay integers.
const formatAge = (value: CellValue): string =>
  typeof value === 'number' ? String(Math.round(value * 10) / 10) : String(value ?? '');

const formatSalary = (value: CellValue): string =>
  typeof value === 'number'
    ? value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
    : String(value ?? '');

const DEMO_HEADER_HEIGHT = 40;
const tallBandHeights: readonly number[] = [DEMO_HEADER_HEIGHT * 2];
const NO_BAND_HEIGHTS: readonly number[] = [];

const generateRows = (count: number): Person[] =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: NAMES[i % NAMES.length],
    age: 20 + (i % 50),
    city: CITIES[i % CITIES.length],
    bio: BIOS[i % BIOS.length],
    createdAt: DATES[i % DATES.length],
    status: STATUSES[i % STATUSES.length],
    salary: 30000 + (i % 121) * 1000,
  }));

/** The main page's rows, shared by the mutable source and the columnar one. */
const ROWS = generateRows(1_500_000);

@Component({
  selector: 'app-root',
  imports: [GpGridComponent, GridHeaderFilterComponent, GridHeaderLabelComponent, GridHeaderPinComponent, GridHeaderSortComponent, FormsModule, SearchFilterComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  providers: [
    provideGridData<Person>({
      getRowId: (row) => row.id,
      initialData: ROWS,
    }),
  ],
})
export class App implements AfterViewInit, OnDestroy {
  protected readonly getRowId = (row: unknown): RowId => (row as Person).id;
  protected readonly history = { maxEntries: 100 };

  protected onWriteCommitted(event: WriteCommittedEvent): void {
    console.log(`Write ${event.operation}: ${event.changes.length} changed, ${event.skipped.length} skipped`);
  }

  protected darkMode = signal(false);

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('ageBadge', { static: true }) ageBadge!: CellRendererTemplate;
  @ViewChild('idHeader', { static: true }) idHeader!: HeaderRendererTemplate;
  @ViewChild('cityHeader', { static: true }) cityHeader!: HeaderRendererTemplate;
  @ViewChild('cityEditor', { static: true }) cityEditor!: EditRendererTemplate;
  @ViewChild('searchFilter', { static: true }) searchFilter!: FilterContentTemplate;
  @ViewChild(GpGridComponent) gridComponent?: GpGridComponent;

  protected readonly cityOptions = CITIES;

  protected readonly grid = injectGridData<Person>();

  protected rowIdToUpdate = signal(1);

  /** Row heights (PRD 006): identity commands through the exposed core. */
  protected tallRows(): void {
    this.gridComponent?.core?.rowHeights.set([
      { rowId: 1, height: 48 },
      { rowId: 2, height: 64 },
      { rowId: 3, height: 96 },
    ]);
  }

  protected resetRowHeights(): void {
    this.gridComponent?.core?.rowHeights.reset();
  }

  /** Auto-fit (PRD 007): one-shot fits of the mounted cells. */
  protected fitColumns(): void {
    this.gridComponent?.core?.columns.fit();
  }

  protected fitRows(): void {
    this.gridComponent?.core?.rowHeights.fit();
  }

  /** Column groups (PRD 007): hierarchy and band heights, no remount. */
  protected readonly headerHeight = DEMO_HEADER_HEIGHT;

  protected readonly grouped = signal(false);

  protected readonly tallBand = signal(false);

  // The published input typings drop `| undefined` (ng-packagr declares them
  // without strictNullChecks), while the input takes it at runtime.
  protected readonly columnGroups = computed(() => {
    if (this.pivotActive()) return this.pivotSchema.schema().columnGroups as readonly AngularColumnGroupChild[];
    return (this.grouped() ? demoColumnGroups : undefined) as readonly AngularColumnGroupChild[];
  });

  protected readonly headerBandHeights = computed(() =>
    this.tallBand() && this.pivotActive() === false ? tallBandHeights : NO_BAND_HEIGHTS);

  protected toggleGrouped(): void {
    this.grouped.update((value) => !value);
  }

  protected toggleTallBand(): void {
    this.tallBand.update((value) => !value);
  }

  /** Row grouping (PRD 008): regroups and expands without a remount. */
  protected readonly groupRows = signal(false);

  /** Server grouping (PRD 009): swaps the data source, no remount. */
  protected readonly serverGroups = signal(false);

  protected readonly serverSource = computed(() => (this.serverGroups() ? createDemoServerGrouping() : null));

  /** Pivot (PRD 012): the demo rows by status and name, a column group per creation date. */
  protected readonly pivot = signal(false);

  protected readonly pivotSource = computed(() => (this.pivot() ? createDemoPivotSource(this.grid.dataSource) : null));

  protected readonly pivotActive = computed(() => this.pivotSource() !== null);

  private readonly pivotSchema = createPivotSchemaBinding();

  protected readonly pivotLabelColumn = PIVOT_LABEL_COLUMN_ID;

  /** Columnar source and the wide grid: typed arrays for the same people, 200 accessor metric columns. */
  protected readonly columnar = signal(false);
  protected readonly wide = signal(false);
  protected readonly columnarSource = computed(() =>
    this.columnar() || this.wide() ? createDemoColumnarSource(ROWS, this.wide() ? WIDE_COLUMN_COUNT : 0) : null,
  );
  private readonly wideColumns = createWideColumns(WIDE_COLUMN_COUNT);

  protected readonly dataSource = computed(
    () => this.pivotSource() ?? this.serverSource() ?? this.columnarSource() ?? this.grid.dataSource,
  );

  // The published input typing drops `| null` like `columnGroups` above.
  protected readonly rowGrouping = computed(
    () => (this.groupRows() && this.serverGroups() === false && this.pivot() === false
      ? createDemoRowGrouping()
      : null) as RowGrouping,
  );

  protected readonly grouping = computed(() => this.groupRows() || this.serverGroups() || this.pivot());

  protected shownColumns(): AngularColumnDefinition[] {
    if (this.pivotActive()) return this.pivotSchema.schema().columns;
    return this.wide() ? [...this.columns, ...this.wideColumns] : this.columns;
  }

  protected togglePivot(): void {
    this.pivot.update((value) => !value);
  }

  protected toggleColumnar(): void {
    this.columnar.update((value) => !value);
  }

  protected toggleWide(): void {
    this.wide.update((value) => !value);
  }

  protected toggleGroupRows(): void {
    this.groupRows.update((value) => !value);
  }

  protected toggleServerGroups(): void {
    this.serverGroups.update((value) => !value);
  }

  protected expandAllGroups(): void {
    this.gridComponent?.core?.rowGroups.setExpanded(null, true);
  }

  protected readonly freezeCounts = [0, 1, 3, 5] as const;

  protected readonly freezeCount = signal<0 | 1 | 3 | 5>(0);

  protected readonly frozenStatus = signal('0 of 0 rows frozen');

  protected readonly freezeRows = computed<FreezeRowsOptions>(() => ({
    count: this.freezeCount(),
  }));

  protected onFrozenRowsChanged(state: FrozenRowsState): void {
    this.frozenStatus.set(
      `${state.effectiveCount} of ${state.requestedCount} rows frozen`,
    );
  }

  columns: AngularColumnDefinition[] = [];

  highlighting: HighlightingOptions = {
    computeRowClasses: (ctx) => (ctx.isHovered ? ['pg-row--hover'] : []),
    computeColumnClasses: (ctx) => (ctx.isHovered ? ['pg-col--hover'] : []),
  };

  // Localized labels demo — override only what you need; the rest fall back to
  // the English defaults.
  gridLabels: Partial<GridLabels> = {
    and: 'E',
    filterTitle: 'Filtra: {column}',
    apply: 'Applica',
  };

  constructor() {
    effect(() => {
      if (!this.isBrowser) return;
      document.documentElement.classList.toggle('dark', this.darkMode());
    });
    effect((onCleanup) => {
      const source = this.serverSource();
      onCleanup(() => source?.destroy());
    });
    effect((onCleanup) => {
      const source = this.pivotSource();
      this.pivotSchema.bind(source);
      onCleanup(() => source?.destroy());
    });
  }

  ngOnDestroy(): void {
    this.pivotSchema.clear();
  }

  ngAfterViewInit(): void {
    this.columns = [
      { field: 'id', cellDataType: 'number', headerName: 'ID', width: 150, sortable: true, filterable: true, headerRenderer: this.idHeader },
      { field: 'name', cellDataType: 'text', headerName: 'Name', width: 200, sortable: true, filterable: true, editable: true },
      { field: 'age', cellDataType: 'number', headerName: 'Age', width: 100, sortable: true, filterable: true, cellRenderer: this.ageBadge, valueFormatter: formatAge },
      { field: 'city', cellDataType: 'text', headerName: 'City', width: 150, sortable: true, filterable: true, editable: true, headerRenderer: this.cityHeader, editRenderer: this.cityEditor, valueFormatter: (v) => `🏙 ${String(v ?? "")}` },
      // Long text column — wrapText lets it flow onto new lines (clipped to the
      // fixed row height) instead of truncating with an ellipsis. Not editable so
      // double-click opens the read-only peek overlay (once the Angular wrapper
      // renders one — currently behaviour-only).
      { field: 'bio', cellDataType: 'text', headerName: 'Bio', width: 260, sortable: true, filterable: true, distinctValues: BIOS, wrapText: true, filterRenderer: { content: this.searchFilter, clear: 'default' } },
      { field: 'createdAt', cellDataType: 'dateTime', headerName: 'Created', width: 200, sortable: true, filterable: true, valueFormatter: (v) => (v instanceof Date ? v.toLocaleString() : '') },
      { field: 'status', cellDataType: 'text', headerName: 'Status', width: 110, sortable: true, filterable: true },
      { field: 'salary', cellDataType: 'number', headerName: 'Salary', width: 130, sortable: true, filterable: true, valueFormatter: formatSalary },
    ];
    this.cdr.detectChanges();
  }

  protected ageTone(value: number): string {
    if (value < 30) return 'young';
    if (value < 50) return 'mid';
    return 'senior';
  }

  protected onCityEditChange(event: Event, params: EditRendererParams): void {
    const value = (event.target as HTMLSelectElement).value;
    params.onValueChange(value);
    params.onCommit();
  }

  protected onCityEditKeyDown(event: KeyboardEvent, params: EditRendererParams): void {
    event.stopPropagation();
    if (event.key === 'Escape') {
      params.onCancel();
    } else if (event.key === 'Enter') {
      params.onCommit();
    }
  }

  protected onRowDragEnd(event: { rowId: string | number; fromViewIndex: number; toViewIndex: number }): void {
    console.log(`Row drag: ${event.fromViewIndex} → ${event.toViewIndex}`);
  }

  protected updateRowRandom(): void {
    this.grid.updateRow(this.rowIdToUpdate(), {
      name: `Person ${NAMES[Math.floor(Math.random() * NAMES.length)]}`,
      age: 20 + Math.floor(Math.random() * 60),
      city: this.cityOptions[Math.floor(Math.random() * this.cityOptions.length)],
    });
  }

  protected toggleDarkMode(): void {
    this.darkMode.update(v => !v);
  }
}
