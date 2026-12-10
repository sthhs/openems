package io.openems.edge.ui.cockpit;

import io.openems.edge.common.channel.Doc;
import io.openems.edge.common.component.OpenemsComponent;

/**
 * A logic-free {@link OpenemsComponent} that stores a customizable, read-only
 * cockpit layout (JSON) in its configuration. The layout is read from the
 * EdgeConfig by the OpenEMS UI and rendered there; this component itself does
 * nothing at runtime.
 */
public interface Cockpit extends OpenemsComponent {

	public enum ChannelId implements io.openems.edge.common.channel.ChannelId {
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

}
