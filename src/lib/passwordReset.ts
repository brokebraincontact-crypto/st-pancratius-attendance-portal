import { createAuthEmailClient } from './authEmailClient';

export function createPasswordResetClient() {
  return createAuthEmailClient('st-pancratius-password-reset');
}
