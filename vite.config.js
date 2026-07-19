import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { csharpRunnerPlugin } from "./vite.csharp-runner.js";

export default defineConfig({
  plugins: [react(), csharpRunnerPlugin()],
});
