import { useState } from 'react';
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

export function App() {
  const [activeModal, setActiveModal] = useState<ModalKind | null>(null);

  return (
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

      <Footer onOpenModal={setActiveModal} />

      <InfoModal kind={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
}

export default App;
