import { Navigate } from 'react-router'

/**
 * Einstieg `/`. Fundament: leitet auf `/monitoring`. E3 ersetzt das durch die Regel aus
 * docs/design-gap.md 5.3: erster Start -> `/onboarding`, danach `/intro` (Flag `onboarded` in `localStorage`).
 */
export default function RootRedirect() {
  return <Navigate to="/monitoring" replace />
}
