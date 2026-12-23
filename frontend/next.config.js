// /** @type {import('next').NextConfig} */
// const nextConfig = {
//     // Keep your existing Next.js configuration here
//     /* config options here */
//     cacheComponents: true,
//     partialPrefetching: true,
//     turbopack: {
//         rules: {
//             "*.css": {
//                 loaders: ["@tailwindcss/turbopack"],
//                 as: "*.css",
//             },
//         },
//     },
// };

// module.exports = nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    distDir: process.env.NEXUS_BUILD_DIR || '.next',
    output: "standalone",
};

module.exports = nextConfig;
