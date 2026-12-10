import { formatNumber } from "@angular/common";
import { FormlyFieldConfig } from "@ngx-formly/core";
import { Converter } from "src/app/shared/components/shared/converter";

/**
 * A customizable cockpit view, defined as data (JSON).
 *
 * <p>Stored per-Edge in the 'layout' property of a 'UI.Cockpit' component and
 * rendered read-only by {@link CockpitComponent} through the Formly pipeline.
 * The layout is a tree of Formly fields: plain `fieldGroup` nodes act as
 * layout containers (styled via `fieldGroupClassName`), leaf nodes use one of
 * the `oe-cockpit-*` display types.
 */
export interface CockpitView {
    /** Optional view title (literal or i18n key). */
    title?: string;
    /** The Formly field tree describing layout and cards. */
    fields: FormlyFieldConfig[];
}

/**
 * Props understood by the read-only cockpit display card types.
 *
 * <p>Carried in a field's `props` (a.k.a. `templateOptions`).
 */
export interface CockpitCardProps {
    /** Literal label or i18n key (translated in the template via the translate pipe). */
    label?: string;
    /** A single channel address, e.g. "_sum/EssSoc". */
    channel?: string;
    /** Multiple channel addresses (e.g. for multi-value cards). */
    channels?: string[];
    /** Unit appended after a numeric value, e.g. "W". */
    unit?: string;
    /** Number of decimals for numeric values. */
    decimals?: number;
    /** Optional ion-icon name shown in front of the label. */
    icon?: string;
    /**
     * Id of the component a card binds to as a whole (e.g. the weather
     * component for `oe-cockpit-weather`). Defaults per card type.
     */
    componentId?: string;
    /**
     * Optional name of a maintained, locale-aware {@link Converter}
     * (see {@link COCKPIT_CONVERTERS}), e.g. "POWER_IN_WATT". When set it takes
     * precedence over `unit`/`decimals`.
     */
    format?: string;
    /** Rows for the multi-value card (`oe-cockpit-values`). */
    items?: CockpitValueItem[];
}

/** One labelled channel row inside an `oe-cockpit-values` card. */
export interface CockpitValueItem {
    /** Literal label or i18n key. */
    label?: string;
    /** Channel address, e.g. "_sum/EssSoc". */
    channel: string;
    /** Optional ion-icon name shown in front of the label. */
    icon?: string;
    /** Named converter (see {@link COCKPIT_CONVERTERS}); takes precedence over unit/decimals. */
    format?: string;
    /** Unit appended after a numeric value. */
    unit?: string;
    /** Number of decimals for numeric values. */
    decimals?: number;
}

/** A single additional consumer node shown around the home in the power-flow card. */
export interface CockpitConsumer {
    /** Literal label or i18n key. */
    label?: string;
    /** ion-icon name for the node. */
    icon?: string;
    /** Power channel of this consumer, e.g. "evcs0/ChargePower". */
    channel: string;
    /**
     * Optional detail route this node links to, relative to the Live base
     * (same namespace as the classic widgets), e.g. "evse/evcs0" or
     * "controller/heatpump/heatPump0". When set, the node becomes clickable.
     */
    link?: string;
}

/**
 * Props for the power-flow card (`oe-cockpit-powerflow`).
 *
 * <p>All channels default to the `_sum` aggregates, so a bare
 * `{ "type": "oe-cockpit-powerflow" }` already works. Override individual
 * channels to bind to specific components, and add `consumers` for extra
 * device nodes around the home.
 */
export interface CockpitPowerflowProps {
    /** Grid power (>0 import, <0 export). Default "_sum/GridActivePower". */
    gridChannel?: string;
    /** Production/PV power (>=0). Default "_sum/ProductionActivePower". */
    productionChannel?: string;
    /** Storage power (>0 discharge, <0 charge). Default "_sum/EssActivePower". */
    essChannel?: string;
    /** Storage state of charge in %. Default "_sum/EssSoc". */
    socChannel?: string;
    /** Total consumption. Default "_sum/ConsumptionActivePower". */
    consumptionChannel?: string;
    /** Optional additional consumer nodes shown around the home. */
    consumers?: CockpitConsumer[];
    /**
     * Whether the main nodes (PV/grid/storage/home) link to their standard
     * detail pages (like the classic energy monitor). Default true.
     */
    showLinks?: boolean;
    /** Override the grid node's detail route (default "common/grid"). */
    gridLink?: string;
    /** Override the PV node's detail route (default "common/production"). */
    productionLink?: string;
    /** Override the storage node's detail route (default "common/storage"). */
    essLink?: string;
    /** Override the home node's detail route (default "common/consumption"). */
    consumptionLink?: string;
}

/** Default `_sum` channels for the power-flow card. */
export const POWERFLOW_DEFAULTS = {
    gridChannel: "_sum/GridActivePower",
    productionChannel: "_sum/ProductionActivePower",
    essChannel: "_sum/EssActivePower",
    socChannel: "_sum/EssSoc",
    consumptionChannel: "_sum/ConsumptionActivePower",
} as const;

/** Default detail routes for the power-flow main nodes (relative to the Live base). */
export const POWERFLOW_DEFAULT_LINKS = {
    grid: "common/grid",
    production: "common/production",
    ess: "common/storage",
    consumption: "common/consumption",
} as const;

