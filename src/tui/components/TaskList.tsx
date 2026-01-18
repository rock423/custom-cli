/**
 * Task List Component
 */

import React from 'react';
import { Box, Text } from 'ink';
import { UserStory } from '../../prd/types.js';

interface TaskListProps {
  tasks: UserStory[];
  currentTaskId?: string;
  maxVisible?: number;
}

export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  currentTaskId,
  maxVisible = 8,
}) => {
  const visibleTasks = tasks.slice(0, maxVisible);
  const hasMore = tasks.length > maxVisible;

  const getStatusIcon = (task: UserStory, isCurrent: boolean) => {
    if (isCurrent) return '▶';
    if (task.passes) return '✓';
    return '○';
  };

  const getStatusColor = (task: UserStory, isCurrent: boolean) => {
    if (isCurrent) return 'cyan';
    if (task.passes) return 'green';
    return 'gray';
  };

  return (
    <Box flexDirection="column">
      {visibleTasks.map((task) => {
        const isCurrent = task.id === currentTaskId;
        return (
          <Box key={task.id}>
            <Text color={getStatusColor(task, isCurrent)}>
              {getStatusIcon(task, isCurrent)}
            </Text>
            <Text color={isCurrent ? 'white' : 'gray'}> {task.id}</Text>
            <Text color={isCurrent ? 'cyan' : 'gray'} dimColor={!isCurrent}>
              {' '}- {task.title.slice(0, 50)}{task.title.length > 50 ? '...' : ''}
            </Text>
            {task.actualIterations && (
              <Text color="gray" dimColor> ({task.actualIterations} iter)</Text>
            )}
          </Box>
        );
      })}
      {hasMore && (
        <Text color="gray" dimColor>
          ... and {tasks.length - maxVisible} more tasks
        </Text>
      )}
    </Box>
  );
};
