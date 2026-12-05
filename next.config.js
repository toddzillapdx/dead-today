/** @type {import('next').NextConfig} */
const BASE_PATH = '/dead-today';

const nextConfig = {
  reactStrictMode: true,
  basePath: BASE_PATH,
  // Next prefixes <Link>/<Image> automatically but NOT plain fetch() calls, so
  // expose the base path for client-side API requests.
  env: { NEXT_PUBLIC_BASE_PATH: BASE_PATH },
};

module.exports = nextConfig;
// rebuild trigger
