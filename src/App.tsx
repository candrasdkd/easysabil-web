import AppRoutes from './routes'
import "./App.css";
import InstallPWA from './components/pwa/InstallPWA';
import UpdatePrompt from './components/pwa/UpdatePrompt';
import { AuthProvider } from './contexts/AuthProvider';
import { Toaster } from 'react-hot-toast';

function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: { borderRadius: '12px', fontSize: '14px' },
        }}
      />
      <AppRoutes />
      <InstallPWA />
      <UpdatePrompt />
    </AuthProvider>
  )
}

export default App
