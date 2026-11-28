import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Actions sets VITE_BASE_PATH to "/<repo>/" for project Pages sites.
  base: process.env.VITE_BASE_PATH || "/",
});
