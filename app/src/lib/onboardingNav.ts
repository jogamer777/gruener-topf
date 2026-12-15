import { useNavigate } from 'react-router'
import { markOnboarded } from './onboarding'

/** „Einrichtung überspringen“: Flag setzen und zum Intro (Figma-Prototyp: Dissolve -> `261:429`). */
export function useSkipOnboarding() {
  const navigate = useNavigate()
  return () => {
    markOnboarded()
    navigate('/intro')
  }
}
