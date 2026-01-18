/**
 * Agent Status Component
 */

import React from 'react';
import { Box, Text } from 'ink';
import Spinner from 'ink-spinner';
import { AgentState } from '../../core/agents/types.js';

interface AgentStatusProps {
  agent: AgentState;
}

export const AgentStatus: React.FC<AgentStatusProps> = ({ agent }) => {
  const getStatusIndicator = () => {
    switch (agent.status) {
      case 'working':
        return <Spinner type="dots" />;
      case 'idle':
        return <Text color="gray">○</Text>;
      case 'paused':
        return <Text color="yellow">⏸</Text>;
      case 'completed':
        return <Text color="green">✓</Text>;
      case 'error':
        return <Text color="red">✗</Text>;
      default:
        return <Text color="gray">?</Text>;
    }
  };

  const getStatusColor = () => {
    const colors: Record<string, string> = {
      working: 'green',
      idle: 'gray',
      paused: 'yellow',
      completed: 'cyan',
      error: 'red',
    };
    return colors[agent.status] || 'gray';
  };

  return (
    <Box marginRight={2}>
      <Box marginRight={1}>{getStatusIndicator()}</Box>
      <Text color={getStatusColor()}>{agent.type}-{agent.id.slice(-4)}</Text>
      {agent.currentTask && (
        <Text color="cyan" dimColor> ({agent.currentTask})</Text>
      )}
      {agent.iteration > 0 && (
        <Text color="gray" dimColor> [iter:{agent.iteration}]</Text>
      )}
    </Box>
  );
};
