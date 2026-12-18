import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { MultiCurrencySection } from './components/MultiCurrencySection';
import { WhyCytitrustfundSection } from './components/WhyCytitrustfundSection';
import { DigitalBankingSection } from './components/DigitalBankingSection';
import { SecuritySection } from './components/SecuritySection';
import { CallToActionSection } from './components/CallToActionSection';
import { Footer } from './components/Footer';
import { InfoModal, type ModalKind } from './components/InfoModal';
import { LiveChatWidget } from './components/LiveChatWidget';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseAuthProvider } from './context/FirebaseAuthContext';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hash.startsWith('#/admin') ||
    window.location.pathname === '/admin'
  );
}

export function App() {
  const [activeModal, setActiveModal] = useState<ModalKind | null>(null);
  const [isAdminView, setIsAdminView] = useState<boolean>(isAdminLocation);

  useEffect(() => {
    const syncRoute = () => setIsAdminView(isAdminLocation());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  function openAdminView() {
    setActiveModal(null);
    window.location.hash = '#/admin';
    setIsAdminView(true);
  }

  function exitAdminView() {
    window.location.hash = '#top';
    setIsAdminView(false);
  }

  return (
    <ErrorBoundary>
      <FirebaseAuthProvider>
        {isAdminView ? (
          <AdminPanel onExitAdmin={exitAdminView} />
        ) : (
          <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#202A35]">
            <Header onOpenModal={setActiveModal} />

            <main className="flex-1">
              <HeroSection />
              <ServicesSection />
              <MultiCurrencySection />
              <WhyCytitrustfundSection />
              <DigitalBankingSection onOpenModal={setActiveModal} />
              <SecuritySection />
              <CallToActionSection onOpenModal={setActiveModal} />
            </main>

            <Footer
              onOpenModal={setActiveModal}
              onOpenAdmin={openAdminView}
            />

            <InfoModal
              kind={activeModal}
              onClose={() => setActiveModal(null)}
              onOpenAdmin={openAdminView}
            />

            <LiveChatWidget />
          </div>
        )}
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}

export default App;
