import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import {
  ENFORCEMENT_BACKOFF_MS,
  ENFORCEMENT_MAX_ATTEMPTS,
  QUEUE_NAMES,
  env,
} from '@blacklist/config';

export const redis = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
export const enforcementQueue = new Queue(QUEUE_NAMES.ENFORCEMENT, {
  connection: redis,
  defaultJobOptions: {
    attempts: ENFORCEMENT_MAX_ATTEMPTS,
    backoff: { type: 'exponential', delay: ENFORCEMENT_BACKOFF_MS },
    removeOnComplete: { age: 86_400, count: 5_000 },
    removeOnFail: { age: 604_800, count: 10_000 },
  },
});

export async function closeQueue(): Promise<void> {
  await enforcementQueue.close();
  await redis.quit();
}
