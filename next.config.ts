import type { NextConfig } from "next";

// Every page reads live data from Supabase on each request,
// so we use the classic rendering model with `dynamic = "force-dynamic"`
// on each page instead of Cache Components.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
