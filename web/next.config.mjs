/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  allowedDevOrigins: [
    "*.run.app",
    "*.europe-west1.run.app",
    "ais-dev-zn52nrxwndcc2ngxtr5s5q-279405308704.europe-west1.run.app",
    "ais-pre-zn52nrxwndcc2ngxtr5s5q-279405308704.europe-west1.run.app",
    "localhost",
    "127.0.0.1",
  ],
};

export default nextConfig;