/**
 * Resolves every channel address a power-flow card binds to (defaults plus any
 * overrides and configured consumers). Used by both the card and
 * {@link collectCockpitChannels} so the host subscribes exactly these channels.
 *
 * @param props the power-flow props (may be undefined)
 * @returns the distinct channel addresses
 */
export function resolvePowerflowChannels(props: CockpitPowerflowProps | undefined): string[] {
    const p = props ?? {};
    const result = [
        p.gridChannel ?? POWERFLOW_DEFAULTS.gridChannel,
        p.productionChannel ?? POWERFLOW_DEFAULTS.productionChannel,
        p.essChannel ?? POWERFLOW_DEFAULTS.essChannel,
        p.socChannel ?? POWERFLOW_DEFAULTS.socChannel,
        p.consumptionChannel ?? POWERFLOW_DEFAULTS.consumptionChannel,
    ];
    for (const consumer of p.consumers ?? []) {
        if (consumer.channel != null) {
            result.push(consumer.channel);
        }
    }
    return result;
}

/**
 * Formats a raw channel value for display, exactly like the cockpit value cards.
 *
 * <p>Prefers a named, maintained {@link Converter} (locale-aware) when `format`
 * is set; otherwise falls back to `decimals` + `unit`. Returns "-" for missing
 * values (except when a converter handles null itself).
 *
 * @param raw    the raw channel value (or null)
 * @param spec   the formatting spec (`format` / `decimals` / `unit`)
 * @param locale the active locale id
 * @returns the formatted string
 */
export function formatCockpitValue(
    raw: string | number | null,
    spec: Pick<CockpitCardProps, "format" | "decimals" | "unit">,
    locale: string,
): string {
    if (spec.format) {
        const converter = COCKPIT_CONVERTERS[spec.format];
        if (converter) {
            return converter(raw ?? null);
        }
    }
    if (raw == null) {
        return "-";
    }
    let value: string | number = raw;
    if (typeof value === "number" && spec.decimals != null) {
        value = formatNumber(value, locale, `1.0-${spec.decimals}`);
    }
    return spec.unit != null ? `${value} ${spec.unit}` : `${value}`;
}

/**
 * Whitelisted, serializable formatters a cockpit card may reference by name via
 * {@link CockpitCardProps.format}. Each delegates to a maintained
 * {@link Converter} (locale-aware), so cockpit values format exactly like the
 * rest of the (maintained) UI — without compiling any expression from JSON.
 */
export const COCKPIT_CONVERTERS: Readonly<Record<string, Converter>> = {
    POWER_IN_WATT: Converter.POWER_IN_WATT,
    POWER_IN_KILO_WATT: Converter.POWER_IN_KILO_WATT,
    POSITIVE_POWER_IN_W: Converter.POSITIVE_POWER_IN_W,
    TO_PERCENT: Converter.TO_PERCENT,
    TO_WATT_HOURS: Converter.TO_WATT_HOURS,
    TO_KILO_WATT_HOURS: Converter.TO_KILO_WATT_HOURS,
    VOLTAGE_IN_MILLIVOLT_TO_VOLT: Converter.VOLTAGE_IN_MILLIVOLT_TO_VOLT,
    VOLTAGE_TO_VOLT: Converter.VOLTAGE_TO_VOLT,
    CURRENT_IN_MILLIAMPERE_TO_AMPERE: Converter.CURRENT_IN_MILLIAMPERE_TO_AMPERE,
    CURRENT_TO_AMPERE: Converter.CURRENT_TO_AMPERE,
    TEMPERATURE_IN_DEGREES: Converter.TEMPERATURE_IN_DEGREES,
    TO_STRING: Converter.TO_STRING,
};

/**
 * Collects every channel address referenced anywhere in a cockpit field tree.
 *
 * <p>Walks both `fieldGroup` and the alternate `props.fields` child container,
 * reading `props.channel` and `props.channels`. Returned as raw
 * "componentId/channelId" strings; de-duplicated.
 *
 * @param fields the (root) cockpit fields
 * @returns the distinct channel-address strings referenced
 */
export function collectCockpitChannels(fields: FormlyFieldConfig[] | undefined): string[] {
    const result = new Set<string>();
    const walk = (currentFields: FormlyFieldConfig[] | undefined): void => {
        if (currentFields == null) {
            return;
        }
        for (const field of currentFields) {
            const props = (field.props ?? field.templateOptions) as CockpitCardProps | undefined;
            if (props?.channel != null) {
                result.add(props.channel);
            }
            if (props?.channels != null) {
                for (const channel of props.channels) {
                    result.add(channel);
                }
            }
            if (props?.items != null) {
                for (const item of props.items) {
                    if (item.channel != null) {
                        result.add(item.channel);
                    }
                }
            }
            if (field.type === "oe-cockpit-powerflow") {
                for (const channel of resolvePowerflowChannels(props as CockpitPowerflowProps | undefined)) {
                    result.add(channel);
                }
            }
            walk(field.fieldGroup);
            walk((props as { fields?: FormlyFieldConfig[] } | undefined)?.fields);
        }
    };
    walk(fields);
    return Array.from(result);
}
