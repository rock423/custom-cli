/**
 * Header Component
 */

import React from 'react';
import { Box, Text } from 'ink';
import { OrchestratorStatus } from '../../core/orchestrator/types.js';

interface HeaderProps {
  sessionId: string;
  status: OrchestratorStatus;
  provider?: string;
}

export const Header: React.FC<HeaderProps> = ({ sessionId, status, provider }) => {
  const getStatusColor = () => {
    const colors: Record<OrchestratorStatus, string> = {
      idle: 'gray',
      running: 'green',
      paused: 'yellow',
      stopping: 'red',
      completed: 'cyan',
      error: 'red',
    };
    return colors[status] || 'gray';
  };

  return (
    <Box
      borderStyle="single"
      paddingX={1}
      marginBottom={1}
      justifyContent="space-between"
    >
      <Box>
        <Text bold color="cyan">RALPH CLI</Text>
        <Text color="gray"> v1.0.0</Text>
      </Box>
      <Box>
        <Text color="gray">Session: </Text>
        <Text color="white">{sessionId.slice(-12)}</Text>
      </Box>
      {provider && (
        <Box>
          <Text color="gray">Provider: </Text>
          <Text color="magenta">{provider}</Text>
        </Box>
      )}
      <Box>
        <Text color={getStatusColor()}>[{status.toUpperCase()}]</Text>
      </Box>
    </Box>
  );
};
