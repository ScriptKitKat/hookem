import { networkInterfaces } from 'node:os'

// Next's dev server also validates the Origin on script and hot-reload requests.
// Allow this computer's LAN addresses so phones can hydrate the rendered pages.
const localDevOrigins = [...new Set(
  Object.values(networkInterfaces()).flatMap((addresses) =>
    (addresses ?? [])
      .filter((address) => !address.internal && address.family === 'IPv4')
      .map((address) => address.address),
  ),
)]

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: localDevOrigins,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
