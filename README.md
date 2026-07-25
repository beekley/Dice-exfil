# Dice Exfil (Arcane Extraction)

A retro MUD-style text-based roguelike extraction game built with Next.js, React, and TypeScript. Explore dungeons, roll dice mounted on magical staves, defeat monsters, collect loot, and safely extract back to your stash.

## Getting Started

### Prerequisites
- Node.js 20+
- npm

### Installation & Local Development

```bash
# Install dependencies
npm install

# Run dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Running Tests

Unit tests are written with Vitest and cover core game engine logic (combat, inventory weight, slotting, healing, and extraction).

```bash
npm run test
```

## Building & Deployment

### Local Production Build

```bash
npm run build
npm run start
```

### Deploying to GitHub Pages

This repository includes an automated GitHub Actions workflow at `.github/workflows/nextjs.yml` that builds the static site and deploys it to GitHub Pages whenever changes are pushed to `main`.
