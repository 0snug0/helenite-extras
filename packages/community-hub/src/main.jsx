// Helenite imports the built view.js and calls its default export with (root, api). The web export does the same.
import "./style.css";
import { defineApp } from "./helenite/index.jsx";
import App from "./App.jsx";

export default defineApp(App);
