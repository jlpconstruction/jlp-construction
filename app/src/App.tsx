import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router'
import { useTranslation } from 'react-i18next'
import SiteLayout from './components/SiteLayout'
import NotFound from './pages/NotFound'
import Home from './pages/site/Home'
import OurWork from './pages/site/OurWork'
import Policies from './pages/site/Policies'
import Services from './pages/site/Services'

// Loaded only when opened, so the Home, Services, and Our Work pages download less on phones.
// (The request form and Jorge's dashboard bring the database code with them.)
const RequestForm = lazy(() => import('./pages/site/RequestForm'))
const AdminLayout = lazy(() => import('./components/AdminLayout'))
const Login = lazy(() => import('./pages/admin/Login'))
const Today = lazy(() => import('./pages/admin/Today'))
const Requests = lazy(() => import('./pages/admin/Requests'))
const RequestDetail = lazy(() => import('./pages/admin/RequestDetail'))
const Saturdays = lazy(() => import('./pages/admin/Saturdays'))

// Once a customer page has finished loading, fetch the request form in the background
// so "Request a free visit" still opens right away.
if (!location.pathname.startsWith('/admin')) {
  const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 2500))
  window.addEventListener('load', () => idle(() => void import('./pages/site/RequestForm')), { once: true })
}

function Page({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return <Suspense fallback={<p className="empty">{t('common.loading')}</p>}>{children}</Suspense>
}

export default function App() {
  return (
    <Routes>
      {/* Customer website */}
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="our-work" element={<OurWork />} />
        <Route path="request" element={<Page><RequestForm /></Page>} />
        <Route path="policies" element={<Policies />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Jorge's dashboard (login required) */}
      <Route path="admin/login" element={<Page><Login /></Page>} />
      <Route path="admin" element={<Page><AdminLayout /></Page>}>
        <Route index element={<Page><Today /></Page>} />
        <Route path="requests" element={<Page><Requests /></Page>} />
        <Route path="requests/:id" element={<Page><RequestDetail /></Page>} />
        <Route path="saturdays" element={<Page><Saturdays /></Page>} />
      </Route>
    </Routes>
  )
}
