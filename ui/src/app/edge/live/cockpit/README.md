# Customizable Cockpit (read-only, v1)

A customizable "cockpit" screen whose layout is defined as **data (JSON)** and
rendered read-only through the existing Formly pipeline, with live channel
binding. No in-UI editor yet — the layout is authored by hand.

> **Independent of the deprecated flat-widget framework.** This cockpit does
> not use `AbstractFlatWidget`, the per-component flat/modal widgets, the
> `Widgets`/`parseWidgets` registry or the hardcoded switch in
> `live.component.html` (all slated for removal ~March 2027). Its cards are
> plain Formly `FieldType`s that depend only on the data layer
> (`DataService`/`LiveDataService`/`EdgeConfig`) and the maintained `Converter`
> utilities — the same building blocks the new UI uses.

## How it works

- The layout JSON is stored per-Edge in the `layout` property of a `UI.Cockpit`
  component (read from the `EdgeConfig`).
- `CockpitComponent` loads that JSON, collects every referenced channel,
  subscribes them via the route-provided `LiveDataService`, and renders the
  field tree with `<formly-form>`.
- Labels pass through the `translate` pipe, so a `label` may be an i18n key or a
  literal string.
- The view renders inside the standard `<oe-navigation-view>` shell, so it gets
  the usual header / back button.

## Multiple cockpit views

More than one `UI.Cockpit` component can be enabled at the same time — each is an
independent instance (`ui.cockpit0`, `ui.cockpit1`, …) with its own `layout` and
`alias`. The navigation shows one entry per enabled instance (label = the
component `alias`, falling back to "Cockpit"):

- **Single instance**: the entry uses the plain route `cockpit`, which loads the
  first enabled `UI.Cockpit`.
- **Several instances**: each entry uses the explicit route `cockpit/<id>` (e.g.
  `cockpit/ui.cockpit1`) so the matching layout is loaded; `CockpitComponent`
  resolves the `cockpitId` route parameter to that component.

Both routes exist regardless, so a specific view is always reachable directly via
`…/live/cockpit/<id>` even if it is not (yet) in the menu.

## Layout language

Top level ({@link CockpitView}):

```jsonc
{
  "title": "Mein Cockpit",   // optional, literal or i18n key
  "fields": [ /* Formly field tree */ ]
}
```

A `fields` entry is a Formly field. Two kinds:

- **Layout container**: a node with `fieldGroup` (and optional
  `fieldGroupClassName` for styling), no `type`. Children render inside it.
- **Display card**: a leaf node with a `type` and `props`.

### Card types

| `type`                     | Purpose                                   | Relevant `props` |
|----------------------------|-------------------------------------------|------------------|
| `oe-cockpit-value`         | one live channel value                    | `label`, `channel` (`"componentId/channelId"`), `format`, `unit`, `decimals`, `icon` |
| `oe-cockpit-values`        | several labelled live values in one list  | `label` (card header), `items[]` (each: `label`, `channel`, `format`, `unit`, `decimals`, `icon`) |
| `oe-cockpit-energymonitor` | the energy-flow SVG (self-subscribes `_sum`) | — |
| `oe-cockpit-powerflow`     | Home-Assistant-style power-flow (home-centered, with optional consumers) | `gridChannel`, `productionChannel`, `essChannel`, `socChannel`, `consumptionChannel` (all default to `_sum`), `consumers[]` |
| `oe-cockpit-weather`       | the compact weather widget (`<mini-weather>`) | `componentId` (default `"weather0"`) |

`props` fields (see {@link CockpitCardProps}):

