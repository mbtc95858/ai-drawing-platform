import { LayoutShell } from './components/LayoutShell'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Toaster } from 'sonner'
import './styles/mobile-optimization.css'

function App() {
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background">
        <LayoutShell />
        <Toaster 
          position="top-right"
          expand={true}
          richColors
          closeButton
        />
      </div>
    </ErrorBoundary>
  )
}

export default App