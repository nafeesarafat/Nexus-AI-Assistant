const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

const standalone = path.join(
    root,
    ".next",
    "standalone"
);

const staticSource = path.join(
    root,
    ".next",
    "static"
);

const staticDestination = path.join(
    standalone,
    ".next",
    "static"
);

const publicSource = path.join(root, "public");
const publicDestination = path.join(standalone, "public");

if (!fs.existsSync(standalone)) {
    throw new Error(
        "Next.js standalone output was not found. Run next build first."
    );
}

if (fs.existsSync(staticSource)) {
    fs.mkdirSync(staticDestination, { recursive: true });

    fs.cpSync(staticSource, staticDestination, {
        recursive: true,
    });
}

if (fs.existsSync(publicSource)) {
    fs.cpSync(publicSource, publicDestination, {
        recursive: true,
    });
}

console.log("NEXUS desktop production assets prepared.");