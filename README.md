# Interactive Decision Tree Explorer

Electron + TypeScript desktop application for visualizing decision tree traversal with interactive Q&A.

## Features

- Index page with 10 selectable starting questions
- Explorer page with:
  - interactive question answering flow
  - decision tree map with active path highlighting
  - entropy / gini / information gain stats
  - current depth tracking
  - selected-answer history
- Multiple unique decision-tree scenarios loaded from JSON
- Responsive dark glassmorphism-style UI

## Tech Stack

- Electron
- TypeScript
- React (TSX)
- D3.js (tree rendering)

## Project Structure

- `src/main/main.ts` — Electron main process
- `src/renderer/index.html` — Renderer host page
- `src/renderer/app.tsx` — Main React application logic/UI
- `src/renderer/styles.css` — Application styles
- `src/data/treeData.json` — Scenario/question data
- `tsconfig.json` — TypeScript config

## Getting Started

```bash
npm install
npm start
```

## Build Only

```bash
npm run build
```

## App Flow

1. Open **Index Page**
2. Select one of 10 questions
3. Enter **Interactive Explorer**
4. Answer node-by-node while seeing:
   - live model stats
   - active path in the tree map
   - current decision node and confidence

## Notes

- The tree map supports active-path highlighting for the selected traversal.
- The app is configured for local desktop execution via Electron.
