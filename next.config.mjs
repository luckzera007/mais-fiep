/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  poweredByHeader: false,
  // "standalone" gera uma pasta enxuta para Docker (veja o Dockerfile). Ignorado na Vercel.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  serverExternalPackages: ["pg"],
};
