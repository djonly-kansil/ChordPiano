import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ChordPianoApp } from "../src/components/chordpiano/ChordPianoApp";
import "../src/styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root hilang");

createRoot(root).render(
  <StrictMode>
    <ChordPianoApp />
  </StrictMode>,
);
