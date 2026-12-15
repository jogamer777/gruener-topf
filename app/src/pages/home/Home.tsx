
export default function Home() { 
  return(
    <div className="min-h-screen bg-quaternary">
      
      <div className="px-12 py-12 flex flex-col">
        <div className="text-7xl font-['Manrope'] font-bold">
          Status deiner
        </div>
        <div className="text-7xl font-['Manrope'] font-bold">
          Pflanze
        </div>
      </div>
      
      <div className="px-8 gap-4 flex flex-col">
      
        <div className="px-8 py-6 flex flex-col gap-4 rounded-4xl bg-tertiary">
          <div className="flex justify-between">
            <div className="text-4xl font-semibold font-['Manrope']">
              Healthbar
            </div>
            <div className="text-4xl font-semibold font-['Manrope']">
              87%
            </div>
          </div>

          <div className="rounded-full py-8 bg-white"></div>

          <div className="text-xl font-semibold font-['Manrope']">
            Stabil
          </div>
        </div>

        <div className="px-8 py-6 flex flex-col gap-4 rounded-4xl bg-tertiary">
          <div className="flex justify-between">
            <div className="text-4xl font-semibold font-['Manrope']">
              Aktuelle Temperatur
            </div>
            <div className="text-4xl font-semibold font-['Manrope']">
              23 °
            </div>
          </div>

          <div className="rounded-full py-8 bg-white"></div>

          <div className="text-xl font-semibold font-['Manrope']">
            Temperatur ist optimal
          </div>
        </div>

        <div className="px-8 py-6 flex flex-col gap-4 rounded-4xl bg-tertiary">
          <div className="flex justify-between">
            <div className="text-4xl font-semibold font-['Manrope']">
              Füllstand Wassertank
            </div>
            <div className="text-4xl font-semibold font-['Manrope']">
              0,9 l
            </div>
          </div>

          <div className="rounded-full py-8 bg-white"></div>

          <div className="text-xl font-semibold font-['Manrope']">
            Wassertank ist voll
          </div>
        </div>

      </div>

    </div>

  )
}