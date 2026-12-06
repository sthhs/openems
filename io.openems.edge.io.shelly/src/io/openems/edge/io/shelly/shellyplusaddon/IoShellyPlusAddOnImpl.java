package io.openems.edge.io.shelly.shellyplusaddon;

import static io.openems.common.utils.JsonUtils.getAsJsonObject;
import static io.openems.common.utils.JsonUtils.getAsOptionalBoolean;
import static io.openems.common.utils.JsonUtils.getAsOptionalFloat;
import static java.lang.Math.round;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import org.osgi.service.cm.ConfigurationAdmin;
import org.osgi.service.component.ComponentContext;
import org.osgi.service.component.annotations.Activate;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.ConfigurationPolicy;
import org.osgi.service.component.annotations.Deactivate;
import org.osgi.service.component.annotations.Reference;
import org.osgi.service.metatype.annotations.Designate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import io.openems.common.bridge.http.api.BridgeHttp;
import io.openems.common.bridge.http.api.BridgeHttpFactory;
import io.openems.common.bridge.http.api.HttpResponse;
import io.openems.common.channel.PersistencePriority;
import io.openems.common.channel.Unit;
import io.openems.common.types.OpenemsType;
import io.openems.common.utils.StringUtils;
import io.openems.edge.bridge.http.cycle.HttpBridgeCycleService;
import io.openems.edge.bridge.http.cycle.HttpBridgeCycleServiceDefinition;
import io.openems.edge.common.channel.Channel;
import io.openems.edge.common.channel.ChannelId.ChannelIdImpl;
import io.openems.edge.common.channel.Doc;
import io.openems.edge.common.component.AbstractOpenemsComponent;
import io.openems.edge.common.component.OpenemsComponent;
import io.openems.edge.common.mdns.MDnsDiscovery;
import io.openems.edge.io.shelly.common.ShellyMdnsResolver;
import io.openems.edge.thermometer.api.Thermometer;