- `label` — literal or i18n key (translated in the template).
- `channel` — a single channel address, e.g. `"_sum/EssSoc"`.
- `channels` — multiple channel addresses (collected for subscription).
- `format` — name of a maintained, locale-aware converter (takes precedence
  over `unit`/`decimals`). Allowed names (see `COCKPIT_CONVERTERS` in
  `cockpit.model.ts`): `POWER_IN_WATT`, `POWER_IN_KILO_WATT`,
  `POSITIVE_POWER_IN_W`, `TO_PERCENT`, `TO_WATT_HOURS`, `TO_KILO_WATT_HOURS`,
  `VOLTAGE_IN_MILLIVOLT_TO_VOLT`, `VOLTAGE_TO_VOLT`,
  `CURRENT_IN_MILLIAMPERE_TO_AMPERE`, `CURRENT_TO_AMPERE`,
  `TEMPERATURE_IN_DEGREES`, `TO_STRING`.
- `unit` — appended after a numeric value when no `format` is given, e.g. `"W"`.
- `decimals` — decimal places (locale-aware) when no `format` is given.
- `icon` — ion-icon name shown before the label.
- `componentId` — id of the component a whole-card type binds to (e.g. the
  weather component for `oe-cockpit-weather`, default `"weather0"`).
- `items` — rows for `oe-cockpit-values`; each row has its own `label`,
  `channel` and optional `format`/`unit`/`decimals`/`icon`.

The `cockpit-row` layout class lays its children out side by side (flex, wraps
on narrow screens); use it as `fieldGroupClassName` on a container.

### `oe-cockpit-powerflow`

A read-only power-flow diagram in the spirit of Home Assistant's "Power Flow
Card Plus": a central **home** with **PV** (top), **grid** (left) and **storage**
(bottom, with SoC) around it, plus any number of **consumer** nodes on an arc to
the right. Directed, colour-coded lines show the flow direction (grid
import/export, storage charge/discharge); inactive lines are thin and grey.
Static for now (no animated flow dots). All main channels default to the `_sum`
aggregates and can be overridden:

```jsonc
{
  "type": "oe-cockpit-powerflow",
  "props": {
    // all optional; shown with their defaults:
    "gridChannel": "_sum/GridActivePower",
    "productionChannel": "_sum/ProductionActivePower",
    "essChannel": "_sum/EssActivePower",
    "socChannel": "_sum/EssSoc",
    "consumptionChannel": "_sum/ConsumptionActivePower",
    "consumers": [
      { "label": "Wallbox", "icon": "car-outline", "channel": "evcs0/ChargePower" },
      { "label": "Wärmepumpe", "icon": "thermometer-outline", "channel": "heatPump0/EffectiveElectricPower" }
    ]
  }
}
```

Each `consumers[]` entry: `channel` (required power channel), optional `label`
and `icon` (ion-icon name, default `flash-outline`). Consumers are always drawn
as flowing out of the home. The main node labels (PV/Netz/Speicher/Haus) are
German literals in v1 (i18n keys are a follow-up).

**Detail links.** The main nodes are clickable by default and open the same
detail pages as the classic energy monitor (PV → `common/production`, grid →
`common/grid`, storage → `common/storage`, home → `common/consumption`). Set
`"showLinks": false` to turn that off, or override an individual target via
`gridLink` / `productionLink` / `essLink` / `consumptionLink`. A consumer node
is clickable only when it has a `link`: a route relative to the Live base, in
the same namespace as the classic widgets, e.g.

```jsonc
{ "label": "Wallbox", "icon": "car-outline", "channel": "evcs0/ChargePower", "link": "evse/evcs0" }
```

See `example-layout.json` for a complete example (paste it into a `UI.Cockpit`
component's `layout` property).

## Scope / not yet implemented

- No in-UI drag&drop editor (layout is authored by hand).
- Read-only only — no control/write cards.
- Backend `UI.Cockpit` component and the cockpit route are wired separately.
- Chart card (`oe-cockpit-chart`, via `HistoryUtils.ChartData`) is a planned
  follow-up.
- Expression compilation (`Function(...)`) from the App-Assistant pipeline is
  intentionally **not** used here (injection surface); only static layout +
  channel binding.
