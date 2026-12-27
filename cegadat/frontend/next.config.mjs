// A böngésző a /api/* kéréseket a Next.js-en keresztül küldi a Node.js backendnek.
const BACKEND = process.env.BACKEND_URL || 'http://localhost:4000';
export default {
  async rewrites() { return [{ source: '/api/:path*', destination: `${BACKEND}/api/:path*` }]; },
};
