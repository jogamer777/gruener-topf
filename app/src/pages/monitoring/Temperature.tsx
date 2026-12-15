import Placeholder from '../../components/layout/Placeholder'
import { LABELS } from '../../lib/labels'

/** Platzhalter (Fundament E0): Inhalt ersetzen, die Route in router.tsx bleibt unverändert. */
export default function Temperature() {
  return <Placeholder name={LABELS.temperature.title} node="259:1499" back tone="card" />
}
