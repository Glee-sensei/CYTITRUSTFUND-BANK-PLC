import { ArrowRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';
import heroArchitectureImg from '../assets/images/citi_hero_architecture_1797297336975.jpg';

export function HeroSection() {
  return (
    <section
      id="top"
      className="bg-white border-b border-[#E2E7ED]"
      aria-labelledby="hero-heading"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-22">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="w-12 h-0.5 bg-[#C5A46D] mb-6" aria-hidden="true" />

            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#2457A7] mb-4">
              Cytitrustfund Bank Plc
            </p>

            <h1
              id="hero-heading"
              className="text-3xl sm:text-4xl lg:text-[2.85rem] font-semibold tracking-tight text-[#102B50] leading-[1.12] mb-6 max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              Banking built around your ambitions.
            </h1>

            <p className="text-base sm:text-lg text-[#667085] leading-relaxed max-w-lg mb-9">
              Discover banking services designed to support your financial needs, with convenient access and dependable account management.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#services"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102B50]"
              >
                <span>Explore Our Services</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href="#digital-banking"
                className="inline-flex items-center px-6 py-3.5 text-sm font-semibold text-[#102B50] bg-[#F4F6F8] border border-[#E2E7ED] rounded-md hover:bg-[#E2E7ED]/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2457A7]"
              >
                Online Banking
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[280px] sm:min-h-[360px] lg:min-h-[440px]">
            <div className="h-full w-full overflow-hidden rounded-lg border border-[#E2E7ED] bg-[#F4F6F8]">
              <ResilientImage
                src={heroArchitectureImg}
                alt="Cytitrustfund Bank Plc contemporary architectural banking atrium"
                fallbackTitle="Cytitrustfund Bank Plc"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
