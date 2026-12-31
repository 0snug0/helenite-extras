// The app in Helenite. Once the artifact is published this is a copy of it: a strip says so, and nothing is saved here,
// so that what was entered lives in one place. Your agent brings the data over into the app's database.
import "./style.css";
import link from "./artifact-link.js";
import App from "./App.jsx";
import { asCopy } from "./artifact/copy.js";
import Strip from "./artifact/Strip.jsx";
import { defineApp } from "./helenite/index.jsx";

const mount = defineApp(() => <><Strip link={link} /><App /></>);

// Called with (root, api), or with (host, ctx) as a page of a multi-page app.
export default (root, second) => mount(root, asCopy(second, link));
