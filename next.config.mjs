/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // Supabase builds its email links on the Site URL, at /verify?token=...&type=...&redirect_to=...
    // (self-hosted and older setups use /auth/v1/verify). Both have to reach our callback page,
    // otherwise the link in the email lands on a 404 and the account is never confirmed.
    return [
      { source: "/auth/v1/verify", destination: "/auth/confirm" },
      { source: "/verify", destination: "/auth/confirm" },
    ];
  },
  webpack: (config, { isServer }) => {
    // face-api.js / tfjs sometimes references node-only modules
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      os: false,
      encoding: false,
    };
    // Ignore node-specific tfjs backend
    config.resolve.alias = {
      ...config.resolve.alias,
      '@tensorflow/tfjs-node': false,
    };
    return config;
  },
};

export default nextConfig;
