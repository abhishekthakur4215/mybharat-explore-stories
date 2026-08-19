import type { NextConfig } from "next";

const appBasePath = "/success-stories";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  basePath: appBasePath,
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_BASE_PATH: appBasePath,
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: appBasePath,
        basePath: false,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
