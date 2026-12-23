export const ENV = {
  // Use NEXT_PUBLIC_BACKEND_URL for server/proxy routes, fallback to local backend
  // Vercel Preview/Production deployments must have NEXT_PUBLIC_BACKEND_URL set in environment
  BACKEND_URL: process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080',
};
