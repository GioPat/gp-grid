import { useState, useMemo, useRef, useEffect } from "react";
import reactLogo from "./assets/react.svg";
import viteLogo from "/vite.svg";
import "./App.css";
import {
  Grid,
  useGridData,
  createRowGrouping,
  PIVOT_LABEL_COLUMN_ID,
  type ColumnDefinition,
  type ColumnGroupChild,
  type CellRendererParams,
  type EditRendererParams,
  type RowId,
  type CellValueChangedEvent,
  type GridLabels,
  type GridRef,
} from "@gp-grid/react";
import Select from "react-select";
import { LiveInsertDemo } from "./LiveInsertDemo";
import { DebugOverlay } from "./DebugOverlay";
import { createDemoServerSource } from "./demo-server-groups";
import { createDemoPivotSource } from "./demo-pivot";
import { createDemoColumnarSource, createWideColumns, WIDE_COLUMN_COUNT } from "./demo-columnar";
import { demoHeader, idHeader } from "./demo-header";
import { usePivotSchema } from "./use-pivot-schema";
import { searchFilter } from "./search-filter";

type DemoPage = "main" | "live-insert";

const shouldShowTouchDebug = (): boolean => {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("touchDebug");
};

interface Person {
  id: number;
  name: string;
  age: number;
  bio: string;
  createdAt: Date;
  status: "active" | "inactive" | "pending";
  salary: number;
  tags: string[];
}

// Long bio strings pooled so the 1.5M-row dataset doesn't allocate millions of
// distinct strings. Each row references one of these by index modulo.
const bioPool: string[] = [
  "Seasoned backend engineer who spent the last decade chasing tail-latency outliers across distributed message brokers. Mentors junior engineers, writes too many internal docs, and is on a quiet mission to retire every YAML file in the company.",
  "Joined fresh out of a bootcamp three years ago and now leads the design system working group. Holds strong opinions about color tokens, accessible focus rings, and the perfect motion duration (always 180ms, never 200).",
  "Former data scientist turned product manager. Still keeps a Jupyter notebook open on the side. Argues that every roadmap should start with a histogram and end with a follow-up question.",
  "Lives in three time zones and is somehow always the first to reply on Slack. Hobbies include long walks, longer postmortems, and convincing reviewers that this PR is, in fact, small.",
  "Joined for the coffee, stayed for the codebase. Has opinions on monorepos, file organization, and whether `index.ts` should be allowed to re-export anything at all (it should not).",
  "Quietly rewrote the deployment pipeline over a long weekend and never told anyone — found out three months later when the on-call rotation noticed the alert volume had dropped by 80%.",
];

// Date pool: small set of timestamps reused across rows to keep memory flat.
const datePool: Date[] = Array.from(
  { length: 60 },
  (_, i) => new Date(Date.now() - i * 86400000 * 5),
);

const getRowId = (person: Person): RowId => {
  return person.id;
};

const onCellUpdate = (context: CellValueChangedEvent<Person>): void => {
  console.log(
    `Old value was ${context.oldValue} and new value is ${context.newValue}`,
  );
  return;
};

// Available tag options for the multi-select
const tagOptions = [
  { value: "vip", label: "VIP" },
  { value: "new", label: "New" },
  { value: "priority", label: "Priority" },
  { value: "archived", label: "Archived" },
  { value: "verified", label: "Verified" },
];

