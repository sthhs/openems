import { NgModule } from "@angular/core";
import { FormlyModule } from "@ngx-formly/core";
import { SharedModule } from "src/app/shared/shared.module";
import { WeatherModule } from "../common/weather/weather.module";
import { EnergymonitorModule } from "../energymonitor/energymonitor.module";
import { CockpitComponent } from "./cockpit.component";
import { OeCockpitEnergymonitorComponent } from "./formly/oe-cockpit-energymonitor";
import { OeCockpitPowerflowComponent } from "./formly/oe-cockpit-powerflow";
import { OeCockpitValueComponent } from "./formly/oe-cockpit-value";
import { OeCockpitValuesComponent } from "./formly/oe-cockpit-values";
import { OeCockpitWeatherComponent } from "./formly/oe-cockpit-weather";

@NgModule({
    imports: [
        SharedModule,
        EnergymonitorModule,
        WeatherModule,
        FormlyModule.forChild({
            types: [
                { name: "oe-cockpit-value", component: OeCockpitValueComponent },
                { name: "oe-cockpit-values", component: OeCockpitValuesComponent },
                { name: "oe-cockpit-energymonitor", component: OeCockpitEnergymonitorComponent },
                { name: "oe-cockpit-powerflow", component: OeCockpitPowerflowComponent },
                { name: "oe-cockpit-weather", component: OeCockpitWeatherComponent },
            ],
        }),
    ],
    declarations: [
        CockpitComponent,
        OeCockpitValueComponent,
        OeCockpitValuesComponent,
        OeCockpitEnergymonitorComponent,
        OeCockpitPowerflowComponent,
        OeCockpitWeatherComponent,
    ],
    exports: [
        CockpitComponent,
    ],
})
export class CockpitModule { }
