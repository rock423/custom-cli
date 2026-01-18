/**
 * Session Manager
 * Manages sessions and checkpoints
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { SessionConfig, SessionState, Checkpoint, CheckpointMetadata } from './types.js';
import { createLogger, Logger } from '../utils/logger.js';

export class SessionManager {
  private config: SessionConfig;
  private currentSession: string | null = null;
  private logger: Logger;

  constructor(config: Partial<SessionConfig> = {}) {
    this.config = {
      sessionDir: config.sessionDir ?? '.ralph/sessions',
      checkpointDir: config.checkpointDir ?? 'checkpoints',
      maxCheckpoints: config.maxCheckpoints ?? 10,
    };
    this.logger = createLogger('session');
  }

  async createSession(sessionId: string): Promise<string> {
    const sessionPath = path.join(this.config.sessionDir, sessionId);

    await fs.mkdir(sessionPath, { recursive: true });
    await fs.mkdir(path.join(sessionPath, 'checkpoints'), { recursive: true });
    await fs.mkdir(path.join(sessionPath, 'logs'), { recursive: true });

    const initialState: SessionState = {
      id: sessionId,
      status: 'created',
      createdAt: new Date().toISOString(),
      checkpoints: [],
    };

    await fs.writeFile(
      path.join(sessionPath, 'state.json'),
      JSON.stringify(initialState, null, 2)
    );

    this.currentSession = sessionId;
    this.logger.info(`Session created: ${sessionId}`);
    return sessionPath;
  }

  async getSession(sessionId: string): Promise<SessionState | null> {
    const statePath = path.join(this.config.sessionDir, sessionId, 'state.json');

    try {
      const content = await fs.readFile(statePath, 'utf-8');
      return JSON.parse(content) as SessionState;
    } catch {
      return null;
    }
  }

  async updateSessionStatus(
    sessionId: string,
    status: SessionState['status']
  ): Promise<void> {
    const state = await this.getSession(sessionId);
    if (!state) return;

    state.status = status;
    state.updatedAt = new Date().toISOString();

    const statePath = path.join(this.config.sessionDir, sessionId, 'state.json');
    await fs.writeFile(statePath, JSON.stringify(state, null, 2));
  }

  async saveCheckpoint(
    orchestratorState: unknown,
    metadata?: Partial<CheckpointMetadata>
  ): Promise<string> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }

    const checkpointId = `checkpoint-${Date.now()}`;
    const checkpointPath = path.join(
      this.config.sessionDir,
      this.currentSession,
      'checkpoints',
      `${checkpointId}.json`
    );

    const checkpoint: Checkpoint = {
      id: checkpointId,
      timestamp: new Date().toISOString(),
      state: orchestratorState,
      metadata: {
        reason: metadata?.reason ?? 'auto',
        description: metadata?.description,
        taskId: metadata?.taskId,
      },
    };

    await fs.writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));

    // Update session state
    const state = await this.getSession(this.currentSession);
    if (state) {
      state.checkpoints.push(checkpointId);
      state.updatedAt = new Date().toISOString();
      const statePath = path.join(this.config.sessionDir, this.currentSession, 'state.json');
      await fs.writeFile(statePath, JSON.stringify(state, null, 2));
    }

    // Cleanup old checkpoints
    await this.cleanupOldCheckpoints();

    this.logger.info(`Checkpoint saved: ${checkpointId}`);
    return checkpointId;
  }

  async loadCheckpoint(checkpointId: string): Promise<unknown> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }

    const checkpointPath = path.join(
      this.config.sessionDir,
      this.currentSession,
      'checkpoints',
      `${checkpointId}.json`
    );

    const content = await fs.readFile(checkpointPath, 'utf-8');
    const checkpoint: Checkpoint = JSON.parse(content);

    this.logger.info(`Checkpoint loaded: ${checkpointId}`);
    return checkpoint.state;
  }

  async listCheckpoints(): Promise<Checkpoint[]> {
    if (!this.currentSession) {
      return [];
    }

    const checkpointsDir = path.join(
      this.config.sessionDir,
      this.currentSession,
      'checkpoints'
    );

    try {
      const files = await fs.readdir(checkpointsDir);
      const checkpoints: Checkpoint[] = [];

      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const content = await fs.readFile(path.join(checkpointsDir, file), 'utf-8');
          checkpoints.push(JSON.parse(content));
        } catch {
          // Skip invalid files
        }
      }

      return checkpoints.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    } catch {
      return [];
    }
  }

  async listSessions(): Promise<SessionState[]> {
    try {
      const dirs = await fs.readdir(this.config.sessionDir, { withFileTypes: true });
      const sessions: SessionState[] = [];

      for (const dir of dirs) {
        if (!dir.isDirectory()) continue;
        const state = await this.getSession(dir.name);
        if (state) {
          sessions.push(state);
        }
      }

      return sessions.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch {
      return [];
    }
  }

  private async cleanupOldCheckpoints(): Promise<void> {
    const checkpoints = await this.listCheckpoints();

    if (checkpoints.length > (this.config.maxCheckpoints ?? 10)) {
      const toDelete = checkpoints.slice(this.config.maxCheckpoints);

      for (const checkpoint of toDelete) {
        const checkpointPath = path.join(
          this.config.sessionDir,
          this.currentSession!,
          'checkpoints',
          `${checkpoint.id}.json`
        );

        try {
          await fs.unlink(checkpointPath);
          this.logger.info(`Deleted old checkpoint: ${checkpoint.id}`);
        } catch {
          // Ignore errors
        }
      }
    }
  }

  async appendLog(level: string, message: string, agentId?: string): Promise<void> {
    if (!this.currentSession) return;

    const logPath = path.join(
      this.config.sessionDir,
      this.currentSession,
      'logs',
      'session.log'
    );

    const timestamp = new Date().toISOString();
    const agentPrefix = agentId ? `[Agent-${agentId}] ` : '';
    const logEntry = `[${timestamp}] [${level.toUpperCase()}] ${agentPrefix}${message}\n`;

    await fs.appendFile(logPath, logEntry);
  }

  setCurrentSession(sessionId: string): void {
    this.currentSession = sessionId;
  }

  getCurrentSession(): string | null {
    return this.currentSession;
  }
}

export * from './types.js';
