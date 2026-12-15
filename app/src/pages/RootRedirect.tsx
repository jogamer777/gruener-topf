import { Navigate } from 'react-router'
import { isOnboarded } from '../lib/onboarding'

/**
 * Einstieg `/`: erster Start -> `/onboarding`, danach `/intro` (Flag `onboarded` in `localStorage`,
 * siehe lib/onboarding.ts; zurücksetzen mit `resetOnboarding()`).
 */
export default function RootRedirect() {
  return <Navigate to={isOnboarded() ? '/intro' : '/onboarding'} replace />
}
