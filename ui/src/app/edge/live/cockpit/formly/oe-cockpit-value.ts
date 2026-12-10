import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID } from "@angular/core";
import { FieldType, FieldTypeConfig } from "@ngx-formly/core";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { CockpitCardProps, formatCockpitValue } from "../cockpit.model";

/**
 * Read-only cockpit card showing a single live channel value.
 *
 * <p>Formly type `oe-cockpit-value`. Reads the value for `props.channel` from
 * the (route-provided) {@link DataService} signal, so it updates live. It is
 * self-contained and does not depend on the deprecated flat-widget framework.
 */
@Component({
    selector: "oe-cockpit-value",
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false,
    template: `
        <ion-item lines="none">
            @if (props.icon) {
                <ion-icon slot="start" [name]="props.icon"></ion-icon>
            }
            <ion-label>{{ (props.label ?? "") | translate }}</ion-label>
            <ion-note slot="end">{{ displayValue() }}</ion-note>
        </ion-item>
    `,
})
export class OeCockpitValueComponent extends FieldType<FieldTypeConfig> {

    private readonly dataService = inject(DataService);
    private readonly locale = inject(LOCALE_ID);

    /** The formatted, live value for the bound channel (or "-" when missing). */
    protected readonly displayValue = computed<string>(() => {
        const props = this.props as CockpitCardProps;
        const current = this.dataService.currentValue();
        const raw = props.channel ? current.allComponents[props.channel] : null;
        return formatCockpitValue(raw ?? null, props, this.locale);
    });
}
