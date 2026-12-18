/** @type {import('next').NextConfig} */
const nextConfig = {
  // Folder build bisa dipisah (mis. menjalankan instance kedua untuk demo)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
  },
  serverExternalPackages: ["tesseract.js", "node-cron"],
};

export default nextConfig;
