import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "../src/index.css";
import "../src/contexts/AuthContext";
import Game from "../src/features/training-evaluation/Game";

// No auth, analytics or production writes in this isolated game fixture: the signed-out context keeps play reporting off.
const Auth = (globalThis as unknown as { __taAuthContext: React.Context<unknown> }).__taAuthContext;
const root = document.getElementById("root");
if (root) createRoot(root).render(<BrowserRouter><Auth.Provider value={{ user: null, profile: null, session: null }}><Game userId="training-isolated-qa" /></Auth.Provider></BrowserRouter>);
