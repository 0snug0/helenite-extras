// What a page shows in place of a Mintlify component Helenite does not draw (an API playground, a ParamField, ...).
// The build wires it in for each such tag and warns, naming the file; the rest of the page still shows.
import { callout } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";

export function unsupported(name) {
	const Notice = () => <Part draw={(el) => { callout(el, { tone: "warning", text: `${name} is not shown in Helenite` }); }} deps={[name]} />;
	Notice.displayName = `Unsupported(${name})`;
	return Notice;
}
