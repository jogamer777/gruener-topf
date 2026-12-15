import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import OnboardingFrame from '../../components/onboarding/OnboardingFrame'
import OnboardingTitle from '../../components/onboarding/OnboardingTitle'
import ProgressBarButton from '../../components/onboarding/ProgressBarButton'
import { cn } from '../../lib/cn'
import { PLANTS, setPlant } from '../../lib/onboarding'

/** Figma `259:42` -> `259:59`: nach der Auswahl geht es nach 1 s von selbst weiter. */
const AUTO_NEXT_MS = 1000

/**
 * Onboarding 2 von 3 · „Finde die Pflanze“ (Figma `259:26`, `259:42`). Suchfeld mit den drei Pflanzen
 * aus dem Design (Demo-Liste); die Wahl wird in `localStorage` gemerkt (`lib/onboarding.ts`).
 */
/** Sanduhr nach Figma (`259:26`): zwei Halbkreise Ø 32, Strich 2,5, die sich in der Mitte berühren; dreht sich. */
function HourglassIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true" className="animate-hourglass text-ink">
      <path d="M1.25 1.25H32.75A15.75 15.75 0 0 1 1.25 1.25Z" />
      <path d="M1.25 32.75H32.75A15.75 15.75 0 0 0 1.25 32.75Z" />
    </svg>
  )
}

export default function PlantSearch() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const needle = query.trim().toLocaleLowerCase('de')
  const hits = PLANTS.filter((name) => name.toLocaleLowerCase('de').includes(needle))

  function choose(name: string) {
    setSelected(name)
    setPlant(name)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => navigate('/onboarding/plant/confirm'), AUTO_NEXT_MS)
  }

  return (
    <OnboardingFrame
      tone="bg"
      counter="2 von 3"
      counterTone="primary"
      backdrop={
        <>
          <div aria-hidden="true" className="absolute -left-[39px] bottom-[166px] size-[100px] rounded-full bg-secondary" />
          <div aria-hidden="true" className="absolute -right-[58px] bottom-[234px] size-[180px] rounded-full bg-secondary" />
        </>
      }
    >
      <OnboardingTitle className="relative z-10 mt-[22px] pl-8 leading-[44px]">{'Finde die\nPflanze'}</OnboardingTitle>
      <label
        htmlFor="plant-search"
        className="relative z-10 mt-[3px] pl-[31px] text-[20px] leading-6 font-bold tracking-[-0.05em] text-primary"
      >
        Pflanzennamen suchen...
      </label>
      <div className="relative z-10 mt-[17px] ml-[30px] w-[329px] max-w-[calc(100%-60px)]">
        <input
          id="plant-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="block h-[41px] w-full rounded-[12px] border-0 bg-surface px-4 text-[18px] font-bold text-ink outline-none focus-visible:ring-2 focus-visible:ring-secondary"
        />
        <ul className="m-0 flex list-none flex-col gap-1 rounded-[10px] bg-card p-px pb-[10px]">
          {hits.length === 0 && <li className="px-[41px] py-[10px] text-[16px] font-medium text-primary">Keine Pflanze gefunden</li>}
          {hits.map((name) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => choose(name)}
                aria-pressed={selected === name}
                className={cn(
                  'block h-[37px] w-full cursor-pointer rounded-lg border-0 pl-[41px] text-left text-[20px] font-bold tracking-[-0.05em] transition-colors duration-(--duration-fast) ease-ui',
                  selected === name ? 'bg-secondary text-white' : 'bg-transparent text-ink',
                )}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ProgressBarButton
        label="Wartet..."
        variant="outline"
        ready={false}
        icon={<HourglassIcon />}
        className="mt-auto mb-[134px]"
      />
    </OnboardingFrame>
  )
}
