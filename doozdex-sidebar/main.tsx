import { render } from "solid-js/web";
import { App } from "@/entrypoints/sidepanel/App";
import "@/assets/tailwind.css";
import "./theme.css";

render(() => <App />, document.getElementById("root")!);
