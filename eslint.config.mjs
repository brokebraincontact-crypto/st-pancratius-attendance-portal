import nextConfig from "eslint-config-next";

const config = [
  ...nextConfig,
  {
    rules: {
      // The existing client-side Supabase architecture intentionally hydrates from effects.
      "react-hooks/set-state-in-effect": "off",
      // DashboardShell's inline menu renderer shares role-specific props and has no local state.
      "react-hooks/static-components": "off",
    },
  },
];

export default config;