function getRandomInt(min: number, max: number): number {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const names = ["Ennio", "Giovanni", "Mario", "Giuseppe"];
const statuses: Person["status"][] = ["active", "inactive", "pending"];

// Define reusable React renderers
const cellRenderers = {
  // Currency formatter - reusable for multiple columns
  currency: (params: CellRendererParams) => {
    const value = params.value as number;
    return (
      <span style={{ color: "#047857", fontWeight: "600" }}>
        ${value.toLocaleString("en-US", { minimumFractionDigits: 2 })}
      </span>
    );
  },

  // Status badge - styled pill
  statusBadge: (params: CellRendererParams) => {
    // Raw value drives the color variant; params.value may be the formatted
    // display string when the column declares a valueFormatter.
    const rawStatus = params.getValue?.("status");
    const colors = {
      active: { bg: "#dcfce7", text: "#166534" },
      inactive: { bg: "#fee2e2", text: "#991b1b" },
      pending: { bg: "#fef3c7", text: "#92400e" },
    };
    const color = typeof rawStatus === "string" ? colors[rawStatus as Person["status"]] : undefined;
    if (color === undefined) return null;

    return (
      <span
        style={{
          backgroundColor: color.bg,
          color: color.text,
          padding: "2px 8px",
          borderRadius: "12px",
          fontSize: "12px",
          fontWeight: "600",
        }}
      >
        {String(params.value ?? "")}
      </span>
    );
  },

  // Bold text renderer
  bold: (params: CellRendererParams) => {
    return <strong>{String(params.value ?? "")}</strong>;
  },

  // Tags renderer - displays tags as badges with vertical scroll
  tags: (params: CellRendererParams) => {
    const tags = (params.value as string[]) || [];
    if (tags.length === 0) {
      return (
        <span style={{ color: "#6b7280", fontStyle: "italic" }}>No tags</span>
      );
    }
    return (
      <div
        style={{
          display: "flex",
          gap: "4px",
          flexWrap: "wrap",
          maxHeight: "100%",
          overflowY: "auto",
          alignContent: "flex-start",
          padding: "2px 0",
        }}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            style={{
              backgroundColor: "#3b82f6",
              color: "#ffffff",
              padding: "2px 6px",
              borderRadius: "4px",
              fontSize: "11px",
              fontWeight: "500",
              flexShrink: 0,
            }}
          >
            {tag.toUpperCase()}
          </span>
        ))}
      </div>
    );
  },
};

// Multi-select editor component with local state for live updates
function MultiSelectEditor({ params }: { params: EditRendererParams }) {
  const initialTags = (params.initialValue as string[]) || [];
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags);

  const selectedOptions = tagOptions.filter((opt) =>
    selectedTags.includes(opt.value),
  );

  const handleChange = (
    newValue: readonly { value: string; label: string }[],
  ) => {
    const newTags = newValue.map((opt) => opt.value);
    setSelectedTags(newTags);
    params.onValueChange(newTags);
  };

  return (
    <Select
      isMulti
      autoFocus
      menuIsOpen
      options={tagOptions}
      value={selectedOptions}
      onChange={handleChange}
      onBlur={() => params.onCommit()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          params.onCancel();
        }
      }}
      // Use portal to render dropdown outside the cell's overflow:hidden
      menuPortalTarget={document.body}
      menuPosition="fixed"
      styles={{
        container: (base) => ({
          ...base,
          width: "100%",
          height: "32px", // Match row height minus border
        }),
        control: (base) => ({
          ...base,
          minHeight: "32px",
          height: "32px",
          backgroundColor: "#1f2937",
          borderColor: "#3b82f6",
          boxShadow: "0 0 0 1px #3b82f6",
          alignItems: "flex-start",
          border: "none",
        }),
        valueContainer: (base) => ({
          ...base,
          height: "30px",
          maxHeight: "30px",
          overflowY: "auto",
          overflowX: "hidden",
          flexWrap: "wrap",
          alignContent: "flex-start",
          padding: "2px 8px",
        }),
        indicatorsContainer: (base) => ({
          ...base,
          height: "32px",
        }),
        menu: (base) => ({
          ...base,
          backgroundColor: "#1f2937",
          zIndex: 9999,
        }),
        menuPortal: (base) => ({
          ...base,
          zIndex: 9999,
        }),
        option: (base, state) => ({
          ...base,
          backgroundColor: state.isFocused ? "#374151" : "#1f2937",
          color: "#f3f4f6",
          cursor: "pointer",
        }),
        multiValue: (base) => ({
          ...base,
          backgroundColor: "#3b82f6",
          margin: "1px 2px",
        }),
        multiValueLabel: (base) => ({
          ...base,
          color: "#ffffff",
          padding: "1px 4px",
          fontSize: "11px",
        }),
        multiValueRemove: (base) => ({
          ...base,
          color: "#ffffff",
          padding: "0 2px",
          ":hover": {
            backgroundColor: "#2563eb",
            color: "#ffffff",
          },
        }),
        input: (base) => ({
          ...base,
          color: "#f3f4f6",
          margin: "0",
          padding: "0",
        }),
      }}
    />
  );
}

// Define edit renderers
const editRenderers = {
  multiSelect: (params: EditRendererParams) => (
    <MultiSelectEditor params={params} />
  ),
};

