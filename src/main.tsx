import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerAppWorker } from './lib/registerAppWorker';
import { installChunkRecovery, warmPages } from './lib/chunkRecovery';

installChunkRecovery();
registerAppWorker();

createRoot(document.getElementById("root")!).render(<App />);
warmPages();
