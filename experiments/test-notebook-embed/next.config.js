/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Transpile the notebook-kit package for browser compatibility
  transpilePackages: ["@observablehq/notebook-kit"],
  webpack: (config) => {
    // Handle ESM modules
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
    };
    return config;
  },
};

module.exports = nextConfig;
