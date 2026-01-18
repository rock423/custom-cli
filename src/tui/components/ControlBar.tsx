/**
 * Control Bar Component
 */

import React from 'react';
import { Box, Text } from 'ink';

interface Shortcut {
  key: string;
  label: string;
  enabled?: boolean;
}

interface ControlBarProps {
  shortcuts?: Shortcut[];
}

const defaultShortcuts: Shortcut[] = [
  { key: 'd', label: 'Dashboard' },
  { key: 'l', label: 'Logs' },
  { key: 'a', label: 'Agents' },
  { key: 't', label: 'Tasks' },
  { key: 'p', label: 'Pause' },
  { key: 'r', label: 'Resume' },
  { key: 'c', label: 'Checkpoint' },
  { key: 'q', label: 'Quit' },
];

export const ControlBar: React.FC<ControlBarProps> = ({
  shortcuts = defaultShortcuts,
}) => {
  return (
    <Box
      borderStyle="single"
      borderTop={true}
      borderBottom={false}
      borderLeft={false}
      borderRight={false}
      paddingX={1}
      marginTop={1}
    >
      {shortcuts.map((shortcut, index) => (
        <Box key={shortcut.key} marginRight={2}>
          <Text color="cyan" bold>[{shortcut.key}]</Text>
          <Text color={shortcut.enabled === false ? 'gray' : 'white'}>
            {' '}{shortcut.label}
          </Text>
          {index < shortcuts.length - 1 && <Text color="gray"> │</Text>}
        </Box>
      ))}
    </Box>
  );
};
