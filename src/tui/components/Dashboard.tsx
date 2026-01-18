/**
 * Dashboard Component
 */

import React from 'react';
import { Box, Text } from 'ink';
import { ProgressBar } from './ProgressBar.js';
import { AgentStatus } from './AgentStatus.js';
import { TaskList } from './TaskList.js';
import { OrchestratorState } from '../../core/orchestrator/types.js';
import { UserStory } from '../../prd/types.js';

interface DashboardProps {
  state: OrchestratorState;
  tasks?: UserStory[];
}

export const Dashboard: React.FC<DashboardProps> = ({ state, tasks = [] }) => {
  const { progress, agents, currentIteration } = state;

  return (
    <Box flexDirection="column" paddingX={1}>
      {/* Progress Section */}
      <Box flexDirection="column" marginBottom={1}>
        <Text bold color="white">Progress</Text>
        <Box marginTop={1} alignItems="center">
          <ProgressBar
            completed={progress.completed}
            total={progress.total}
            width={40}
          />
          <Box marginLeft={2}>
            <Text color="gray">
              {progress.completed}/{progress.total} tasks
            </Text>
          </Box>
          <Box marginLeft={2}>
            <Text color="gray">
              Iteration: {currentIteration}
            </Text>
          </Box>
        </Box>
      </Box>

      {/* Agents Section */}
      <Box flexDirection="column" marginBottom={1}>
        <Text bold color="white">Agents</Text>
        <Box marginTop={1} flexWrap="wrap">
          {agents.length === 0 ? (
            <Text color="gray">No agents active</Text>
          ) : (
            agents.map((agent) => (
              <AgentStatus key={agent.id} agent={agent} />
            ))
          )}
        </Box>
      </Box>

      {/* Tasks Section */}
      <Box flexDirection="column">
        <Text bold color="white">Tasks</Text>
        <Box marginTop={1}>
          {tasks.length === 0 ? (
            <Text color="gray">No tasks loaded</Text>
          ) : (
            <TaskList
              tasks={tasks}
              currentTaskId={progress.currentTaskId}
              maxVisible={6}
            />
          )}
        </Box>
      </Box>
    </Box>
  );
};
