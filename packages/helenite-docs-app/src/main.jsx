// Helenite imports the built view.js and calls its default export with (root, api). Published at a name.helenite.app
// address, the same module runs there.
import "./style.css";
import { defineApp } from "./helenite/index.jsx";
import App from "./App.jsx";

export default defineApp(App);
