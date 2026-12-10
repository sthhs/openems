import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID } from "@angular/core";
import { FieldType, FieldTypeConfig } from "@ngx-formly/core";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { CockpitCardProps, formatCockpitValue } from "../cockpit.model";

/**
 * Read-only cockpit card showing several labelled live channel values in one list.
 *
 * <p>Formly type `oe-cockpit-values`. Takes `props.label` as an optional card
 * header and `props.items` (label + channel + optional format/unit/decimals/icon)
 * as the rows. Each value is read from the (route-provided) {@link DataService}
 * signal, so the card updates live. Shares formatting with `oe-cockpit-value`.
 */
@Component({
    selector: "oe-cockpit-values",
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false,
    template: `
        <ion-list>
            @if (props.label) {
                <ion-list-header>
                    <ion-label>{{ props.label | translate }}</ion-label>
                </ion-list-header>
            }
            @for (row of rows(); track $index) {
                <ion-item lines="none">
                    @if (row.icon) {
                        <ion-icon slot="start" [name]="row.icon"></ion-icon>
                    }
                    <ion-label>{{ (row.label ?? "") | translate }}</ion-label>
                    <ion-note slot="end">{{ row.value }}</ion-note>
                </ion-item>
            }
        </ion-list>
    `,
})
export class OeCockpitValuesComponent extends FieldType<FieldTypeConfig> {

    private readonly dataService = inject(DataService);
    private readonly locale = inject(LOCALE_ID);

    /** The formatted, live rows for the configured items. */
    protected readonly rows = computed(() => {
        const props = this.props as CockpitCardProps;
        const current = this.dataService.currentValue();
        return (props.items ?? []).map(item => ({
            label: item.label,
            icon: item.icon,
            value: formatCockpitValue(current.allComponents[item.channel] ?? null, item, this.locale),
        }));
    });
}
