/**
 * PM2 process file for CelebBio (mirrors the Vcot-Ecommerce deployment pattern).
 * The frontend proxies /api/* and /uploads/* to the backend, so both run on one server.
 */
module.exports = {
  apps: [
    {
      name: "celebbio-backend",
      cwd: "./backend",
      script: "dist/index.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "4000",
      },
    },
    {
      name: "celebbio-frontend",
      cwd: "./frontend",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        BACKEND_URL: "http://127.0.0.1:4000",
      },
    },
  ],
};
