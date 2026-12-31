import { createSignal } from "solid-js";
// a move asked for from outside the sidebar (the Pokémon Changes page); the Moves tab searches it
export const [wantedMove, setWantedMove] = createSignal("");
// the same for an ability (the Pokémon tab filters by it)
export const [wantedAbility, setWantedAbility] = createSignal("");
// a word typed into the Pokemon tab's search ("How to use")
export const [wantedSearch, setWantedSearch] = createSignal("");
