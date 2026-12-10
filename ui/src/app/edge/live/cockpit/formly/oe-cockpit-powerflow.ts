import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { FieldType, FieldTypeConfig } from "@ngx-formly/core";
import { DataService } from "src/app/shared/components/shared/dataservice";
import { CockpitPowerflowProps, formatCockpitValue, POWERFLOW_DEFAULT_LINKS, POWERFLOW_DEFAULTS } from "../cockpit.model";

/** A home-centered energy-flow node (rendered as an HTML icon circle + value). */
interface FlowNode {
    key: string;
    leftPct: number;
    topPct: number;
    icon: string;
    label: string;
    value: string;
    sub?: string;
    color: string;
    /** Detail route (relative to the Live base) opened on click; absent = not clickable. */
    route?: string[];
}

/** A directed connection line between two nodes (in 400x300 view coordinates). */
interface FlowLink {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    active: boolean;
    color: string;
}

/** View-coordinate system (matches the SVG viewBox and the container aspect ratio). */
const VIEW_W = 400;
const VIEW_H = 300;
const HOME = { x: 200, y: 150 };
const POS_PV = { x: 200, y: 48 };
const POS_GRID = { x: 56, y: 150 };
const POS_BATTERY = { x: 200, y: 252 };
/** Consumers sit on a circular arc of this radius to the right of the home (keeps every consumer equidistant). */
const CONSUMER_RADIUS = 150;
/** Intermediate "consumption" node: total consumption flows here from the home, then out to each consumer. */
const POS_VERBRAUCH = { x: 272, y: 150 };

// Match the overall UI palette: neutral node icons/borders, the primary accent
// (the UI's "active bars" colour) for active flow lines.
const NODE_COLOR = "var(--ion-color-medium)";
const FLOW_COLOR = "var(--ion-color-primary)";

/**
 * Read-only power-flow card in the spirit of Home Assistant's "Power Flow Card
 * Plus": a central home with PV (top), grid (left), storage (bottom, with SoC)
 * and optional consumer nodes (right). Directed, colour-coded lines show where
 * power flows; values are live via the (route-provided) {@link DataService}
 * signal. Static for now (no animated flow dots).
 *
 * <p>Formly type `oe-cockpit-powerflow`. All channels default to the `_sum`
 * aggregates; override via props and add `consumers` for extra device nodes.
 */
@Component({
    selector: "oe-cockpit-powerflow",
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false,
    template: `
        <div class="pf-container">
            <svg class="pf-lines" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
                <defs>
                    <marker id="pf-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3"
                            orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L6,3 L0,6 Z" fill="context-stroke"></path>
                    </marker>
                </defs>
                @for (link of view().links; track $index) {
                    <line [attr.x1]="link.x1" [attr.y1]="link.y1" [attr.x2]="link.x2" [attr.y2]="link.y2"
                        [style.stroke]="link.active ? link.color : idleColor"
                        [attr.stroke-width]="link.active ? 3 : 1.5"
                        [attr.marker-end]="link.active ? 'url(#pf-arrow)' : null"></line>
                }
            </svg>
            @for (node of view().nodes; track node.key) {
                <div class="pf-node" [class.pf-clickable]="node.route" [style.left.%]="node.leftPct" [style.top.%]="node.topPct"
                    [attr.role]="node.route ? 'button' : null" [attr.tabindex]="node.route ? 0 : null"
                    (click)="open(node)" (keydown.enter)="open(node)">
                    <div class="pf-circle" [style.border-color]="node.color">
                        <ion-icon [name]="node.icon" [style.color]="node.color"></ion-icon>
                    </div>
                    <div class="pf-label">{{ (node.label || "") | translate }}</div>
                    <div class="pf-value">{{ node.value }}</div>
                    @if (node.sub) {
                        <div class="pf-sub">{{ node.sub }}</div>
                    }
                </div>
            }
        </div>
    `,
    styles: `
        .pf-container {
            position: relative;
            width: 100%;
            max-width: 520px;
            margin: 0 auto;
            aspect-ratio: 4 / 3;
        }
        .pf-lines {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
        }
        .pf-node {
            position: absolute;
            transform: translate(-50%, -50%);
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            width: 92px;
        }
        .pf-circle {
            width: 54px;
            height: 54px;
            border-radius: 50%;
            border: 2px solid;
            display: flex;
            align-items: center;
            justify-content: center;
            background: var(--ion-background-color, #fff);
        }
        .pf-circle ion-icon {
            font-size: 26px;
        }
        .pf-node.pf-clickable {
            cursor: pointer;
        }
        .pf-node.pf-clickable:hover .pf-circle {
            filter: brightness(0.96);
        }
        .pf-node.pf-clickable:hover .pf-label {
            text-decoration: underline;
            opacity: 1;
        }
        .pf-label {
            font-size: 12px;
            opacity: 0.75;
            margin-top: 3px;
        }
        .pf-value {
            font-size: 13px;
            font-weight: 600;
        }
        .pf-sub {
            font-size: 11px;
            opacity: 0.7;
        }
    `,
})
export class OeCockpitPowerflowComponent extends FieldType<FieldTypeConfig> {

