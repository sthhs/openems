package io.openems.edge.battery.fenecon.home.raw;

import static io.openems.edge.bridge.modbus.api.ElementToChannelConverters.SCALE_FACTOR_2;

import org.osgi.service.cm.ConfigurationAdmin;
import org.osgi.service.component.ComponentContext;
import org.osgi.service.component.annotations.Activate;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.ConfigurationPolicy;
import org.osgi.service.component.annotations.Deactivate;
import org.osgi.service.component.annotations.Reference;
import org.osgi.service.component.annotations.ReferenceCardinality;
import org.osgi.service.component.annotations.ReferencePolicy;
import org.osgi.service.component.annotations.ReferencePolicyOption;
import org.osgi.service.metatype.annotations.Designate;

import io.openems.common.exceptions.OpenemsException;
import io.openems.edge.bridge.modbus.api.AbstractOpenemsModbusComponent;
import io.openems.edge.bridge.modbus.api.BridgeModbus;
import io.openems.edge.bridge.modbus.api.ModbusComponent;
import io.openems.edge.bridge.modbus.api.ModbusProtocol;
import io.openems.edge.bridge.modbus.api.element.SignedWordElement;
import io.openems.edge.bridge.modbus.api.element.UnsignedWordElement;
import io.openems.edge.bridge.modbus.api.task.FC3ReadRegistersTask;
import io.openems.edge.common.component.OpenemsComponent;
import io.openems.edge.common.taskmanager.Priority;

@Designate(ocd = Config.class, factory = true)
@Component(//
		name = "Battery.Fenecon.Home.Raw", //
		immediate = true, //
		configurationPolicy = ConfigurationPolicy.REQUIRE //
)
public class BatteryFeneconHomeRawImpl extends AbstractOpenemsModbusComponent
		implements BatteryFeneconHomeRaw, ModbusComponent, OpenemsComponent {

	/** Register of the battery voltage [0.1 V]; followed by current and SoC. */
	protected static final int REGISTER_VOLTAGE = 506;

	/** Register of the voltage of the first tower [0.1 V]; followed by current. */
	protected static final int REGISTER_TOWER_0_VOLTAGE = 10010;

	@Reference
	private ConfigurationAdmin cm;

	private Config config;

	@Override
	@Reference(policy = ReferencePolicy.STATIC, policyOption = ReferencePolicyOption.GREEDY, cardinality = ReferenceCardinality.MANDATORY)
	protected void setModbus(BridgeModbus modbus) {
		super.setModbus(modbus);
	}

	public BatteryFeneconHomeRawImpl() {
		super(//
				OpenemsComponent.ChannelId.values(), //
				ModbusComponent.ChannelId.values(), //
				BatteryFeneconHomeRaw.ChannelId.values() //
		);
	}

	@Activate
	private void activate(ComponentContext context, Config config) throws OpenemsException {
		this.config = config;
		if (super.activate(context, config.id(), config.alias(), config.enabled(), config.modbusUnitId(), this.cm,
				"Modbus", config.modbus_id())) {
			return;
		}
	}

	@Override
	@Deactivate
	protected void deactivate() {
		super.deactivate();
	}

	@Override
	protected ModbusProtocol defineModbusProtocol() {
		// Raw register values are in 0.1 V / 0.1 A / 0.1 %. Multiplying by 100 to mV
		// and mA is exact; the SoC in 0.1 % is already ‰. Nothing is truncated.
		var protocol = new ModbusProtocol(this, //
				new FC3ReadRegistersTask(REGISTER_VOLTAGE, this.config.readPriority(), //
						m(BatteryFeneconHomeRaw.ChannelId.VOLTAGE, new UnsignedWordElement(REGISTER_VOLTAGE),
								SCALE_FACTOR_2), //
						m(BatteryFeneconHomeRaw.ChannelId.CURRENT, new SignedWordElement(REGISTER_VOLTAGE + 1),
								SCALE_FACTOR_2), //
						m(BatteryFeneconHomeRaw.ChannelId.SOC, new UnsignedWordElement(REGISTER_VOLTAGE + 2))));

		protocol.addTask(new FC3ReadRegistersTask(REGISTER_TOWER_0_VOLTAGE, this.config.readPriority(), //
				m(BatteryFeneconHomeRaw.ChannelId.TOWER_0_VOLTAGE, new UnsignedWordElement(REGISTER_TOWER_0_VOLTAGE),
						SCALE_FACTOR_2), //
				m(BatteryFeneconHomeRaw.ChannelId.TOWER_0_CURRENT, new SignedWordElement(REGISTER_TOWER_0_VOLTAGE + 1),
						SCALE_FACTOR_2)));
		return protocol;
	}

	@Override
	public String debugLog() {
		return "I:" + this.getCurrent().asString() + "|U:" + this.getVoltage().asString() + "|SoC:"
				+ this.getSoc().asString();
	}
}
