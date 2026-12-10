import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit, ViewEncapsulation } from "@angular/core";
import { FormGroup } from "@angular/forms";
import { ActivatedRoute } from "@angular/router";
import { FormlyFieldConfig } from "@ngx-formly/core";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { ChannelAddress, Edge, EdgeConfig, Service } from "src/app/shared/shared";
import { LiveDataService } from "../livedataservice";
import { CockpitView, collectCockpitChannels } from "./cockpit.model";

/**
 * Host for a customizable, read-only cockpit view.
 *
 * <p>Loads a {@link CockpitView} from the 'layout' property of a 'UI.Cockpit'
 * component in the {@link EdgeConfig}, subscribes every channel the layout
 * references, and renders the layout via `<formly-form>`. Provides
 * {@link LiveDataService} as the {@link DataService} so it also works when
 * mounted outside the `live` route.
 */
@Component({
    selector: "oe-cockpit",
    templateUrl: "./cockpit.component.html",
    standalone: false,
    // Note: this build redefines ChangeDetectionStrategy so OnPush is the default.
    // Every other routed component sets Eager explicitly; without it the view would
    // not update after the async load (spinner would never clear).
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: "ion-page" },
    providers: [{ provide: DataService, useClass: LiveDataService }],
    // ViewEncapsulation.None so layout classes (e.g. "cockpit-row") used in the
    // JSON layout reach the fields that Formly creates dynamically. Selectors are
    // scoped under `oe-cockpit` to avoid leaking globally.
    encapsulation: ViewEncapsulation.None,
    styles: `
        oe-cockpit .cockpit-row {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            align-items: stretch;
        }
        oe-cockpit .cockpit-row > * {
            flex: 1 1 200px;
            min-width: 0;
        }
    `,
})
export class CockpitComponent implements OnInit, OnDestroy {

    protected readonly form: FormGroup = new FormGroup({});
    protected readonly model: Record<string, unknown> = {};
    protected fields: FormlyFieldConfig[] = [];
    protected title: string | null = null;
    protected isLoaded: boolean = false;
    protected hasView: boolean = false;

    private readonly service = inject(Service);
    private readonly route = inject(ActivatedRoute);
    private readonly dataService = inject(DataService);
    private subscribedChannels: ChannelAddress[] = [];

    public ngOnInit(): void {
        this.service.getCurrentEdge().then(edge => {
            this.service.getConfig().then(config => {
                const view = CockpitComponent.loadView(config, this.route.snapshot.paramMap.get("cockpitId"));
                this.isLoaded = true;
                if (view == null) {
                    this.hasView = false;
                    return;
                }
                this.hasView = true;
                this.title = view.title ?? null;
                this.fields = view.fields ?? [];
                this.subscribeChannels(edge);
            }).catch(() => {
                this.isLoaded = true;
            });
        }).catch(() => {
            this.isLoaded = true;
        });
    }

    public ngOnDestroy(): void {
        if (this.subscribedChannels.length > 0) {
            this.dataService.unsubscribeFromChannels(this.subscribedChannels);
        }
    }

    private subscribeChannels(edge: Edge): void {
        const addresses = collectCockpitChannels(this.fields)
            .map(address => ChannelAddress.fromStringSafely(address))
            .filter((address): address is ChannelAddress => address != null);
        this.subscribedChannels = addresses;
        if (addresses.length > 0) {
            this.dataService.subscribeChannels(addresses, edge);
        }
    }

    /**
     * Loads the cockpit view from the EdgeConfig.
     *
     * @param config    the EdgeConfig
     * @param cockpitId optional id of a specific 'UI.Cockpit' component; the
     *                  first enabled one is used when null
     * @returns the parsed view, or null if none configured / invalid JSON
     */
    private static loadView(config: EdgeConfig, cockpitId: string | null): CockpitView | null {
        // Read directly from the components map (keyed by id) instead of
        // config.getComponentsByFactory(): the latter relies on the EdgeConfig
        // factory index, which the backend EdgeConfigWorker fails to populate for
        // factories whose bundle was added at runtime (see "Factory definition
        // [...] is missing" warnings). The component instance itself is always
        // present in config.components, including its "layout" property.
        const components = Object.values(config.components)
            .filter(component => component.factoryId === "UI.Cockpit" && component.isEnabled);
        if (components.length === 0) {
            return null;
        }
        const component = cockpitId != null
            ? components.find(candidate => candidate.id === cockpitId) ?? null
            : components[0];
        if (component == null) {
            return null;
        }
        const raw = component.properties["layout"];
        if (raw == null || raw === "") {
            return null;
        }
        try {
            const parsed: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
            if (Array.isArray(parsed)) {
                return { fields: parsed as FormlyFieldConfig[] };
            }
            return parsed as CockpitView;
        } catch (error) {
            console.error("Cockpit: invalid layout JSON", error);
            return null;
        }
    }
}
