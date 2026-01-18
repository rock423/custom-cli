/**
 * Progress Bar Component
 */

import React from 'react';
import { Box, Text } from 'ink';

interface ProgressBarProps {
  completed: number;
  total: number;
  width?: number;
  showPercentage?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  completed,
  total,
  width = 40,
  showPercentage = true,
}) => {
  const percentage = total > 0 ? completed / total : 0;
  const filled = Math.round(percentage * width);
  const empty = width - filled;

  const getColor = () => {
    if (percentage >= 1) return 'green';
    if (percentage >= 0.5) return 'yellow';
    return 'cyan';
  };

  return (
    <Box>
      <Text color="gray">[</Text>
      <Text color={getColor()}>{'█'.repeat(filled)}</Text>
      <Text color="gray">{'░'.repeat(empty)}</Text>
      <Text color="gray">]</Text>
      {showPercentage && (
        <Text color="white"> {Math.round(percentage * 100)}%</Text>
      )}
    </Box>
  );
};
