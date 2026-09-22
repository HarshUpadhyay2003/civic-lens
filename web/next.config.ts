import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow LAN development testing without HMR cross-origin warnings
  allowedDevOrigins: ["0.0.0.0", "localhost", "127.0.0.1", "192.168.1.*", "10.0.0.*"],
};

export default nextConfig;
