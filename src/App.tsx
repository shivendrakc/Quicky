import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LandingPage from './pages/LandingPage'

import Settings from './pages/Settings'
import Upload from './pages/upload'
import Review from './pages/Review'
import Login from './pages/Login'
import DashboardLayout from './components/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import { quickShipModule, salesModule } from './components/modules'
import ModuleSwitcher from './pages/ModuleSwitcher'
import SalesOrders from './sales/orders/SalesOrders'
import Consultants from './sales/consultants/Consultants'
import ConsultantProfile from './sales/consultants/ConsultantProfile'
import StoreAchievement from './sales/achievement/StoreAchievement'
import TargetsCommission from './sales/targets/TargetsCommission'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/modules" element={<ModuleSwitcher />} />

          <Route path="/dashboard" element={<DashboardLayout module={quickShipModule} />}>
            <Route index element={<Navigate to="upload" replace />} />
            <Route path="upload" element={<Upload />} />
            <Route path="review" element={<Review />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          <Route path="/sales" element={<DashboardLayout module={salesModule} />}>
            <Route index element={<Navigate to="orders" replace />} />
            <Route path="orders" element={<SalesOrders />} />
            <Route path="consultants" element={<Consultants />} />
            <Route path="consultants/:id" element={<ConsultantProfile />} />
            <Route path="store" element={<StoreAchievement />} />
            <Route path="targets" element={<TargetsCommission />} />
          </Route>
        </Route>

        {/* Legacy redirects */}
        <Route path="/tracker" element={<Navigate to="/sales" replace />} />
        <Route path="/quick-ship" element={<Navigate to="/dashboard/upload" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}


export default App
