import { render } from "solid-js/web";
import { App } from "@/entrypoints/sidepanel/App";
import "@/assets/tailwind.css";
import "./theme.css";

// phones (the site loads the sidebar with ?mobile=1): bigger buttons and "Tap" in the help lines, see theme.css
if (new URLSearchParams(location.search).has("mobile")) document.documentElement.classList.add("dz-m");

render(() => <App />, document.getElementById("root")!);
