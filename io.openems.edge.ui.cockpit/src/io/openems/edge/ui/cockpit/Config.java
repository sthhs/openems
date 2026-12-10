package io.openems.edge.ui.cockpit;

import org.osgi.service.metatype.annotations.AttributeDefinition;
import org.osgi.service.metatype.annotations.ObjectClassDefinition;

@ObjectClassDefinition(//
		name = "UI Cockpit", //
		description = "Stores a customizable, read-only cockpit layout (JSON) that is rendered by the OpenEMS UI. "
				+ "This component holds no logic; it only persists the layout and makes it appear in the EdgeConfig.")
@interface Config {

	@AttributeDefinition(name = "Component-ID", description = "Unique ID of this Component")
	String id() default "cockpit0";

	@AttributeDefinition(name = "Alias", description = "Human-readable name of this Component; defaults to Component-ID")
	String alias() default "";

	@AttributeDefinition(name = "Is enabled?", description = "Is this Component enabled?")
	boolean enabled() default true;

	@AttributeDefinition(name = "Layout", description = "The cockpit layout as JSON (a Formly field tree, optionally "
			+ "wrapped in { \"title\": ..., \"fields\": [...] }). Rendered read-only by the UI.")
	String layout() default "";

	String webconsole_configurationFactory_nameHint() default "UI Cockpit [{id}]";
}
