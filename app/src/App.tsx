// import heroImg from './assets/hero.png'

import { BrowserRouter, Routes, Route } from "react-router"
import Navbar from "./components/layout/Navbar"

import Home from "./pages/home/Home"
import Onboarding from "./pages/onboarding/Onboarding"
import Regulation from "./pages/regulation/Regulation"
import RegulationDetail from "./pages/regulation/detail/RegulationDetail"

function App() {
  return (
    <BrowserRouter>    
      <main>
        <div className="min-h-screen">

          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/onboarding/*" element={<Onboarding/>} />
            <Route path="regulation" element={<Regulation />}>
              <Route path=":key" element={<RegulationDetail />} />
            </Route>
          </Routes>
          
          <Navbar/>
        </div>
    </main>
  </BrowserRouter>
  )
}

export default App
