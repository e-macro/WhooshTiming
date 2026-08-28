import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.formula1.com",
      },
      {
        protocol: "https",
        hostname: "www.formula1.com",
      },
    ],
  },
  redirects() {
    return [
      {
        source: '/races/:slug',
        destination: '/events', //we had slug as session_key, not meeting_key, so its more reasonable to redirect to events list
        permanent: true
      }
    ]
  }
};

export default nextConfig;
