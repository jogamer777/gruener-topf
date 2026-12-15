import Placeholder from '../../../components/layout/Placeholder'
import { SETTING_TITLES } from '../../../lib/labels'
import type { SettingKey } from '../../../api/types'

const NODES: Record<SettingKey, string> = {
  rimlight: '259:325, 259:434',
  moisture: '259:541, 259:628',
  temperature: '259:238, 259:807',
}

/**
 * Platzhalter (Fundament E0). Eine Datei für alle drei Regler, die Route legt den Schlüssel fest
 * (`settings.*` aus /api/state). Inhalt ersetzen, die Route in router.tsx bleibt unverändert.
 */
export default function RegulationDetail({ settingKey }: { settingKey: SettingKey }) {
  return <Placeholder name={SETTING_TITLES[settingKey]} node={NODES[settingKey]} back tone="card" />
}
