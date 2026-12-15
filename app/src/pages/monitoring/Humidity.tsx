import Placeholder from '../../components/layout/Placeholder'
import { LABELS } from '../../lib/labels'

/** Platzhalter (Fundament E0): Inhalt ersetzen, die Route in router.tsx bleibt unverändert. */
export default function Humidity() {
  return <Placeholder name={LABELS.moisture.title} node="2017:608" back tone="card" titleSize="inter" />
}
