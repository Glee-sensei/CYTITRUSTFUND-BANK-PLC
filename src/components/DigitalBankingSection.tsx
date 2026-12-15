import {
  ArrowRight,
  ArrowLeftRight,
  FileText,
  LayoutDashboard,
  Wallet,
} from 'lucide-react';
import type { ModalKind } from './InfoModal';

interface DigitalBankingSectionProps {
  onOpenModal: (kind: ModalKind) => void;
}

const SAMPLE_ACCOUNTS = [
  {
    name: 'Personal Checking',
    code: 'USD',
    number: '•••• 4812',
    balance: '$18,450.00',
  },
  {
    name: 'Euro Account',
    code: 'EUR',
    number: '•••• 9034',
    balance: '€7,240.50',
  },
  {
    name: 'Sterling Account',
    code: 'GBP',
    number: '•••• 2190',
    balance: '£5,610.25',
  },
];

const SAMPLE_ACTIVITY = [
  {
    date: '14 Dec 2026',
    description: 'Salary Credit — Northbridge Consulting',
    account: 'USD •••• 4812',
    amount: '+$4,200.00',
    isCredit: true,
    status: 'Completed',
  },
  {
    date: '12 Dec 2026',
    description: 'Internal Transfer to Euro Account',
    account: 'EUR •••• 9034',
    amount: '+€1,150.00',
    isCredit: true,
    status: 'Completed',
  },
  {
    date: '10 Dec 2026',
    description: 'Utility Direct Debit — Thames Water',
    account: 'GBP •••• 2190',
    amount: '-£84.40',
    isCredit: false,
    status: 'Completed',
  },
  {
    date: '08 Dec 2026',
    description: 'Beneficiary Payment — L. Bennett',
    account: 'USD •••• 4812',
    amount: '-$620.00',
    isCredit: false,
    status: 'Completed',
  },
];

export function DigitalBankingSection({
  onOpenModal,
}: DigitalBankingSectionProps) {
  return (
    <section
      id="digital-banking"
      className="bg-white border-b border-[#E2E7ED]"
      aria-labelledby="digital-heading"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#2457A7] mb-3">
              Digital Banking Preview
            </p>
            <h2
              id="digital-heading"
              className="text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold tracking-tight text-[#102B50] leading-snug mb-3"
            >
              Your banking, clearly presented.
            </h2>
            <p className="text-sm sm:text-base text-[#667085] leading-relaxed">
              Review account balances, monitor recent activity, and inspect structured statements within a clean online banking workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenModal('signin')}
            className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102B50]"
          >
            <span>Online Banking</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Static Visual Mockup Frame */}
        <div
          className="border border-[#E2E7ED] rounded-lg overflow-hidden bg-[#F4F6F8] shadow-sm"
          aria-label="Static visual preview of Cytitrustfund online banking dashboard using sample demonstration data"
        >
          {/* Mockup Window Top Strip */}
          <div className="bg-[#102B50] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold tracking-[0.12em] uppercase">
                CYTITRUSTFUND ONLINE BANKING
              </span>
            </div>
            <span className="text-xs text-[#C5A46D] font-medium">
              Sample Demonstration Preview · Illustrative Data Only
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Static Navigation Sidebar inside Mockup */}
            <div className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E7ED] p-5">
              <p className="text-xs font-semibold text-[#667085] mb-3 px-2">
                Account Navigation
              </p>
              <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5 text-sm">
                <li className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[#102B50] text-white font-medium">
                  <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Overview</span>
                </li>
                <li className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#202A35]">
                  <Wallet className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
                  <span>Accounts</span>
                </li>
                <li className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#202A35]">
                  <ArrowLeftRight className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
                  <span>Transfers</span>
                </li>
                <li className="flex items-center gap-2.5 px-3 py-2 rounded-md text-[#202A35]">
                  <FileText className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
                  <span>Statements</span>
                </li>
              </ul>

              <div className="hidden lg:block mt-8 pt-5 border-t border-[#E2E7ED] px-2">
                <p className="text-xs text-[#667085] leading-relaxed">
                  Static interface preview. Live balances and transactions are managed via the upcoming Django backend.
                </p>
              </div>
            </div>

            {/* Mockup Main Area */}
            <div className="lg:col-span-9 p-5 sm:p-7 space-y-6">
              {/* Sample Account Balances */}
              <div>
                <div className="flex items-center justify-between gap-4 mb-3.5">
                  <h3 className="text-sm font-semibold text-[#102B50]">
                    Sample Account Overview
                  </h3>
                  <span className="text-xs text-[#667085]">
                    Demonstration balances
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {SAMPLE_ACCOUNTS.map((acc) => (
                    <div
                      key={acc.code}
                      className="bg-white border border-[#E2E7ED] rounded-md p-4"
                    >
                      <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
                        <span>{acc.name}</span>
                        <span className="font-mono font-semibold text-[#2457A7]">
                          {acc.code}
                        </span>
                      </div>
                      <p className="text-xl font-bold text-[#102B50] font-mono tabular-nums mb-1">
                        {acc.balance}
                      </p>
                      <p className="text-xs font-mono text-[#667085] tabular-nums">
                        {acc.number}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sample Recent Transactions */}
              <div className="bg-white border border-[#E2E7ED] rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2E7ED] flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold text-[#102B50]">
                    Sample Recent Activity
                  </h3>
                  <span className="text-xs text-[#667085]">
                    Illustrative ledger entries
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F6F8] border-b border-[#E2E7ED] text-xs font-semibold text-[#667085]">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Description</th>
                        <th className="py-2.5 px-4">Account</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E7ED] text-xs sm:text-sm">
                      {SAMPLE_ACTIVITY.map((row) => (
                        <tr key={`${row.date}-${row.description}`}>
                          <td className="py-3 px-4 font-mono text-xs text-[#667085] tabular-nums whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#202A35]">
                            {row.description}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#667085] whitespace-nowrap">
                            {row.account}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#202A35] whitespace-nowrap">
                            {row.status}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              row.isCredit ? 'text-[#2457A7]' : 'text-[#202A35]'
                            }`}
                          >
                            {row.amount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