const columns: ColumnDefinition[] = [
  {
    field: "id",
    cellDataType: "number",
    width: 150,
    headerName: "ID",
    cellRenderer: "bold", // Reference renderer by key
    headerRenderer: idHeader,
  },
  {
    field: "name",
    editable: true,
    cellDataType: "text",
    width: 150,
    headerName: "Name",
  },
  {
    field: "age",
    cellDataType: "text",
    width: 130,
    headerName: "Age bucket",
    valueFormatter: (v) => {
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n)) return "";
      if (n < 25) return "< 25";
      if (n < 40) return "25–39";
      if (n < 60) return "40–59";
      return "60+";
    },
  },
  {
    field: "bio",
    cellDataType: "text",
    width: 260,
    headerName: "Bio",
    distinctValues: bioPool,
    filterRenderer: searchFilter,
    // wrapText: long text flows onto new lines (clipped to the fixed row
    // height) instead of truncating with an ellipsis.
    wrapText: true,
    // Not editable → double-click opens the read-only peek overlay so the
    // full value can be read without changing row height.
  },
  {
    field: "createdAt",
    cellDataType: "dateTime",
    width: 200,
    headerName: "Created",
    valueFormatter: (v) => (v instanceof Date ? v.toLocaleString() : ""),
  },
  {
    field: "status",
    cellDataType: "text",
    width: 120,
    headerName: "Status",
    cellRenderer: "statusBadge", // Reference renderer by key
    valueFormatter: (v) => String(v ?? "").toUpperCase(),
  },
  {
    field: "salary",
    cellDataType: "number",
    width: 150,
    headerName: "Salary",
    cellRenderer: "currency", // Reference renderer by key
  },
  {
    field: "tags",
    cellDataType: "object",
    width: 200,
    headerName: "Tags",
    cellRenderer: "tags",
    editRenderer: "multiSelect",
    editable: true,
    sortable: true,
  },
];

// Three group levels over the demo columns: `id` stays ungrouped, `bio` sits
// one level shallower than `name` and `age`, and `Record` is two levels deep.
const demoColumnGroups: ColumnGroupChild[] = [
  "id",
  {
    groupId: "person",
    headerName: "Person",
    children: [
      {
        groupId: "profile",
        headerName: "Profile",
        children: [
          { groupId: "basics", headerName: "Basics", children: ["name", "age"] },
          "bio",
        ],
      },
    ],
  },
  {
    groupId: "record",
    headerName: "Record",
    children: [
      "createdAt",
      "status",
      { groupId: "compensation", headerName: "Compensation", children: ["salary", "tags"] },
    ],
  },
];

// Row grouping (PRD 008): two dimensions, one `sum` and one `avg`.
const createDemoRowGrouping = () =>
  createRowGrouping({
    dimensions: [{ field: "status" }, { field: "name" }],
    measures: [
      { field: "salary", aggregate: "sum" },
      { field: "age", aggregate: "avg" },
    ],
    grandTotal: "top",
  });

// Server grouping (PRD 009): the same groups and measures, asked of the mock service.
const DEMO_SERVER_ROWS = 100_000;
const demoServerGrouping = {
  dimensions: [{ field: "status" }, { field: "name" }],
  measures: [
    { field: "salary", aggregate: "sum" },
    { field: "age", aggregate: "avg" },
  ],
};

const DEMO_HEADER_HEIGHT = 40;
const tallBandHeights = [DEMO_HEADER_HEIGHT * 2];

// Helper to get random tags
const getRandomTags = (): string[] => {
  const numTags = getRandomInt(0, 3);
  const shuffled = [...tagOptions].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, numTags).map((opt) => opt.value);
};

// Generate sample data
const generateRowData = (): Person[] =>
  Array.from({ length: 1500000 }, (_, i) => ({
    id: i + 1,
    name: `Person ${names[getRandomInt(0, 2)]}`,
    age: getRandomInt(18, 90),
    bio: bioPool[i % bioPool.length],
    createdAt: datePool[i % datePool.length],
    status: statuses[getRandomInt(0, 2)],
    salary: getRandomInt(30000, 150000),
    tags: getRandomTags(),
  }));

type HighlightMode = "row" | "column" | "cell";
type FreezeCount = 0 | 1 | 3 | 5;

const freezeCounts: FreezeCount[] = [0, 1, 3, 5];

const initialRowData = generateRowData();

