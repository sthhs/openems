package io.openems.edge.battery.fenecon.home.raw;

import static io.openems.edge.battery.fenecon.home.raw.BatteryFeneconHomeRaw.ChannelId.CURRENT;
import static io.openems.edge.battery.fenecon.home.raw.BatteryFeneconHomeRaw.ChannelId.SOC;
import static io.openems.edge.battery.fenecon.home.raw.BatteryFeneconHomeRaw.ChannelId.TOWER_0_CURRENT;
import static io.openems.edge.battery.fenecon.home.raw.BatteryFeneconHomeRaw.ChannelId.TOWER_0_VOLTAGE;
import static io.openems.edge.battery.fenecon.home.raw.BatteryFeneconHomeRaw.ChannelId.VOLTAGE;

import org.junit.Test;

import io.openems.common.test.DummyConfigurationAdmin;
import io.openems.edge.bridge.modbus.test.DummyModbusBridge;
import io.openems.edge.common.test.AbstractComponentTest.TestCase;
import io.openems.edge.common.test.ComponentTest;

public class BatteryFeneconHomeRawImplTest {

	@Test
	public void test() throws Exception {
		new ComponentTest(new BatteryFeneconHomeRawImpl()) //
				.addReference("cm", new DummyConfigurationAdmin()) //
				.addReference("setModbus", new DummyModbusBridge("modbus0") //
						// 506: 312.4 V, 507: -0.3 A (two's complement), 508: 20.7 %
						.withRegisters(506, 3124, 0xFFFD, 207) //
						// 10010: 312.5 V, 10011: 0.1 A
						.withRegisters(10010, 3125, 1)) //
				.activate(MyConfig.create() //
						.setId("batteryRaw0") //
						.setModbusId("modbus0") //
						.setModbusUnitId(1) //
						.build()) //
				.next(new TestCase()) //
				.next(new TestCase() //
						.output(VOLTAGE, 312_400) //
						.output(CURRENT, -300) //
						.output(SOC, 207) //
						.output(TOWER_0_VOLTAGE, 312_500) //
						.output(TOWER_0_CURRENT, 100));
	}

}
