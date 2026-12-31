// The app in the Claude artifact: the same screens, over the artifact's own store (src/data-artifact/).
import "./style.css";
import App from "./App.jsx";
import { artifactApi } from "./artifact/api.js";
import { defineApp } from "./helenite/index.jsx";

defineApp(App)(document.getElementById("app"), artifactApi());