function MainDemo() {
  const [count, setCount] = useState(0);
  const [highlightMode, setHighlightMode] = useState<HighlightMode>("row");
  const [freezeCount, setFreezeCount] = useState<FreezeCount>(0);
  const [frozenStatus, setFrozenStatus] = useState("0 of 0 rows frozen");
  const [rowIdToUpdate, setRowIdToUpdate] = useState(1);
  const [grouped, setGrouped] = useState(false);
  const [tallBand, setTallBand] = useState(false);
  const [groupRows, setGroupRows] = useState(false);
  const rowGrouping = useMemo(
    () => (groupRows ? createDemoRowGrouping() : null),
    [groupRows],
  );
  const [serverGroups, setServerGroups] = useState(false);
  const serverSource = useMemo(
    () => (serverGroups ? createDemoServerSource(initialRowData.slice(0, DEMO_SERVER_ROWS), demoServerGrouping) : null),
    [serverGroups],
  );
  useEffect(() => () => serverSource?.destroy(), [serverSource]);
  const gridRef = useRef<GridRef<Person> | null>(null);
  const showTouchDebug = shouldShowTouchDebug();

  const { dataSource, updateRow } = useGridData<Person>(initialRowData, {
    getRowId: (row) => row.id,
  });
  const [pivot, setPivot] = useState(false);
  const pivotSource = useMemo(() => (pivot ? createDemoPivotSource(dataSource) : null), [pivot, dataSource]);
  useEffect(() => () => pivotSource?.destroy(), [pivotSource]);
  const pivotSchema = usePivotSchema(pivotSource);
  const pivotActive = pivotSource !== null;
  const [columnar, setColumnar] = useState(false);
  const [wide, setWide] = useState(false);
  const [customHeaders, setCustomHeaders] = useState(false);
  const columnarSource = useMemo(
    () => (columnar || wide ? createDemoColumnarSource(initialRowData, wide ? WIDE_COLUMN_COUNT : 0) : null),
    [columnar, wide],
  );
  const plainColumns = useMemo(() => (wide ? [...columns, ...createWideColumns(WIDE_COLUMN_COUNT)] : columns), [wide]);
  const plainColumnGroups = grouped ? demoColumnGroups : undefined;
  const plainBandHeights = tallBand ? tallBandHeights : undefined;
  const flatSource = serverSource ?? columnarSource ?? dataSource;

  const highlighting = useMemo(
    () => ({
      computeRowClasses:
        highlightMode === "row"
          ? (context: { isHovered: boolean }) => {
            if (context.isHovered) return ["row-highlight"];
            return [];
          }
          : undefined,
      computeColumnClasses:
        highlightMode === "column"
          ? (context: { isHovered: boolean }) => {
            if (context.isHovered) return ["column-highlight"];
            return [];
          }
          : undefined,
      computeCellClasses:
        highlightMode === "cell"
          ? (context: { isHovered: boolean }) => {
            if (context.isHovered) return ["cell-highlight"];
            return [];
          }
          : undefined,
    }),
    [highlightMode],
  );

  const freezeRows = useMemo(() => ({ count: freezeCount }), [freezeCount]);

  const handleUpdateRow = () => {
    updateRow(rowIdToUpdate, {
      name: `Person ${names[getRandomInt(0, 3)]}`,
      salary: getRandomInt(30000, 150000),
    });
  };

  const gridLabels: Partial<GridLabels> = {
    and: "E",
    or: "O",
    filterTitle: "Filtra: {column}",
    apply: "Applica",
  };

  return (
    <>
      <h2 style={{ marginBottom: "16px", color: "#f3f4f6" }}>
        Large Dataset Demo (1.5M rows)
      </h2>
      {/* Highlight Mode Switcher */}
      <div style={{ marginBottom: "12px", display: "flex", gap: "8px" }}>
        <span style={{ color: "#9ca3af", marginRight: "8px" }}>
          Highlight Mode:
        </span>
        {(["row", "column", "cell"] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => setHighlightMode(mode)}
            style={{
              padding: "6px 12px",
              borderRadius: "4px",
              border: "none",
              cursor: "pointer",
              fontWeight: highlightMode === mode ? "600" : "400",
              backgroundColor: highlightMode === mode ? "#3b82f6" : "#374151",
              color: highlightMode === mode ? "white" : "#9ca3af",
            }}
          >
            {mode.charAt(0).toUpperCase() + mode.slice(1)} Hover
          </button>
        ))}
      </div>

      {/* Frozen Rows Switcher */}
      <div
        style={{
          marginBottom: "12px",
          display: "flex",
          gap: "8px",
          alignItems: "center",
        }}
      >
        <span style={{ color: "#9ca3af", marginRight: "8px" }}>
          Frozen Rows:
        </span>
        {freezeCounts.map((value) => (
          <button
            key={value}
            onClick={() => setFreezeCount(value)}
            style={{
              padding: "6px 12px",
              borderRadius: "4px",
              border: "none",
              cursor: "pointer",
              fontWeight: freezeCount === value ? "600" : "400",
              backgroundColor: freezeCount === value ? "#3b82f6" : "#374151",
              color: freezeCount === value ? "white" : "#9ca3af",
            }}
          >
            {value}
          </button>
        ))}
        <span style={{ color: "#9ca3af", marginLeft: "8px" }}>
          {frozenStatus}
        </span>
      </div>

      {/* Row Heights (PRD 006): heights by identity, no remount */}
      <div
        style={{
          marginBottom: "12px",
          display: "flex",
          gap: "8px",
          alignItems: "center",
        }}
      >
        <span style={{ color: "#9ca3af", marginRight: "8px" }}>
          Row heights:
        </span>
        <button
          onClick={() =>
            gridRef.current?.core?.rowHeights.set([
              { rowId: 1, height: 48 },
              { rowId: 2, height: 64 },
              { rowId: 3, height: 96 },
            ])
          }
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: "#374151",
            color: "#9ca3af",
          }}
        >
          Tall rows
        </button>
        <button
          onClick={() => gridRef.current?.core?.rowHeights.reset()}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: "#374151",
            color: "#9ca3af",
          }}
        >
          Reset heights
        </button>
        {/* Auto-fit (PRD 007): one-shot fits of the mounted cells, no remount */}
        <button
          onClick={() => gridRef.current?.core?.columns.fit()}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: "#374151",
            color: "#9ca3af",
          }}
        >
          Fit columns
        </button>
        <button
          onClick={() => gridRef.current?.core?.rowHeights.fit()}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: "#374151",
            color: "#9ca3af",
          }}
        >
          Fit rows
        </button>
        {/* Column groups (PRD 007): hierarchy and band heights, no remount */}
        <button
          onClick={() => setGrouped((value) => !value)}
          aria-pressed={grouped}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: grouped ? "#3b82f6" : "#374151",
            color: grouped ? "white" : "#9ca3af",
          }}
        >
          Grouped headers
        </button>
        <button
          onClick={() => setTallBand((value) => !value)}
          aria-pressed={tallBand}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: tallBand ? "#3b82f6" : "#374151",
            color: tallBand ? "white" : "#9ca3af",
          }}
        >
          Tall band
        </button>
        <button
          onClick={() => setGroupRows((value) => !value)}
          aria-pressed={groupRows}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: groupRows ? "#3b82f6" : "#374151",
            color: groupRows ? "white" : "#9ca3af",
          }}
        >
          Group rows
        </button>
        <button
          onClick={() => setServerGroups((value) => !value)}
          aria-pressed={serverGroups}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: serverGroups ? "#3b82f6" : "#374151",
            color: serverGroups ? "white" : "#9ca3af",
          }}
        >
          Server groups
        </button>
        <button
          onClick={() => setPivot((value) => !value)}
          aria-pressed={pivot}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: pivot ? "#3b82f6" : "#374151",
            color: pivot ? "white" : "#9ca3af",
          }}
        >
          Pivot
        </button>
        <button
          onClick={() => setColumnar((value) => !value)}
          aria-pressed={columnar}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: columnar ? "#3b82f6" : "#374151",
            color: columnar ? "white" : "#9ca3af",
          }}
        >
          Columnar
        </button>
        <button
          onClick={() => setWide((value) => !value)}
          aria-pressed={wide}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: wide ? "#3b82f6" : "#374151",
            color: wide ? "white" : "#9ca3af",
          }}
        >
          Wide
        </button>
        <button
          onClick={() => setCustomHeaders((value) => !value)}
          aria-pressed={customHeaders}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: "pointer",
            backgroundColor: customHeaders ? "#3b82f6" : "#374151",
            color: customHeaders ? "white" : "#9ca3af",
          }}
        >
          Custom headers
        </button>
        <button
          onClick={() => gridRef.current?.core?.rowGroups.setExpanded(null, true)}
          disabled={groupRows === false && serverGroups === false && pivot === false}
          style={{
            padding: "6px 12px",
            borderRadius: "4px",
            border: "none",
            cursor: groupRows || serverGroups || pivot ? "pointer" : "not-allowed",
            backgroundColor: "#374151",
            color: "#9ca3af",
          }}
        >
          Expand all
        </button>
      </div>

      {showTouchDebug && <DebugOverlay totalRows={1500000} />}
      <div className="demo-grid-shell">
        <Grid
          gridRef={gridRef}
          highlighting={highlighting}
          freezeRows={freezeRows}
          onFrozenRowsChanged={(state) =>
            setFrozenStatus(
              `${state.effectiveCount} of ${state.requestedCount} rows frozen`,
            )
          }
          getRowId={getRowId}
          onCellValueChanged={onCellUpdate}
          history={{ maxEntries: 100 }}
          onWriteCommitted={(event) => console.log(`Write ${event.operation}: ${event.changes.length} changed, ${event.skipped.length} skipped`)}
          columns={pivotActive ? pivotSchema.columns : plainColumns}
          columnGroups={pivotActive ? pivotSchema.columnGroups : plainColumnGroups}
          headerBandHeights={pivotActive ? undefined : plainBandHeights}
          rowGrouping={serverSource === null && pivotActive === false ? rowGrouping : null}
          groupLabelColumn={pivotActive ? PIVOT_LABEL_COLUMN_ID : undefined}
          labels={gridLabels}
          overscan={12}
          dataSource={pivotSource ?? flatSource}
          rowHeight={36}
          rowResize
          darkMode={true}
          headerHeight={DEMO_HEADER_HEIGHT}
          cellRenderers={cellRenderers}
          editRenderers={editRenderers}
          headerRenderer={customHeaders ? demoHeader : undefined}
          rowDragEntireRow
          onRowDragEnd={({ fromViewIndex, toViewIndex }) => console.log(`Row drag: ${fromViewIndex} → ${toViewIndex}`)}
        />
      </div>
      <div
        className="card"
        style={{ display: "flex", gap: "12px", alignItems: "center" }}
      >
        <button onClick={() => setCount((count) => count + 1)}>
          count is {count}
        </button>
        <input
          type="number"
          value={rowIdToUpdate}
          onChange={(e) => setRowIdToUpdate(Number(e.currentTarget.value))}
          min={1}
          max={1500000}
          style={{
            width: "100px",
            padding: "8px",
            borderRadius: "6px",
            border: "1px solid #4b5563",
            backgroundColor: "#1f2937",
            color: "#f3f4f6",
          }}
        />
        <button
          onClick={handleUpdateRow}
          style={{
            backgroundColor: "#6366f1",
            color: "white",
            padding: "8px 16px",
            borderRadius: "6px",
            border: "none",
            cursor: "pointer",
            fontWeight: "500",
          }}
        >
          Update Row {rowIdToUpdate}
        </button>
        <p style={{ margin: 0 }}>
          Double-click Tags to edit, or Bio for a read-only peek overlay
        </p>
      </div>
    </>
  );
}

