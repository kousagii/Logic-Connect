import type { NextConfig } from "next";
const config: NextConfig = { poweredByHeader: false, devIndicators: false, reactStrictMode: true, turbopack: { root: process.cwd() } };
export default config;
