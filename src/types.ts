/* SAM doesn't copy this file into function builds. Use `import type { X }`;
   `import { type X }` leaves a runtime import. */

export type RecordingStatus =
  'STARTING' | 'QUEUED' | 'PROCESSING' | 'COMPLETE' | 'FAILED' | 'UNKNOWN';

export type Recording = {
  id: string;
  text: string;
  voice: string;
  createdAt: number;
  status: RecordingStatus;
  revision: number;
  requestHash: string;
  library: 'ALL';
  orderKey: string;
  taskId?: string;
  objectKey?: string;
  message?: string;
  lastCheckedAt?: number;
  deleting?: boolean;
};

export type PublicRecording = Pick<
  Recording,
  'id' | 'text' | 'voice' | 'createdAt' | 'status' | 'message'
> & { url?: string };

export type RecordingPage = {
  Items: PublicRecording[];
  nextCursor: string | null;
};

export type SubmissionRequest = {
  requestId: string;
  text: string;
  voice?: string;
};

export type LoginRequest = { password: string };

export type LoginResponse = { token: string; expiresAt: number };
