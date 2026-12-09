import { createFileRoute } from "@tanstack/react-router";
import { ChordPianoApp } from "@/components/chordpiano/ChordPianoApp";

export const Route = createFileRoute("/")({ component: ChordPianoApp });
