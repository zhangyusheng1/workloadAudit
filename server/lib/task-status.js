export const TASK_STATUS = {
  PROCESSING: "processing",
  COMPLETED: "completed",
  FAILED: "failed"
};

export const TASK_TYPE = {
  TRANSFORM: "transform",
  COMPARE: "compare"
};

export function isTaskStatus(value) {
  return Object.values(TASK_STATUS).includes(value);
}

export function isTaskType(value) {
  return Object.values(TASK_TYPE).includes(value);
}
