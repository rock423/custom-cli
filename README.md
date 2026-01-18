# Ralph CLI

Multi-provider LLM agent orchestration CLI with Terminal UI.

Ralph CLI is an autonomous AI development system that orchestrates multiple LLM providers (GLM, Claude) to implement features from a PRD (Product Requirements Document) using an iterative agent-based approach.

## Features

- **Multi-Provider Support**: Switch between GLM (BigModel) and Claude (Anthropic) with a single environment variable
- **Agent Architecture**: Follows Anthropic's harness pattern with Initializer and Coding agents
- **Terminal UI (TUI)**: Real-time dashboard showing progress, agent status, and logs
- **PRD-Based Task Management**: Define user stories in JSON, track progress automatically
- **Self-Learning**: Accumulates patterns and learnings in AGENTS.md
- **Session Management**: Checkpoint and restore sessions
- **Vision Analysis**: Optional screenshot analysis for UI verification

## Installation

```bash
npm install -g ralph-cli
```

Or install locally:

```bash
git clone https://github.com/rock423/custom-cli.git
cd custom-cli
npm install
npm run build
npm link
```

## Quick Start

1. **Initialize** a new Ralph project:

```bash
ralph init --prd
```

2. **Configure** your API keys in `.env`:

```bash
# For GLM (default)
GLM_API_KEY=your_glm_api_key

# For Claude
ANTHROPIC_API_KEY=your_anthropic_api_key
```

3. **Edit** `prd.json` to define your user stories:

```json
{
  "projectName": "My Project",
  "userStories": [
    {
      "id": "US-001",
      "title": "Implement login page",
      "description": "Create a login page with email and password fields",
      "acceptanceCriteria": [
        "Email field with validation",
        "Password field with show/hide toggle",
        "Login button that calls API"
      ],
      "passes": false,
      "priority": 1
    }
  ]
}
```

4. **Start** the orchestrator:

```bash
ralph start
```

## CLI Commands

### `ralph init`

Initialize Ralph CLI in the current directory.

```bash
ralph init [--prd] [--force]
```

Options:
- `--prd`: Create a sample prd.json file
- `-f, --force`: Overwrite existing files

### `ralph start`

Start the agent orchestrator.

```bash
ralph start [options]
```

Options:
- `-p, --provider <provider>`: LLM provider (glm or claude)
- `-m, --model <model>`: Model to use
- `-a, --max-agents <number>`: Maximum parallel agents
- `-i, --max-iterations <number>`: Maximum iterations per task
- `--prd <path>`: Path to PRD file
- `--no-tui`: Disable TUI mode (console output only)
- `--vision`: Enable vision analysis

### `ralph status`

Show current status and progress.

```bash
ralph status
```

### `ralph prd`

PRD management commands.

```bash
# Validate PRD file
ralph prd validate [--path <path>]

# List all user stories
ralph prd list [--path <path>]

# Reset task status
ralph prd reset <taskId> [--path <path>]
ralph prd reset all [--path <path>]
```

## TUI Controls

When running with TUI enabled:

| Key | Action |
|-----|--------|
| `d` | Show Dashboard |
| `l` | Show Logs |
| `a` | Show Agents |
| `t` | Show Tasks |
| `p` | Pause |
| `r` | Resume |
| `c` | Checkpoint |
| `q` | Quit |

## Configuration

### Environment Variables

```bash
# Provider selection (glm or claude)
RALPH_PROVIDER=glm

# GLM Configuration
GLM_API_KEY=your_key
GLM_API_URL=https://open.bigmodel.cn/api/paas/v4

# Claude Configuration
ANTHROPIC_API_KEY=your_key
ANTHROPIC_BASE_URL=https://api.anthropic.com

# Optional settings
RALPH_MAX_AGENTS=3
RALPH_MAX_ITERATIONS=10
RALPH_ENABLE_VISION=false
RALPH_ENABLE_LEARNING=true
```

### Config File

Create `.ralph/config.json`:

```json
{
  "provider": "glm",
  "maxAgents": 3,
  "maxIterationsPerTask": 10,
  "taskDistribution": "priority",
  "enableVision": false,
  "enableLearning": true,
  "checkpointInterval": 5
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        ralph CLI                             │
├─────────────────────────────────────────────────────────────┤
│  Commands: init | start | stop | status | checkpoint | prd  │
├─────────────────────────────────────────────────────────────┤
│                         TUI Layer                            │
│  Dashboard | Agent Grid | Real-time Logs                     │
├─────────────────────────────────────────────────────────────┤
│                    Orchestrator Layer                        │
│  Agent Pool | Task Distribution | Harness Controller         │
├─────────────────────────────────────────────────────────────┤
│                      Agent Layer                             │
│  Initializer Agent | Coding Agent | Vision Agent             │
├─────────────────────────────────────────────────────────────┤
│                    Provider Layer                            │
│  GLM Provider | Claude Provider                              │
├─────────────────────────────────────────────────────────────┤
│                     Tool Registry                            │
│  file_search | file_read | file_write | shell | git          │
└─────────────────────────────────────────────────────────────┘
```

## How It Works

1. **Parse PRD**: Load user stories from prd.json
2. **Initialize Agent**: Analyze task and create implementation plan
3. **Code Agent**: Implement the task using tools (file operations, shell commands)
4. **Iterate**: Continue until task is complete or max iterations reached
5. **Learn**: Record patterns and learnings in AGENTS.md
6. **Checkpoint**: Save session state periodically
7. **Next Task**: Move to the next incomplete task

## Programmatic Usage

```typescript
import { Orchestrator, createProvider } from 'ralph-cli';

const orchestrator = new Orchestrator({
  provider: 'glm',
  maxAgents: 3,
  maxIterationsPerTask: 10,
  workingDir: process.cwd(),
  prdPath: 'prd.json',
});

orchestrator.on('task:complete', ({ taskId, success }) => {
  console.log(`Task ${taskId} ${success ? 'completed' : 'failed'}`);
});

await orchestrator.start();
```

## License

MIT
