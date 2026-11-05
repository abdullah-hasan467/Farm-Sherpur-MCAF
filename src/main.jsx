import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { initSync } from "./sync";
import "./fonts";
import "./styles.css";
import "./public.css";
initSync().finally(() =>
  createRoot(document.getElementById("root")).render(
    <HashRouter>
      <App />
    </HashRouter>,
  ),
);

// Hasan