@Designate(ocd = Config.class, factory = true)
@Component(//
		name = "IO.Shelly.PlusAddOn", //
		immediate = true, //
		configurationPolicy = ConfigurationPolicy.REQUIRE//
)
public class IoShellyPlusAddOnImpl extends AbstractOpenemsComponent
		implements IoShellyPlusAddOn, Thermometer, OpenemsComponent {

	/** Shelly status keys whose values this component can read. */
	private static final Set<String> KNOWN_PREFIXES = Set.of(//
			"temperature", "humidity", "voltmeter", "input");

	private static final String TEMPERATURE_PREFIX = "temperature:";

	private final Logger log = LoggerFactory.getLogger(IoShellyPlusAddOnImpl.class);

	/** Dynamically created sensor channels, keyed by Shelly status key (e.g. "temperature:100"). */
	private final Map<String, Channel<?>> sensorChannels = new TreeMap<>();

	/** Poll {@code Shelly.GetStatus} every so many cycles. */
	private static final int POLL_CYCLE = 2;

	private boolean autoDetect;
	private Set<String> additionalSensors = Set.of();
	private Set<String> excludedSensors = Set.of();

	/** Provides the {@link Thermometer} channel. */
	private boolean thermometerEnabled;
	/** Configured Thermometer sensor key; blank = first detected temperature sensor. */
	private String thermometerSensor = "";
	/**
	 * The sensor key that currently feeds the {@link Thermometer} channel; null if
	 * none.
	 */
	private volatile String activeThermometerKey = null;

	@Reference
	protected volatile ConfigurationAdmin configurationAdmin;
	@Reference
	private MDnsDiscovery mDnsDiscovery;
	@Reference
	private BridgeHttpFactory httpBridgeFactory;
	@Reference
	private HttpBridgeCycleServiceDefinition httpBridgeCycleServiceDefinition;
	private BridgeHttp httpBridge;
	private HttpBridgeCycleService cycleService;
	private ShellyMdnsResolver mdnsResolver;

	private String baseUrl;
	private String lastKnownIp;
	private volatile boolean activated;

	public IoShellyPlusAddOnImpl() {
		super(//
				OpenemsComponent.ChannelId.values(), //
				Thermometer.ChannelId.values(), //
				IoShellyPlusAddOn.ChannelId.values());
	}

	@Activate
	protected synchronized void activate(ComponentContext context, Config config) {
		super.activate(context, config.id(), config.alias(), config.enabled());
		this.autoDetect = config.autoDetect();
		this.additionalSensors = new HashSet<>(Arrays.asList(config.additionalSensors()));
		this.excludedSensors = new HashSet<>(Arrays.asList(config.excludedSensors()));
		this.thermometerEnabled = config.thermometerEnabled();
		this.thermometerSensor = StringUtils.isNullOrBlank(config.thermometerSensor()) //
				? "" //
				: config.thermometerSensor().trim();
		this.activeThermometerKey = null;
		this.httpBridge = this.httpBridgeFactory.get();
		this.cycleService = this.httpBridge.createService(this.httpBridgeCycleServiceDefinition);
		this.activated = true;

		if (!this.isEnabled()) {
			return;
		}

		final var ip = config.ip();
		final var mdnsName = config.mdnsName();
		if (!StringUtils.isNullOrBlank(mdnsName)) {
			// mDNS configured: fall back to the configured IP until mDNS resolves.
			if (!StringUtils.isNullOrBlank(ip)) {
				this.lastKnownIp = ip;
				this.subscribe(ip);
			}
			this.mdnsResolver = new ShellyMdnsResolver(mdnsName, this.mDnsDiscovery, this::onIpAddressResolved);
			this.mdnsResolver.subscribe();

		} else if (!StringUtils.isNullOrBlank(ip)) {
			this.subscribe(ip);

		} else {
			this.logWarn(this.log, "No valid IP or MDNS Name configured.");
			this._setSlaveCommunicationFailed(true);
		}
	}

	@Override
	@Deactivate
	protected synchronized void deactivate() {
		this.activated = false;
		if (this.mdnsResolver != null) {
			this.mdnsResolver.unsubscribe();
			this.mdnsResolver = null;
		}
		if (this.httpBridge != null) {
			this.httpBridgeFactory.unget(this.httpBridge);
			this.httpBridge = null;
		}
		super.deactivate();
	}

	/**
	 * Handles a resolved (or lost) mDNS IP address: a new IP is persisted to the
	 * configuration (triggering a re-activation), an unchanged IP simply keeps the
	 * current subscription, and a lost connection falls back to the last known IP.
	 *
	 * @param ipAddress the resolved IP address, or {@code null} if the service was
	 *                  removed
	 */
	private synchronized void onIpAddressResolved(String ipAddress) {
		if (!StringUtils.isNullOrBlank(ipAddress)) {
			if (ipAddress.equals(this.lastKnownIp)) {
				this.subscribe(ipAddress);
			} else {
				this.lastKnownIp = ipAddress;
				if (OpenemsComponent.updateConfigurationProperty(this.configurationAdmin, this.servicePid(), "ip",
						ipAddress)) {
					this.logInfo(this.log, "Persisted last valid IP [" + ipAddress + "] for [" + this.id()
							+ "]. Component will be re-activated.");
				} else {
					this.subscribe(ipAddress);
				}
			}

		} else if (this.lastKnownIp != null) {
			this.logInfo(this.log, "mDNS connection lost. Falling back to last known IP [" + this.lastKnownIp + "]");
			this.subscribe(this.lastKnownIp);
		}
	}

	/**
	 * Subscribes the cyclic {@code Shelly.GetStatus} poll to the given IP address,
	 * replacing any previous subscription. Does nothing if already subscribed to
	 * this IP.
	 *
	 * @param ip the device IP address
	 */
	private synchronized void subscribe(String ip) {
		if (!this.activated) {
			return;
		}
		final var newBaseUrl = "http://" + ip;
		if (newBaseUrl.equals(this.baseUrl)) {
			return; // already subscribed to this IP
		}
		this.cycleService.removeAllCycleEndpoints();
		this.baseUrl = newBaseUrl;
		this.cycleService.subscribeJsonCycle(POLL_CYCLE, this.baseUrl + "/rpc/Shelly.GetStatus",
				this::processHttpResult);
	}

	private void processHttpResult(HttpResponse<JsonElement> result, Throwable error) {
		this._setSlaveCommunicationFailed(result == null);

		if (error != null) {
			this.logDebug(this.log, error.getMessage());
			// keep known sensor channels; mark them as unknown
			this.sensorChannels.values().forEach(c -> c.setNextValue(null));
			this._setTemperature(null);
			return;
		}

		final JsonObject status;
		try {
			status = getAsJsonObject(result.data());
		} catch (Exception e) {
			this.logDebug(this.log, e.getMessage());
			this._setTemperature(null);
			return;
		}

		// Decide which sensor feeds the Thermometer channel in this cycle.
		this.activeThermometerKey = this.resolveThermometerKey(status);

		// Auto-detection: every reported sensor key, unless excluded.
		if (this.autoDetect) {
			for (var entry : status.entrySet()) {
				this.readSensor(status, entry.getKey());
			}
		}
		// Forced sensors (manual override): always read, even if auto-detection is off
		// or the device did not report them in this cycle.
		for (var key : this.additionalSensors) {
			this.readSensor(status, key);
		}
		// The Thermometer sensor must always be read, even if auto-detection is off
		// and it is not listed as additional sensor.
		final var thermoKey = this.activeThermometerKey;
		if (thermoKey != null && !this.autoDetect && !this.additionalSensors.contains(thermoKey)) {
			this.readSensor(status, thermoKey);
		}
		// Thermometer enabled, but no matching sensor available: mark as unknown.
		if (this.thermometerEnabled && thermoKey == null) {
			this._setTemperature(null);
		}
	}

	/**
	 * Determines the status key of the sensor that feeds the {@link Thermometer}
	 * channel: the configured key, or - if none is configured - the detected
	 * temperature sensor with the lowest ID.
	 *
	 * @param status the full {@code Shelly.GetStatus} response
	 * @return the key; null if the Thermometer is disabled or no sensor is found
	 */
	private String resolveThermometerKey(JsonObject status) {
		if (!this.thermometerEnabled) {
			return null;
		}
		if (!this.thermometerSensor.isEmpty()) {
			return this.thermometerSensor;
		}
		String best = null;
		int bestId = Integer.MAX_VALUE;
		for (var entry : status.entrySet()) {
			final var key = entry.getKey();
			if (!key.startsWith(TEMPERATURE_PREFIX) || this.excludedSensors.contains(key)
					|| !entry.getValue().isJsonObject()) {
				continue;
			}
			try {
				final var id = Integer.parseInt(key.substring(TEMPERATURE_PREFIX.length()));
				if (id < bestId) {
					bestId = id;
					best = key;
				}
			} catch (NumberFormatException e) {
				// ignore unexpected key format
			}
		}
		return best;
	}

	/**
	 * Reads a single sensor identified by its Shelly status key (e.g.
	 * "temperature:100") and writes its value into the matching channel. The
	 * channel is created on first sight. Does nothing for keys that are not
	 * sensors or that are excluded.
	 *
	 * <p>
	 * If the key is the active Thermometer sensor, the temperature is additionally
	 * written to the {@link Thermometer} channel.
	 *
	 * @param status the full {@code Shelly.GetStatus} response
	 * @param key    the sensor's status key
	 */
	private void readSensor(JsonObject status, String key) {
		if (this.excludedSensors.contains(key)) {
			return;
		}
		final var colon = key.indexOf(':');
		if (colon < 0 || !KNOWN_PREFIXES.contains(key.substring(0, colon))) {
			return;
		}
		final var isThermometer = key.equals(this.activeThermometerKey);

		if (!status.has(key) || !status.get(key).isJsonObject()) {
			// forced sensor currently not reported by the device
			var existing = this.sensorChannels.get(key);
			if (existing != null) {
				existing.setNextValue(null);
			}
			if (isThermometer) {
				this._setTemperature(null);
			}
			return;
		}

		try {
			final var sensor = getAsJsonObject(status, key);
			final var prefix = key.substring(0, colon);
			switch (prefix) {
			case "temperature" -> {
				final var tC = getAsOptionalFloat(sensor, "tC");
				if (tC.isPresent()) {
					final int dC = round(tC.get() * 10);
					this.getOrCreateChannel(key, OpenemsType.INTEGER, Unit.DEZIDEGREE_CELSIUS).setNextValue(dC);
					if (isThermometer) {
						this._setTemperature(dC);
					}
				} else if (isThermometer) {
					this._setTemperature(null);
				}
			}
			case "humidity" -> getAsOptionalFloat(sensor, "rh").ifPresent(
					v -> this.getOrCreateChannel(key, OpenemsType.INTEGER, Unit.PERCENT).setNextValue(round(v)));
			case "voltmeter" -> getAsOptionalFloat(sensor, "voltage").ifPresent(v -> this
					.getOrCreateChannel(key, OpenemsType.INTEGER, Unit.MILLIVOLT).setNextValue(round(v * 1000)));
			case "input" -> {
				if (sensor.has("state")) { // digital input
					getAsOptionalBoolean(sensor, "state").ifPresent(
							v -> this.getOrCreateChannel(key, OpenemsType.BOOLEAN, Unit.NONE).setNextValue(v));
				} else if (sensor.has("percent")) { // analog input
					getAsOptionalFloat(sensor, "percent").ifPresent(
							v -> this.getOrCreateChannel(key, OpenemsType.INTEGER, Unit.PERCENT).setNextValue(round(v)));
				}
			}
			default -> {
				// not reached: prefix was validated against KNOWN_PREFIXES
			}
			}
		} catch (Exception e) {
			this.logDebug(this.log, e.getMessage());
			if (isThermometer) {
				this._setTemperature(null);
			}
		}
	}

	/**
	 * Returns the channel for a sensor key, creating it on first sight. The
	 * Channel-ID is derived from the status key, e.g. "temperature:100" becomes
	 * "TEMPERATURE_100".
	 *
	 * @param key  the Shelly status key
	 * @param type the channel's data type
	 * @param unit the channel's unit
	 * @return the (possibly newly created) channel
	 */
	private synchronized Channel<?> getOrCreateChannel(String key, OpenemsType type, Unit unit) {
		return this.sensorChannels.computeIfAbsent(key, k -> {
			final var channelId = new ChannelIdImpl(//
					k.replace(':', '_').toUpperCase(Locale.ENGLISH), //
					Doc.of(type).unit(unit).persistencePriority(PersistencePriority.HIGH));
			return this.addChannel(channelId);
		});
	}

	@Override
	public String debugLog() {
		if (this.sensorChannels.isEmpty()) {
			return "No sensors";
		}
		var b = new StringBuilder();
		var first = true;
		for (var e : this.sensorChannels.entrySet()) {
			if (!first) {
				b.append("|");
			}
			b.append(e.getKey()).append(":").append(e.getValue().value().asString());
			first = false;
		}
		return b.toString();
	}

}
