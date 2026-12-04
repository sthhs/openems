package io.openems.edge.batteryinverter.goodwe.raw;

import io.openems.common.channel.PersistencePriority;
import io.openems.common.channel.Unit;
import io.openems.common.types.OpenemsType;
import io.openems.edge.common.channel.Doc;
import io.openems.edge.common.channel.IntegerReadChannel;
import io.openems.edge.common.channel.value.Value;
import io.openems.edge.common.component.OpenemsComponent;

/**
 * Raw battery values of a GoodWe inverter in full resolution.
 *
 * <p>
 * The inverter provides voltage and current in steps of 0.1 V and 0.1 A and the
 * power in W. These Channels keep that resolution by using mV, mA and W.
 */
public interface BatteryInverterGoodWeRaw extends OpenemsComponent {

	public enum ChannelId implements io.openems.edge.common.channel.ChannelId {
		/**
		 * Battery voltage (register 35180).
		 */
		VOLTAGE(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIVOLT) //
				.persistencePriority(PersistencePriority.HIGH)), //
		/**
		 * Battery current (register 35181); same sign as GoodWe IBattery1.
		 */
		CURRENT(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.MILLIAMPERE) //
				.persistencePriority(PersistencePriority.HIGH)), //
		/**
		 * Battery power (registers 35182-35183); same sign as GoodWe PBattery1
		 * (positive = discharge).
		 */
		POWER(Doc.of(OpenemsType.INTEGER) //
				.unit(Unit.WATT) //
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
	 * Gets the battery voltage in [mV].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getVoltage() {
		return this.<IntegerReadChannel>channel(ChannelId.VOLTAGE).value();
	}

	/**
	 * Gets the battery current in [mA].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getCurrent() {
		return this.<IntegerReadChannel>channel(ChannelId.CURRENT).value();
	}

	/**
	 * Gets the battery power in [W].
	 *
	 * @return the Channel {@link Value}
	 */
	public default Value<Integer> getPower() {
		return this.<IntegerReadChannel>channel(ChannelId.POWER).value();
	}
}
