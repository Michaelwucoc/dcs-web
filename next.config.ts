import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['svg-captcha'],
};

module.exports = {
  allowedDevOrigins: ['172.23.0.102'],
}

export default nextConfig;
