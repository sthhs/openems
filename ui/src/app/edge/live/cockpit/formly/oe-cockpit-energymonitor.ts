import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { FieldType, FieldTypeConfig } from "@ngx-formly/core";
import { Edge, Service } from "src/app/shared/shared";

/**
 * Cockpit card wrapping the existing energy-flow SVG ({@link EnergymonitorComponent}).
 *
 * <p>Formly type `oe-cockpit-energymonitor`. The energymonitor subscribes its
 * own `_sum` channels internally, so no `props` are required here.
 */
@Component({
    selector: "oe-cockpit-energymonitor",
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false,
    template: `
        @if (edge(); as currentEdge) {
            <energymonitor [edgeInput]="currentEdge"></energymonitor>
        }
    `,
})
export class OeCockpitEnergymonitorComponent extends FieldType<FieldTypeConfig> {

    protected readonly edge = signal<Edge | undefined>(undefined);

    constructor() {
        super();
        inject(Service).getCurrentEdge().then(edge => this.edge.set(edge));
    }
}
