import type { ServerAiJob } from '../src/types/storyverse.ts';

const jobs = new Map<string, ServerAiJob>();

export function createJob(userId: string, type: string, totalSteps: number, projectId?: string): ServerAiJob {
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const job: ServerAiJob = {
    id,
    userId,
    projectId,
    type,
    status: 'running',
    currentStage: 'Initializing',
    completedSteps: 0,
    totalSteps: Math.max(1, totalSteps),
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(id, job);
  return job;
}

export function updateJob(
  id: string,
  patch: Partial<Pick<ServerAiJob, 'status' | 'currentStage' | 'completedSteps' | 'totalSteps' | 'error'>>
): ServerAiJob | undefined {
  const existing = jobs.get(id);
  if (!existing) return undefined;
  const updated: ServerAiJob = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  jobs.set(id, updated);
  return updated;
}

export function getUserJobs(userId: string): ServerAiJob[] {
  return Array.from(jobs.values())
    .filter((j) => j.userId === userId)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, 30);
}

export function cancelUserJob(userId: string, jobId: string): ServerAiJob | null {
  const job = jobs.get(jobId);
  if (!job || job.userId !== userId) return null;
  if (job.status === 'running' || job.status === 'queued') {
    return updateJob(jobId, { status: 'cancelled', currentStage: 'Cancelled by user' }) ?? null;
  }
  return job;
}
