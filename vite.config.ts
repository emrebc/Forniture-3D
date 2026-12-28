import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react()],
  test: { include: ["tests/**/*.test.ts"] },
  build:
    mode === "offline"
      ? { outDir: "dist/portable", chunkSizeWarningLimit: 1100 }
      : {
          chunkSizeWarningLimit: 750,
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  { name: "three", test: /node_modules[\\/]three[\\/]/ },
                  {
                    name: "react",
                    test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
                  },
                ],
              },
            },
          },
        },
}));