/** The framework credited in the header. The Preact playground (../vite-preact) passes its own. */
export interface PlaygroundBrand {
  name: string;
  url: string;
  logo: string;
}

const REACT_BRAND: PlaygroundBrand = { name: "React", url: "https://react.dev", logo: reactLogo };

function App({ brand = REACT_BRAND }: { brand?: PlaygroundBrand }) {
  const [currentPage, setCurrentPage] = useState<DemoPage>("main");

  const tabStyle = (isActive: boolean) => ({
    padding: "10px 20px",
    border: "none",
    borderBottom: isActive ? "3px solid #3b82f6" : "3px solid transparent",
    backgroundColor: "transparent",
    color: isActive ? "#3b82f6" : "#9ca3af",
    cursor: "pointer",
    fontWeight: isActive ? "600" : "400",
    fontSize: "14px",
    transition: "all 0.2s",
  });

  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href={brand.url} target="_blank">
          <img src={brand.logo} className={`logo ${brand.name.toLowerCase()}`} alt={`${brand.name} logo`} />
        </a>
      </div>
      <h1>GP Grid Demo</h1>

      <div
        style={{
          display: "flex",
          gap: "4px",
          marginBottom: "24px",
          borderBottom: "1px solid #374151",
        }}
      >
        <button
          onClick={() => setCurrentPage("main")}
          style={tabStyle(currentPage === "main")}
        >
          Large Dataset
        </button>
        <button
          onClick={() => setCurrentPage("live-insert")}
          style={tabStyle(currentPage === "live-insert")}
        >
          Live Insert
        </button>
      </div>

      {currentPage === "main" && <MainDemo />}
      {currentPage === "live-insert" && <LiveInsertDemo />}

      <p className="read-the-docs">
        Click on the Vite and {brand.name} logos to learn more
      </p>
    </>
  );
}

export default App;
