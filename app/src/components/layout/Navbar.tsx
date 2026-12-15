import { Link } from 'react-router'

import { PlantPot } from "lucide-react"
import { ChartLine } from "lucide-react"
import { SlidersVertical } from 'lucide-react'

export default function Navbar() {
  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center gap-2 p-4">
      <div
        className="absolute inset-0 -z-10 bg-tertiary/20 flex-1">
      </div>
      <Link
        to="/"
        className="px-2 py-3 flex-1 bg-primary rounded-full hover:bg-background group flex items-center justify-center"
      >
        <ChartLine
          className="w-8 h-8 text-tertiary group-hover:text-secondary"
          strokeWidth={2}
        />
      </Link>

      <Link
        to="/regulation"
        className="px-2 py-3 flex-1 bg-primary rounded-full hover:bg-background group flex items-center justify-center"
      >
        <SlidersVertical
          className="w-8 h-8 text-tertiary group-hover:text-secondary"
          strokeWidth={2}
        />
      </Link>

      <Link
        to="/onboarding"
        className="px-2 py-3 flex-1 bg-primary rounded-full hover:bg-background group flex items-center justify-center"
      >
        <PlantPot
          className="w-8 h-8 text-tertiary group-hover:text-secondary"
          strokeWidth={2}
        />
      </Link>

    </nav>
  )
}