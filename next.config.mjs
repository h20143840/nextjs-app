const nextConfig = {
  async rewrites() {
    return [
      {
        // Browser calls /api-proxy/... on our own site,
        // Next.js forwards it to the real API (no CORS check server-to-server)
        source: "/api-proxy/:path*",
        destination: "https://myjamjar.com.au/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
