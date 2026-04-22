import { TASK_STATUS, isTaskType } from "./task-status.js";

const tasks = new Map();

function createTaskId() {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createTaskSnapshot(taskId, taskType, inputSummary) {
  const now = new Date().toISOString();

  return {
    taskId,
    taskType,
    status: TASK_STATUS.PROCESSING,
    progress: 10,
    inputSummary,
    createdAt: now,
    updatedAt: now
  };
}

export function createTask(taskType, inputSummary) {
  if (!isTaskType(taskType)) {
    throw new Error(`Unsupported task type: ${taskType}`);
  }

  const task = createTaskSnapshot(createTaskId(), taskType, inputSummary);
  tasks.set(task.taskId, task);
  return task;
}

export function completeTask(taskId, resultSummary) {
  const task = tasks.get(taskId);
  if (!task) {
    return null;
  }

  const completedTask = {
    ...task,
    status: TASK_STATUS.COMPLETED,
    progress: 100,
    resultSummary,
    updatedAt: new Date().toISOString()
  };

  tasks.set(taskId, completedTask);
  return completedTask;
}

export function failTask(taskId, message) {
  const task = tasks.get(taskId);
  if (!task) {
    return null;
  }

  const failedTask = {
    ...task,
    status: TASK_STATUS.FAILED,
    progress: 100,
    errorMessage: message,
    updatedAt: new Date().toISOString()
  };

  tasks.set(taskId, failedTask);
  return failedTask;
}

export function getTask(taskId) {
  return tasks.get(taskId) ?? null;
}
