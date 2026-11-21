import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "192.168.1.*",
    "10.0.0.*",
    "ultra-genetics-catwalk.ngrok-free.dev",
    "*.ngrok-free.dev",
    "*.ngrok.io",
    '*.trycloudflare.com'
  ],
};

export default nextConfig;