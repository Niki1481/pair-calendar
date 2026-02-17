import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app.jsx";
import "./styles.css";
import "@fontsource/marck-script";
import { registerSW } from "./sw-register.js";

registerSW();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