    protected readonly idleColor = "var(--ion-color-medium, #b0b0b0)";

    private readonly dataService = inject(DataService);
    private readonly locale = inject(LOCALE_ID);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    /** Navigates to a node's detail route (relative to the Live base), if it has one. */
    protected open(node: FlowNode): void {
        if (node.route) {
            this.router.navigate(node.route, { relativeTo: this.route.parent });
        }
    }

    /** Live nodes and directed links derived from the bound channels. */
    protected readonly view = computed<{ nodes: FlowNode[], links: FlowLink[] }>(() => {
        const props = (this.props ?? {}) as CockpitPowerflowProps;
        const current = this.dataService.currentValue();

        const read = (channel: string): number | null => {
            const raw = current.allComponents[channel];
            if (raw == null) {
                return null;
            }
            return typeof raw === "number" ? raw : Number(raw);
        };
        const watts = (value: number | null): string =>
            formatCockpitValue(value == null ? null : Math.abs(value), { format: "POWER_IN_WATT" }, this.locale);
        const isActive = (value: number | null): boolean => value != null && Math.abs(value) >= 1;
        const seg = (from: { x: number, y: number }, to: { x: number, y: number }, active: boolean, color: string): FlowLink =>
            ({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, active, color });

        const grid = read(props.gridChannel ?? POWERFLOW_DEFAULTS.gridChannel);
        const production = read(props.productionChannel ?? POWERFLOW_DEFAULTS.productionChannel);
        const ess = read(props.essChannel ?? POWERFLOW_DEFAULTS.essChannel);
        const socRaw = read(props.socChannel ?? POWERFLOW_DEFAULTS.socChannel);
        const consumption = read(props.consumptionChannel ?? POWERFLOW_DEFAULTS.consumptionChannel);

        const showLinks = props.showLinks !== false;
        const toRoute = (path: string | undefined): string[] | undefined =>
            path ? path.split("/").filter(segment => segment.length > 0) : undefined;
        const mainRoute = (path: string): string[] | undefined => showLinks ? toRoute(path) : undefined;

        const consumers = props.consumers ?? [];
        const hasConsumers = consumers.length > 0;

        // Arc items = the configured consumers plus a derived "Sonstige" node that
        // bundles the consumption not covered by any configured consumer.
        const consumerSum = consumers.reduce((sum, consumer) => sum + (read(consumer.channel) ?? 0), 0);
        const otherValue = consumption != null ? Math.max(0, consumption - consumerSum) : null;
        const arcItems: { label: string, icon: string, raw: number | null, route?: string[] }[] = [
            ...consumers.map(consumer => ({
                label: consumer.label ?? "",
                icon: consumer.icon ?? "flash-outline",
                raw: read(consumer.channel),
                route: toRoute(consumer.link),
            })),
        ];
        if (hasConsumers) {
            arcItems.push({
                label: "Sonstige",
                icon: "ellipsis-horizontal-outline",
                raw: otherValue,
                route: mainRoute(props.consumptionLink ?? POWERFLOW_DEFAULT_LINKS.consumption),
            });
        }
        const arcCount = arcItems.length;
        const arcY = (index: number): number =>
            arcCount <= 1 ? VIEW_H / 2 : 48 + index * ((VIEW_H - 96) / (arcCount - 1));
        // Same vertical spread, but X derived from a constant radius → all arc nodes lie on one arc around the home.
        const arcPos = (index: number): { x: number, y: number } => {
            const y = arcY(index);
            const dy = y - HOME.y;
            const dx = Math.sqrt(Math.max(0, CONSUMER_RADIUS * CONSUMER_RADIUS - dy * dy));
            return { x: HOME.x + dx, y };
        };

        const nodes: FlowNode[] = [
            { key: "pv", leftPct: POS_PV.x / VIEW_W * 100, topPct: POS_PV.y / VIEW_H * 100, icon: "sunny-outline", label: "PV", value: watts(production), color: NODE_COLOR, route: mainRoute(props.productionLink ?? POWERFLOW_DEFAULT_LINKS.production) },
            { key: "grid", leftPct: POS_GRID.x / VIEW_W * 100, topPct: POS_GRID.y / VIEW_H * 100, icon: "swap-vertical-outline", label: "Netz", value: watts(grid), color: NODE_COLOR, route: mainRoute(props.gridLink ?? POWERFLOW_DEFAULT_LINKS.grid) },
            {
                key: "battery", leftPct: POS_BATTERY.x / VIEW_W * 100, topPct: POS_BATTERY.y / VIEW_H * 100,
                icon: "battery-charging-outline", label: "Speicher", value: watts(ess),
                sub: socRaw != null ? formatCockpitValue(socRaw, { format: "TO_PERCENT" }, this.locale) : undefined, color: NODE_COLOR,
                route: mainRoute(props.essLink ?? POWERFLOW_DEFAULT_LINKS.ess),
            },
            { key: "home", leftPct: HOME.x / VIEW_W * 100, topPct: HOME.y / VIEW_H * 100, icon: "home-outline", label: "Haus", value: watts(consumption), color: NODE_COLOR, route: mainRoute(props.consumptionLink ?? POWERFLOW_DEFAULT_LINKS.consumption) },
            ...(hasConsumers ? [{
                key: "verbrauch",
                leftPct: POS_VERBRAUCH.x / VIEW_W * 100,
                topPct: POS_VERBRAUCH.y / VIEW_H * 100,
                icon: "flash-outline",
                label: "Verbrauch",
                value: watts(consumption),
                color: NODE_COLOR,
                route: mainRoute(props.consumptionLink ?? POWERFLOW_DEFAULT_LINKS.consumption),
            } as FlowNode] : []),
            ...arcItems.map((item, index): FlowNode => ({
                key: "arc" + index,
                leftPct: arcPos(index).x / VIEW_W * 100,
                topPct: arcPos(index).y / VIEW_H * 100,
                icon: item.icon,
                label: item.label,
                value: watts(item.raw),
                color: NODE_COLOR,
                route: item.route,
            })),
        ];

        const links: FlowLink[] = [
            // PV always feeds the home
            seg(POS_PV, HOME, isActive(production), FLOW_COLOR),
            // Grid: import (>0) flows to the home, export (<0) flows out
            grid != null && grid < 0
                ? seg(HOME, POS_GRID, isActive(grid), FLOW_COLOR)
                : seg(POS_GRID, HOME, isActive(grid), FLOW_COLOR),
            // Storage: discharge (>0) feeds the home, charge (<0) is fed from the home
            ess != null && ess < 0
                ? seg(HOME, POS_BATTERY, isActive(ess), FLOW_COLOR)
                : seg(POS_BATTERY, HOME, isActive(ess), FLOW_COLOR),
            // Consumption flows home -> "Verbrauch" node, then out to each arc node (consumers + "Sonstige")
            ...(hasConsumers ? [seg(HOME, POS_VERBRAUCH, isActive(consumption), FLOW_COLOR)] : []),
            ...arcItems.map((item, index): FlowLink =>
                seg(POS_VERBRAUCH, arcPos(index), isActive(item.raw), FLOW_COLOR)),
        ];

        return { nodes, links };
    });
}
