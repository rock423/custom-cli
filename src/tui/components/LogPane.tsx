/**
 * Log Pane Component
 */

import React from 'react';
import { Box, Text, Static } from 'ink';

export interface LogEntry {
  timestamp: Date;
  level: 'info' | 'success' | 'warning' | 'error';
  agentId?: string;
  message: string;
}

interface LogPaneProps {
  logs: LogEntry[];
  maxLines?: number;
  title?: string;
}

export const LogPane: React.FC<LogPaneProps> = ({
  logs,
  maxLines = 15,
  title = 'Logs',
}) => {
  const recentLogs = logs.slice(-maxLines);

  const getLevelColor = (level: string) => {
    const colors: Record<string, string> = {
      info: 'cyan',
      success: 'green',
      warning: 'yellow',
      error: 'red',
    };
    return colors[level] || 'white';
  };

  const formatTime = (date: Date) => {
    return date.toTimeString().split(' ')[0];
  };

  return (
    <Box flexDirection="column" borderStyle="single" paddingX={1}>
      <Text bold color="white">{title}</Text>
      <Box flexDirection="column" marginTop={1}>
        {recentLogs.length === 0 ? (
          <Text color="gray">No logs yet...</Text>
        ) : (
          <Static items={recentLogs}>
            {(log, index) => (
              <Box key={index}>
                <Text color="gray">[{formatTime(log.timestamp)}]</Text>
                {log.agentId && (
                  <Text color="magenta"> [{log.agentId}]</Text>
                )}
                <Text color={getLevelColor(log.level)}> {log.message}</Text>
              </Box>
            )}
          </Static>
        )}
      </Box>
    </Box>
  );
};
