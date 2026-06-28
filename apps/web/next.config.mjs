/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@stok/shared'],
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
