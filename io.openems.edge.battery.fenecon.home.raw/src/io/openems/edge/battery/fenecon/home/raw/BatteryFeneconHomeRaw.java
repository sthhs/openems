package io.openems.edge.battery.fenecon.home.raw;

import io.openems.common.channel.PersistencePriority;
import io.openems.common.channel.Unit;
import io.openems.common.types.OpenemsType;
import io.openems.edge.common.channel.Doc;
import io.openems.edge.common.channel.value.Value;
import io.openems.edge.common.component.OpenemsComponent;

/**
 * Raw values of the FENECON Home BMS in full resolution.
 *
 * <p>
 * The BMS provides voltage, current and SoC in steps of 0.1 V, 0.1 A and 0.1 %.
 * These Channels keep that resolution by using mV, mA and ‰ (0.1 %).
 */
public interface BatteryFeneconHomeRaw extends OpenemsComponent {

	public enum ChannelId implements io.openems.edge.common.channel.ChannelId {
		/**
		 * Battery voltage (register 506).
		 */
		VOLTAGE(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIVOLT) //
				.persistencePriority(PersistencePriority.HIGH)), //
		/**
		 * Battery current (register 507); same sign as battery0/Current.
		 */
		CURRENT(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIAMPERE) //
				.persistencePriority(PersistencePriority.HIGH)), //
		/**
		 * State of Charge (register 508).
		 */
		SOC(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.THOUSANDTH) //
				.persistencePriority(PersistencePriority.HIGH)), //

		/**
		 * Voltage of tower 1 (register 10010).
		 */
		TOWER_0_VOLTAGE(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIVOLT) //
				.persistencePriority(PersistencePriority.HIGH)), //
		/**
		 * Current of tower 1 (register 10011).
		 */
		TOWER_0_CURRENT(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIAMPERE) //
				.persistencePriority(PersistencePriority.HIGH)), //
		;

		private final Doc doc;

		private ChannelId(Doc doc) {
			this.doc = doc;
		}

		@Override
		public Doc doc() {
			return this.doc;
		}
	}

	/**
	 * Gets the battery current in [mA].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getCurrent() {
		return this.<io.openems.edge.common.channel.IntegerReadChannel>channel(ChannelId.CURRENT).value();
	}

	/**
	 * Gets the battery voltage in [mV].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getVoltage() {
		return this.<io.openems.edge.common.channel.IntegerReadChannel>channel(ChannelId.VOLTAGE).value();
	}

	/**
	 * Gets the State of Charge in [‰].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getSoc() {
		return this.<io.openems.edge.common.channel.IntegerReadChannel>channel(ChannelId.SOC).value();
	}
}
