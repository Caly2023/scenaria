import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { changeToApprove } from './history';
import { doctorSession } from './session';

export type { DoctorMessage } from './history';

/** The Script Doctor of one project, shared by every screen that shows it. */
export function useDoctor(projectId: string) {
  const session = doctorSession(projectId);
  const { messages, waiting } = useStore(session.store);
  useEffect(() => session.resume(), [session]);

  const last = messages.at(-1);
  const { send, retry, approve, cancel, clear } = session;
  return { messages, waiting, isTyping: last?.status === 'pending', change: changeToApprove(last), send, retry, approve, cancel, clear };
}
