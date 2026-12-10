import { ChangeDetectionStrategy, Component, OnInit } from "@angular/core";
import { FieldType, FieldTypeConfig } from "@ngx-formly/core";
import { MiniWeatherComponent } from "../../common/weather/mini-widget/mini-widget";
import { CockpitCardProps } from "../cockpit.model";

/**
 * Read-only cockpit card showing the compact weather widget.
 *
 * <p>Formly type `oe-cockpit-weather`. Renders the existing `<mini-weather>` via
 * `ngComponentOutlet` and passes `componentId` as a runtime input map. This both
 * keeps the id configurable and avoids a template binding to the widget's
 * `protected` (and deprecated-base) `componentId` input.
 */
@Component({
    selector: "oe-cockpit-weather",
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false,
    template: `<ng-container *ngComponentOutlet="weatherComponent; inputs: inputs"></ng-container>`,
})
export class OeCockpitWeatherComponent extends FieldType<FieldTypeConfig> implements OnInit {

    protected readonly weatherComponent = MiniWeatherComponent;
    protected inputs: Record<string, unknown> = { componentId: "weather0" };

    public ngOnInit(): void {
        this.inputs = { componentId: (this.props as CockpitCardProps).componentId ?? "weather0" };
    }
}
