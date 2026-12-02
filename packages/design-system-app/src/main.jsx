// Helenite imports the built view.js and calls its default export with (root, api). Every screen goes through the route
// (useRoute in App.jsx), so the tab's Back and Forward buttons walk the pages and the components on them.
import "@helenite/ui-kit/ui-kit.css"; // ui-kit's own parts (card grid, posters, picker, calendar strip)
import "./style.css";
import { defineApp } from "./helenite/index.jsx";
import App from "./App.jsx";

export default defineApp(App);
