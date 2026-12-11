import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Actividades from './pages/Actividades'
import Cobertura from './pages/Cobertura'
import Indicadores from './pages/Indicadores'
import Informes from './pages/Informes'
import Intelligence from './pages/Intelligence'
import Admin from './pages/Admin'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="actividades" element={<Actividades />} />
        <Route path="cobertura" element={<Cobertura />} />
        <Route path="indicadores" element={<Indicadores />} />
        <Route path="informes" element={<Informes />} />
        <Route path="intelligence" element={<Intelligence />} />
        <Route path="admin" element={<Admin />} />
      </Route>
    </Routes>
  )
}
