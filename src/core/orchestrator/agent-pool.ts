/**
 * Agent Pool
 * Manages a pool of agents for parallel task execution
 */

import { LLMProvider } from '../../providers/types.js';
import { Tool } from '../../tools/types.js';
import { BaseAgent, InitializerAgent, CodingAgent, VisionAgent } from '../agents/index.js';
import { AgentType, AgentState } from '../agents/types.js';

export interface AgentPoolConfig {
  maxAgents: number;
  provider: LLMProvider;
  tools: Tool[];
  model?: string;
}

export class AgentPool {
  private config: AgentPoolConfig;
  private agents: Map<string, BaseAgent> = new Map();
  private available: Set<string> = new Set();

  constructor(config: AgentPoolConfig) {
    this.config = config;
  }

  createAgent(type: AgentType, id?: string): BaseAgent {
    const agentId = id ?? `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (this.agents.size >= this.config.maxAgents) {
      throw new Error(`Agent pool limit reached (${this.config.maxAgents})`);
    }

    let agent: BaseAgent;

    switch (type) {
      case 'initializer':
        agent = new InitializerAgent({
          id: agentId,
          name: `Initializer ${agentId}`,
          provider: this.config.provider,
          tools: this.config.tools,
          model: this.config.model,
        });
        break;

      case 'coding':
        agent = new CodingAgent({
          id: agentId,
          name: `Coding ${agentId}`,
          provider: this.config.provider,
          tools: this.config.tools,
          model: this.config.model,
        });
        break;

      case 'vision':
        agent = new VisionAgent({
          id: agentId,
          name: `Vision ${agentId}`,
          provider: this.config.provider,
          tools: [],
          model: this.config.model,
        });
        break;

      default:
        throw new Error(`Unknown agent type: ${type}`);
    }

    this.agents.set(agentId, agent);
    this.available.add(agentId);

    return agent;
  }

  getAgent(id: string): BaseAgent | undefined {
    return this.agents.get(id);
  }

  getAvailableAgents(): BaseAgent[] {
    return Array.from(this.available)
      .map(id => this.agents.get(id))
      .filter((a): a is BaseAgent => a !== undefined);
  }

  getAgentsByType(type: AgentType): BaseAgent[] {
    return Array.from(this.agents.values()).filter(a => a.getType() === type);
  }

  getAllAgents(): BaseAgent[] {
    return Array.from(this.agents.values());
  }

  getStates(): AgentState[] {
    return this.getAllAgents().map(a => a.getState());
  }

  markBusy(agentId: string): void {
    this.available.delete(agentId);
  }

  markAvailable(agentId: string): void {
    if (this.agents.has(agentId)) {
      this.available.add(agentId);
    }
  }

  async pauseAll(): Promise<void> {
    await Promise.all(this.getAllAgents().map(a => a.pause()));
  }

  async resumeAll(): Promise<void> {
    await Promise.all(this.getAllAgents().map(a => a.resume()));
  }

  async stopAll(): Promise<void> {
    await Promise.all(this.getAllAgents().map(a => a.stop()));
  }

  removeAgent(id: string): void {
    this.agents.delete(id);
    this.available.delete(id);
  }

  clear(): void {
    this.agents.clear();
    this.available.clear();
  }

  get size(): number {
    return this.agents.size;
  }

  get availableCount(): number {
    return this.available.size;
  }
}
