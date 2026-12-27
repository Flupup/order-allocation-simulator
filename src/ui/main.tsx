import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { prepare } from "./data";
import { parseRoute } from "./route";
import "./styles.css";

prepare(parseRoute(window.location.hash));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
