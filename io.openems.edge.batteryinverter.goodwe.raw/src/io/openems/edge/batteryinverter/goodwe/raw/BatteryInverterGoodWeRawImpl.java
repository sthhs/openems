package io.openems.edge.batteryinverter.goodwe.raw;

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
import io.openems.edge.bridge.modbus.api.element.SignedDoublewordElement;
import io.openems.edge.bridge.modbus.api.element.SignedWordElement;
import io.openems.edge.bridge.modbus.api.element.UnsignedWordElement;
import io.openems.edge.bridge.modbus.api.task.FC3ReadRegistersTask;
import io.openems.edge.common.component.OpenemsComponent;
import io.openems.edge.common.taskmanager.Priority;

@Designate(ocd = Config.class, factory = true)
@Component(//
		name = "BatteryInverter.GoodWe.Raw", //
		immediate = true, //
		configurationPolicy = ConfigurationPolicy.REQUIRE //
)
public class BatteryInverterGoodWeRawImpl extends AbstractOpenemsModbusComponent
		implements BatteryInverterGoodWeRaw, ModbusComponent, OpenemsComponent {

	/** Register of the battery voltage [0.1 V]; followed by current and power. */
	protected static final int REGISTER_V_BATTERY1 = 35180;

	@Reference
	private ConfigurationAdmin cm;

	private Config config;

	@Override
	@Reference(policy = ReferencePolicy.STATIC, policyOption = ReferencePolicyOption.GREEDY, cardinality = ReferenceCardinality.MANDATORY)
	protected void setModbus(BridgeModbus modbus) {
		super.setModbus(modbus);
	}

	public BatteryInverterGoodWeRawImpl() {
		super(//
				OpenemsComponent.ChannelId.values(), //
				ModbusComponent.ChannelId.values(), //
				BatteryInverterGoodWeRaw.ChannelId.values() //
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
		// Voltage and current are in 0.1 V / 0.1 A; multiplying by 100 to mV and mA is
		// exact, nothing is truncated. The power is already in W.
		return new ModbusProtocol(this, //
				new FC3ReadRegistersTask(REGISTER_V_BATTERY1, this.config.readPriority(), //
						m(BatteryInverterGoodWeRaw.ChannelId.VOLTAGE, new UnsignedWordElement(REGISTER_V_BATTERY1),
								SCALE_FACTOR_2), //
						m(BatteryInverterGoodWeRaw.ChannelId.CURRENT, new SignedWordElement(REGISTER_V_BATTERY1 + 1),
								SCALE_FACTOR_2), //
						m(BatteryInverterGoodWeRaw.ChannelId.POWER,
								new SignedDoublewordElement(REGISTER_V_BATTERY1 + 2))));
	}

	@Override
	public String debugLog() {
		return "I:" + this.getCurrent().asString() + "|U:" + this.getVoltage().asString() + "|P:"
				+ this.getPower().asString();
	}
}
