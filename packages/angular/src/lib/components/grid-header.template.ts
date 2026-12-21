export const GRID_HEADER_TEMPLATE = `
  <div
    class="gp-grid-header"
    [class.gp-grid-header--loading]="isLoading()"
    [attr.role]="rootRole()"
    [attr.aria-rowindex]="rootRowIndex()"
    [style.height.px]="totalHeight()">
    @for (owns of associations()?.owns ?? []; track $index) {
      <div role="row" [attr.aria-rowindex]="$index + 1" [attr.aria-owns]="owns || null"></div>
    }
    <ng-template #fragmentTpl let-fragment="fragment">
      @let box = fragmentBox(fragment.band);
      @let group = groupOf(fragment.groupId);
      @let groupTpl = groupTemplate(group);
      <div
        [attr.id]="fragmentId(fragment.fragmentId)"
        class="gp-grid-header-cell gp-grid-header-group"
        [class.gp-grid-header-cell--wrap]="group?.wrapHeaderText === true"
        role="columnheader"
        [attr.aria-colindex]="fragment.firstDisplayIndex + 1"
        [attr.aria-colspan]="fragment.leafCount"
        [attr.aria-rowindex]="fragment.band + 1"
        [attr.data-group-id]="fragment.groupId"
        [attr.data-band]="fragment.band"
        [attr.data-fragment]="fragment.fragmentId"
        [style.inset-inline-start.px]="fragment.regionOffset"
        [style.width.px]="fragment.width"
        [style.height.px]="box.height"
        [style.top.px]="box.top">
        @if (group && groupTpl) {
          <ng-container
            [ngTemplateOutlet]="groupTpl"
            [ngTemplateOutletContext]="{ $implicit: groupParams(fragment, group) }">
          </ng-container>
        } @else {
          <span class="gp-grid-header-text">{{ group?.headerName ?? fragment.groupId }}</span>
        }
      </div>
    </ng-template>
    <ng-template #headerCellTpl let-entry="entry">
      @let colW = entry.width;
      @let headerData = headers().get(entry.columnId);
      @let tpl = headerTemplate(entry.column);
      @let box = leafBox(entry.headerBand);
      @let bands = leafBands(entry);
      @let params = headerParams(entry.column, entry.layoutIndex, headerData);
      @let sortA11y = sortState(headerData);
      @let sortDescriptionId = sortDescriptionIdOf(entry.columnId, sortA11y);
      <div
        [attr.id]="leafId(entry.columnId)"
        class="gp-grid-header-cell"
        [class.gp-grid-header-cell--wrap]="entry.column.wrapHeaderText === true"
        role="columnheader"
        [attr.aria-colindex]="displayedIndexOf()(entry.columnId) + 1"
        [attr.aria-rowindex]="bands?.rowIndex"
        [attr.aria-rowspan]="bands?.rowSpan"
        [attr.aria-describedby]="describedBy(bands?.describedBy, sortDescriptionId)"
        [attr.aria-sort]="sortA11y.ariaSort"
        [attr.data-col-index]="entry.layoutIndex"
        [attr.data-cell-region]="entry.region"
        [style.inset-inline-start.px]="entry.regionOffset"
        [style.width.px]="colW"
        [style.height.px]="box.height"
        [style.top.px]="box.top"
        (pointerdown)="onHeaderPointerDown($event, entry.layoutIndex, colW, box.height)">
        @if (tpl) {
          <ng-container
            [ngTemplateOutlet]="tpl"
            [ngTemplateOutletContext]="{ $implicit: params }"
            [ngTemplateOutletInjector]="injector">
          </ng-container>
        } @else {
          <gp-grid-header-pin [params]="params" />
          <gp-grid-header-label [params]="params" />
          @if (params.sortable || params.filterable) {
            <span class="gp-grid-header-icons">
              <gp-grid-header-sort [params]="params" />
              <gp-grid-header-filter [params]="params" />
            </span>
          }
        }
        @if (sortDescriptionId) {
          <span
            [attr.id]="sortDescriptionId"
            class="gp-grid-visually-hidden"
            aria-hidden="true">{{ sortA11y.description }}</span>
        }
        @if (entry.column.resizable !== false) {
          <div
            gpGridResizeHandle
            [axis]="'column'"
            [index]="entry.layoutIndex"
            [size]="colW"
            (resizePointerDown)="onResizePointerDown($event)"
            (resizeDoubleClick)="resizeDoubleClick.emit($event)">
          </div>
        }
      </div>
    </ng-template>
    <div #centerStrip
      style="position: absolute; top: 0; inset-inline-start: 0;"
      role="presentation"
      [style.width.px]="innerWidth()"
      [style.height.px]="totalHeight()">
      @for (fragment of groups().center; track fragment.fragmentId) {
        <ng-container
          [ngTemplateOutlet]="fragmentTpl"
          [ngTemplateOutletContext]="{ fragment: fragment }">
        </ng-container>
      }
      @for (entry of centerColumns(); track entry.columnId) {
        <ng-container
          [ngTemplateOutlet]="headerCellTpl"
          [ngTemplateOutletContext]="{ entry: entry }">
        </ng-container>
      }
    </div>
    @if (startColumns().length > 0) {
      <div
        class="gp-grid-pin-header"
        role="presentation"
        data-pin-region="start"
        style="inset-inline-start: 0;"
        [style.width.px]="startWidth()"
        [style.height.px]="totalHeight()">
        @for (fragment of groups().start; track fragment.fragmentId) {
          <ng-container
            [ngTemplateOutlet]="fragmentTpl"
            [ngTemplateOutletContext]="{ fragment: fragment }">
          </ng-container>
        }
        @for (entry of startColumns(); track entry.columnId) {
          <ng-container
            [ngTemplateOutlet]="headerCellTpl"
            [ngTemplateOutletContext]="{ entry: entry }">
          </ng-container>
        }
      </div>
    }
    @if (endColumns().length > 0) {
      <div
        class="gp-grid-pin-header"
        role="presentation"
        data-pin-region="end"
        [style.inset-inline-start.px]="endOffset()"
        [style.width.px]="endWidth()"
        [style.height.px]="totalHeight()">
        @for (fragment of groups().end; track fragment.fragmentId) {
          <ng-container
            [ngTemplateOutlet]="fragmentTpl"
            [ngTemplateOutletContext]="{ fragment: fragment }">
          </ng-container>
        }
        @for (entry of endColumns(); track entry.columnId) {
          <ng-container
            [ngTemplateOutlet]="headerCellTpl"
            [ngTemplateOutletContext]="{ entry: entry }">
          </ng-container>
        }
      </div>
    }
    @if (viewportWidth() > 0) {
      <div
        class="gp-grid-header-gutter"
        role="presentation"
        [style.inset-inline-start.px]="viewportWidth()"
        [style.height.px]="totalHeight()">
      </div>
    }
  </div>
`;
