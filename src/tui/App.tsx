/**
 * Main TUI Application
 */

import React, { useState, useEffect } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { Header } from './components/Header.js';
import { Dashboard } from './components/Dashboard.js';
import { LogPane, LogEntry } from './components/LogPane.js';
import { ControlBar } from './components/ControlBar.js';
import { Orchestrator } from '../core/orchestrator/index.js';
import { OrchestratorState } from '../core/orchestrator/types.js';
import { UserStory } from '../prd/types.js';

type View = 'dashboard' | 'logs' | 'agents' | 'tasks';

interface AppProps {
  orchestrator: Orchestrator;
  provider: string;
}

export const App: React.FC<AppProps> = ({ orchestrator, provider }) => {
  const { exit } = useApp();
  const [view, setView] = useState<View>('dashboard');
  const [state, setState] = useState<OrchestratorState>(orchestrator.getState());
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [tasks, _setTasks] = useState<UserStory[]>([]);

  // Subscribe to orchestrator events
  useEffect(() => {
    const handlers = {
      start: (newState: OrchestratorState) => {
        setState(newState);
        addLog('info', `Session started: ${newState.sessionId}`);
      },
      progress: () => {
        setState(orchestrator.getState());
      },
      'task:start': ({ taskId, agentId }: { taskId: string; agentId: string }) => {
        setState(orchestrator.getState());
        addLog('info', `Task ${taskId} started`, agentId);
      },
      'task:complete': ({ taskId, success }: { taskId: string; success: boolean }) => {
        setState(orchestrator.getState());
        addLog(success ? 'success' : 'warning', `Task ${taskId} ${success ? 'completed' : 'failed'}`);
      },
      iteration: ({ iteration }: { iteration: number }) => {
        setState(orchestrator.getState());
        addLog('info', `Iteration ${iteration}`);
      },
      checkpoint: (id: string) => {
        addLog('info', `Checkpoint saved: ${id}`);
      },
      pause: () => {
        setState(orchestrator.getState());
        addLog('warning', 'Orchestrator paused');
      },
      resume: () => {
        setState(orchestrator.getState());
        addLog('info', 'Orchestrator resumed');
      },
      stop: () => {
        setState(orchestrator.getState());
        addLog('warning', 'Orchestrator stopped');
      },
      complete: () => {
        setState(orchestrator.getState());
        addLog('success', 'All tasks completed!');
      },
      error: (err: Error) => {
        setState(orchestrator.getState());
        addLog('error', err.message);
      },
    };

    // Register handlers
    Object.entries(handlers).forEach(([event, handler]) => {
      orchestrator.on(event as any, handler as any);
    });

    // Cleanup
    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        orchestrator.off(event as any, handler as any);
      });
    };
  }, [orchestrator]);

  const addLog = (level: LogEntry['level'], message: string, agentId?: string) => {
    setLogs(prev => [...prev.slice(-100), {
      timestamp: new Date(),
      level,
      agentId,
      message,
    }]);
  };

  // Handle keyboard input
  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) {
      orchestrator.stop().then(() => exit());
    }
    if (input === 'd') setView('dashboard');
    if (input === 'l') setView('logs');
    if (input === 'a') setView('agents');
    if (input === 't') setView('tasks');
    if (input === 'p') orchestrator.pause();
    if (input === 'r') orchestrator.resume();
    if (input === 'c') orchestrator.checkpoint();
  });

  return (
    <Box flexDirection="column" width="100%">
      <Header
        sessionId={state.sessionId}
        status={state.status}
        provider={provider}
      />

      <Box flexGrow={1} minHeight={15}>
        {view === 'dashboard' && (
          <Dashboard state={state} tasks={tasks} />
        )}
        {view === 'logs' && (
          <LogPane logs={logs} maxLines={20} />
        )}
        {view === 'agents' && (
          <Box flexDirection="column" paddingX={1}>
            <Box flexDirection="column">
              {state.agents.map(agent => (
                <Box key={agent.id} marginBottom={1}>
                  <Box flexDirection="column" borderStyle="single" paddingX={1}>
                    <Box>
                      <Text bold color="cyan">{agent.type}</Text>
                      <Text color="gray"> - {agent.id}</Text>
                    </Box>
                    <Box>
                      <Text color="gray">Status: </Text>
                      <Text color={agent.status === 'working' ? 'green' : 'gray'}>{agent.status}</Text>
                    </Box>
                    <Box>
                      <Text color="gray">Iteration: </Text>
                      <Text>{agent.iteration}</Text>
                    </Box>
                    {agent.currentTask && (
                      <Box>
                        <Text color="gray">Task: </Text>
                        <Text color="cyan">{agent.currentTask}</Text>
                      </Box>
                    )}
                    {agent.lastError && (
                      <Box>
                        <Text color="gray">Error: </Text>
                        <Text color="red">{agent.lastError}</Text>
                      </Box>
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        )}
        {view === 'tasks' && (
          <Box flexDirection="column" paddingX={1}>
            <Box flexDirection="column">
              {tasks.map(task => (
                <Box key={task.id} marginBottom={1}>
                  <Text color={task.passes ? 'green' : 'gray'}>{task.passes ? '✓' : '○'}</Text>
                  <Text color="white"> {task.id}</Text>
                  <Text color="gray"> - {task.title}</Text>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Box>

      <ControlBar />
    </Box>
  );
};
