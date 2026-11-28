const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api-proxy/:path*",
        destination: "https://myjamjar.com.au/v1/:path*",
      },
    ];
  },
};

export default nextConfig;
