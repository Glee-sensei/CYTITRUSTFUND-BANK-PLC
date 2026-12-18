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
import { CustomerPortal } from './components/customer/CustomerPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseAuthProvider } from './context/FirebaseAuthContext';
import { BankingProfileProvider } from './context/BankingProfileContext';

type AppRoute = 'public' | 'banking' | 'admin';

function resolveRoute(): AppRoute {
  if (typeof window === 'undefined') return 'public';
  if (
    window.location.hash.startsWith('#/admin') ||
    window.location.pathname === '/admin'
  ) {
    return 'admin';
  }
  if (
    window.location.hash.startsWith('#/banking') ||
    window.location.pathname === '/banking'
  ) {
    return 'banking';
  }
  return 'public';
}

export function App() {
  const [activeModal, setActiveModal] = useState<ModalKind | null>(null);
  const [route, setRoute] = useState<AppRoute>(resolveRoute);

  useEffect(() => {
    const syncRoute = () => setRoute(resolveRoute());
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
    setRoute('admin');
  }

  function openCustomerPortal() {
    setActiveModal(null);
    window.location.hash = '#/banking';
    setRoute('banking');
  }

  function exitToPublic() {
    window.location.hash = '#top';
    setRoute('public');
  }

  return (
    <ErrorBoundary>
      <FirebaseAuthProvider>
        <BankingProfileProvider>
          {route === 'admin' ? (
            <AdminPanel
              onExitAdmin={exitToPublic}
              onOpenCustomerPortal={openCustomerPortal}
            />
          ) : route === 'banking' ? (
            <>
              <CustomerPortal
                onExitPortal={exitToPublic}
                onOpenAdmin={openAdminView}
              />
              <LiveChatWidget />
            </>
          ) : (
            <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#202A35]">
              <Header
                onOpenModal={setActiveModal}
                onOpenCustomerPortal={openCustomerPortal}
              />

              <main className="flex-1">
                <HeroSection />
                <ServicesSection />
                <MultiCurrencySection />
                <WhyCytitrustfundSection />
                <DigitalBankingSection
                  onOpenModal={setActiveModal}
                  onOpenCustomerPortal={openCustomerPortal}
                />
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
                onOpenCustomerPortal={openCustomerPortal}
              />

              <LiveChatWidget />
            </div>
          )}
        </BankingProfileProvider>
      </FirebaseAuthProvider>
    </ErrorBoundary>
  );
}

export default App;
