// Helenite imports the built view.js and calls its default export with (root, api); the web page (web/main.js) calls
// the same function with a browser api.
import "./style.css";
import { defineApp } from "./helenite/index.jsx";
import App from "./App.jsx";

export default defineApp(App);
