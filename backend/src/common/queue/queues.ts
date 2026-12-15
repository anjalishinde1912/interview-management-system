/** BullMQ queue names, shared by producers and processors. */
export const QUEUES = {
  /** Delivery of every in-app / email message and calendar call (feature 10). */
  NOTIFICATIONS: 'notifications',
  /** Delayed overdue checks per round + backup sweeper (feature 06). */
  INTERVIEW_MONITORING: 'interview-monitoring',
} as const;
