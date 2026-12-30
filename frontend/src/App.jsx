
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import './theme.css'
import './design-revision.css'
import './booking-revision.css'
import { Routes, Route, useLocation } from 'react-router-dom'
import Header from './components/Header'
import useTheme from './useTheme'
import Home from './Pages/Home'
import Randevu from './Pages/Randevu'
import RandevuSorgula from './Pages/RandevuSorgula'
import Kvkk from './Pages/Kvkk'
import NotFound from './Pages/NotFound'
import ServicePage from './Pages/ServicePage'
import { servicePages } from './servicePages'

// Customers do not download the panel.
const Admin = lazy(() => import('./Pages/Admin'))

const loaderWords = ['Muhammed', 'Barber']
const loaderText = loaderWords.join(' ')
const loaderSeenKey = 'brandLoaderShown'

function PageLoader({ onComplete }) {
  const words = useMemo(() => loaderWords.map((word) => word.split('')), [])

  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1800)
    return () => window.clearTimeout(timer)
  }, [onComplete])

  return (
    <div className="page-loader" aria-label="Sayfa yükleniyor">
      <div className="loader-progress" aria-hidden="true" />
      <div className="loader-inner">
        <div className="loader-logo-frame">
          <img className="loader-logo" src="/logo-mark.svg" alt="Muhammed Barber logo" />
        </div>
        <strong className="loader-brand" aria-label={loaderText}>
          {words.map((letters, wordIndex) => {
            const previousLetterCount = words.slice(0, wordIndex).reduce((total, word) => total + word.length, 0)

            return (
              <span className="loader-brand-word" key={loaderWords[wordIndex]}>
                {letters.map((letter, letterIndex) => (
                  <span
                    className="loader-letter"
                    key={`${letter}-${letterIndex}`}
                    style={{ animationDelay: `${0.2 + (previousLetterCount + letterIndex) * 0.03}s` }}
                    aria-hidden="true"
                  >
                    {letter}
                  </span>
                ))}
              </span>
            )
          })}
        </strong>
      </div>
    </div>
  )
}

function App() {
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const isAdminPage = location.pathname.startsWith('/admin')
  // The intro plays once per visit; links between pages are full page loads.
  const [hasLoaderCompleted, setHasLoaderCompleted] = useState(() => {
    try {
      return sessionStorage.getItem(loaderSeenKey) === 'true'
    } catch {
      return false
    }
  })
  const shouldShowLoader = !isAdminPage && !hasLoaderCompleted
  const completeLoader = useCallback(() => {
    try {
      sessionStorage.setItem(loaderSeenKey, 'true')
    } catch {
      // Private browsing may refuse storage; the intro then simply replays.
    }
    setHasLoaderCompleted(true)
  }, [])

  return (
    <>
      {shouldShowLoader && <PageLoader onComplete={completeLoader} />}
      {!isAdminPage && <Header theme={theme} onToggleTheme={toggleTheme} />}
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home theme={theme} />} />
        <Route path="/randevu" element={<Randevu />} />
        <Route path="/randevu-sorgula" element={<RandevuSorgula />} />
        {servicePages.map((page) => (
          <Route path={page.path} element={<ServicePage page={page} />} key={page.path} />
        ))}
        <Route path="/kvkk" element={<Kvkk />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/haftalik-rapor" element={<Admin />} />
        <Route path="/admin/gun-kapat" element={<Admin />} />
        <Route path="/admin/saat-kapat" element={<Admin />} />
        <Route path="/admin/numara-engelle" element={<Admin />} />
        <Route path="/admin/fiyatlar" element={<Admin />} />
        <Route path="/admin/islem-ekle" element={<Admin />} />
        <Route path="/admin/islem-sil" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </>
  )
}

export default App
