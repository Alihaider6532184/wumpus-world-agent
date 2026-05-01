# 🏹 Wumpus World — Knowledge-Based Pathfinding Agent

A web-based dynamic pathfinding agent that navigates a Wumpus World-style grid using **Propositional Logic** and **Resolution Refutation**. The agent receives percepts (Breeze, Stench) as it moves and uses an inference engine to deduce which cells are safe before moving.

![Wumpus World Screenshot](docs/screenshot.png)

---

## 🎯 Features

### Environment
- **Dynamic Grid Sizing**: Configure grid dimensions (4×4 to 12×12)
- **Random Hazard Placement**: Pits and Wumpus randomly placed each episode
- **Percept System**: Breeze (adjacent to pit), Stench (adjacent to Wumpus)

### Inference Engine
- **Knowledge Base (KB)**: Maintains propositional logic rules in CNF
- **TELL Operations**: Converts percept biconditionals to CNF clauses
  - `B₂,₁ ⇔ P₂,₂ ∨ P₃,₁ ∨ P₁,₁` (Breeze rules)
  - `S₂,₁ ⇔ W₂,₂ ∨ W₃,₁ ∨ W₁,₁` (Stench rules)
- **ASK via Resolution Refutation**: Proves `¬P_r_c ∧ ¬W_r_c` by:
  1. Adding negation to KB
  2. Unit Propagation (fast path)
  3. Bounded pairwise resolution
  4. Empty clause = contradiction = proven safe!

### Visualization
- **Color-Coded Grid**: Safe (Green), Frontier (Cyan), Unknown (Gray), Danger (Red)
- **Real-Time Metrics**: Agent steps, inference steps, safe cells, KB clause count
- **KB Log**: Live feed of TELL/ASK operations with syntax highlighting
- **Active Percepts**: Shows current breeze/stench at agent's location

---

## 🛠️ Tech Stack

- **Vanilla JavaScript** (ES Modules)
- **Vite** (Build tool & dev server)
- **CSS3** (Custom dark theme with animations)
- **No external AI libraries** — all logic implemented from scratch

---

## 📐 How the Resolution Engine Works

### 1. CNF Conversion

When the agent visits cell (r,c) and perceives a breeze, the biconditional rule:

```
B_r_c ⇔ P_n1 ∨ P_n2 ∨ P_n3 ∨ P_n4
```

is converted to CNF as:

```
(¬B_r_c ∨ P_n1 ∨ P_n2 ∨ P_n3 ∨ P_n4)  // Breeze implies at least one pit
(¬P_n1 ∨ B_r_c)                          // Each pit implies breeze
(¬P_n2 ∨ B_r_c)
(¬P_n3 ∨ B_r_c)
(¬P_n4 ∨ B_r_c)
```

### 2. Resolution Refutation

To prove a cell (r,c) is safe (no pit):

1. **Negate the goal**: Add `{P_r_c}` to the KB
2. **Unit Propagation**: Resolve unit clauses immediately
   - If `{¬B_r_c}` exists and `(¬B_r_c ∨ P_n1 ∨ ...)` exists → resolve to `(P_n1 ∨ ...)`
   - Continue until no more unit clauses
3. **Pairwise Resolution**: For remaining clauses, resolve complementary literals
4. **Empty clause** (∅) = contradiction = `¬P_r_c` is proven!

### 3. Optimizations

- **Relevance Filtering**: BFS from target proposition to pull only related clauses
- **Unit Propagation**: Handles most deductions in O(n) time
- **Clause Size Bounding**: Skips resolvents > 6 literals (unlikely to lead to proof)
- **Complementary Check**: Only attempts resolution on clause pairs with matching literals

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/wumpus-world-agent.git
cd wumpus-world-agent
npm install
```

### Development

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

### Production Build

```bash
npm run build
```

Output will be in the `dist/` folder.

---

## 🌐 Deployment (Vercel)

1. Push to GitHub
2. Import the repo in [Vercel](https://vercel.com)
3. Framework preset: **Vite**
4. Deploy — it's automatic!

Or use the Vercel CLI:

```bash
npx vercel --prod
```

---

## 📊 Algorithm Performance

| Metric | Before Optimization | After Optimization |
|--------|--------------------|--------------------|
| Inference steps (5×5 grid) | ~145,000 | ~300-6,000 |
| Resolution strategy | Brute-force pairwise | Unit propagation + bounded resolution |
| Clause filtering | None (entire KB) | BFS relevance filtering |

---

## 📁 Project Structure

```
├── index.html              # Main HTML with 3-column layout
├── src/
│   ├── main.js             # App controller & event handling
│   ├── style.css           # Dark cyberpunk theme
│   ├── world.js            # WumpusWorld environment
│   ├── knowledgeBase.js    # KB with CNF & Resolution Refutation
│   ├── agent.js            # Pathfinding agent with frontier exploration
│   └── renderer.js         # DOM rendering & metrics display
├── package.json
├── vite.config.js
└── README.md
```

---

## 🎮 How to Use

1. **Configure**: Set grid rows, columns, and number of pits
2. **Generate World**: Creates a random world with pits and Wumpus
3. **Step**: Move the agent one cell at a time (observe KB reasoning)
4. **Auto-Run**: Let the agent explore automatically at chosen speed
5. **Reset**: Restart the agent on the same world

---

## 📜 License

MIT License — See [LICENSE](LICENSE) for details.
