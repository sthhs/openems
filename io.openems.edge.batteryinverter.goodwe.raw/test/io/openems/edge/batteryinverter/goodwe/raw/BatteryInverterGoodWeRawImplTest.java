package io.openems.edge.batteryinverter.goodwe.raw;

import static io.openems.edge.batteryinverter.goodwe.raw.BatteryInverterGoodWeRaw.ChannelId.CURRENT;
import static io.openems.edge.batteryinverter.goodwe.raw.BatteryInverterGoodWeRaw.ChannelId.POWER;
import static io.openems.edge.batteryinverter.goodwe.raw.BatteryInverterGoodWeRaw.ChannelId.VOLTAGE;

import org.junit.Test;

import io.openems.common.test.DummyConfigurationAdmin;
import io.openems.edge.bridge.modbus.test.DummyModbusBridge;
import io.openems.edge.common.test.AbstractComponentTest.TestCase;
import io.openems.edge.common.test.ComponentTest;

public class BatteryInverterGoodWeRawImplTest {

	@Test
	public void test() throws Exception {
		new ComponentTest(new BatteryInverterGoodWeRawImpl()) //
				.addReference("cm", new DummyConfigurationAdmin()) //
				.addReference("setModbus", new DummyModbusBridge("modbus1") //
						// 35180: 447.9 V, 35181: -0.3 A, 35182-35183: -30 W (two's complement)
						.withRegisters(35180, 4479, 0xFFFD, 0xFFFF, 0xFFE2)) //
				.activate(MyConfig.create() //
						.setId("batteryInverterRaw0") //
						.setModbusId("modbus1") //
						.setModbusUnitId(247) //
						.build()) //
				.next(new TestCase()) //
				.next(new TestCase() //
						.output(VOLTAGE, 447_900) //
						.output(CURRENT, -300) //
						.output(POWER, -30));
	}

}
