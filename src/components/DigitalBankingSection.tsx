import { useEffect, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  ArrowRight,
  FileText,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import type { ModalKind } from './InfoModal';
import { useFirebaseAuth } from '../context/FirebaseAuthContext';
import {
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  BANKING_LIMITS,
  ensureUserBankAccount,
  formatCurrencyAmount,
  submitUserTransactionRequest,
  type BankAccount,
  type BankTransaction,
  type CurrencyCode,
  type TransactionCategory,
  type TransactionDirection,
} from '../lib/bankingService';

interface DigitalBankingSectionProps {
  onOpenModal: (kind: ModalKind) => void;
}

type WorkspaceTab = 'overview' | 'request' | 'history';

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

function statusLabel(status: BankAccount['accountStatus']): string {
  switch (status) {
    case 'active':
      return 'Account Active';
    case 'under_review':
      return 'Under Review';
    case 'restricted':
      return 'Restricted';
  }
}

function txStatusText(status: BankTransaction['status']): string {
  switch (status) {
    case 'pending':
      return 'Pending Approval';
    case 'approved':
      return 'Approved';
    case 'declined':
      return 'Declined';
  }
}

export function DigitalBankingSection({
  onOpenModal,
}: DigitalBankingSectionProps) {
  const { authReady, user } = useFirebaseAuth();
  const [account, setAccount] = useState<BankAccount | null>(null);
  const [accountChecked, setAccountChecked] = useState(false);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [activating, setActivating] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Transaction request form state
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [direction, setDirection] = useState<TransactionDirection>('debit');
  const [category, setCategory] = useState<TransactionCategory>('transfer');
  const [amountInput, setAmountInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [referenceInput, setReferenceInput] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) {
      setAccount(null);
      setAccountChecked(false);
      setTransactions([]);
      return;
    }

    const accPath = `bank_accounts/${uid}`;
    const unsubAcc = onSnapshot(
      doc(db, 'bank_accounts', uid),
      (snap) => {
        setAccount(snap.exists() ? (snap.data() as BankAccount) : null);
        setAccountChecked(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, accPath);
      }
    );

    const txPath = 'transactions';
    const txQuery = query(
      collection(db, txPath),
      where('ownerUid', '==', uid),
      limit(50)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as BankTransaction);
        items.sort((a, b) => {
          const aTime = a.createdAt?.toMillis() ?? 0;
          const bTime = b.createdAt?.toMillis() ?? 0;
          return bTime - aTime;
        });
        setTransactions(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, txPath);
      }
    );

    return () => {
      unsubAcc();
      unsubTx();
    };
  }, [authReady, uid]);

  async function handleSignInAndActivate() {
    setActionError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        await ensureUserBankAccount(cred.user);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setActionError('Unable to sign in right now. Please allow popups and retry.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleActivateExistingUser() {
    if (!user) return;
    setActionError(null);
    setActivating(true);
    try {
      await ensureUserBankAccount(user);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to activate online account.'
      );
    } finally {
      setActivating(false);
    }
  }

  async function handleSubmitTransaction(e: FormEvent) {
    e.preventDefault();
    if (!user || !account || submittingTx) return;

    setActionError(null);
    setActionSuccess(null);
    const parsedAmount = Number.parseFloat(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setActionError('Please enter a valid positive amount.');
      return;
    }

    setSubmittingTx(true);
    try {
      await submitUserTransactionRequest({
        user,
        currency,
        direction,
        amount: parsedAmount,
        description: descriptionInput,
        reference: referenceInput,
        category,
      });
      setAmountInput('');
      setDescriptionInput('');
      setReferenceInput('');
      setActionSuccess(
        'Transaction request submitted and queued for administrator approval.'
      );
      setTab('history');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to submit transaction.'
      );
    } finally {
      setSubmittingTx(false);
    }
  }

  const showLiveAccount = Boolean(authReady && user && account);
  const needsActivation = Boolean(authReady && user && accountChecked && !account);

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
              {showLiveAccount ? 'Client Online Banking' : 'Digital Banking Preview'}
            </p>
            <h2
              id="digital-heading"
              className="text-2xl sm:text-3xl lg:text-[2.1rem] font-semibold tracking-tight text-[#102B50] leading-snug mb-3"
            >
              Your banking, clearly presented.
            </h2>
            <p className="text-sm sm:text-base text-[#667085] leading-relaxed">
              Review account balances, submit transaction requests for approval, and monitor live account history in real time.
            </p>
          </div>

          {!user ? (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignInAndActivate()}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] disabled:opacity-60 transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102B50]"
            >
              <span>{signingIn ? 'Signing in...' : 'Access Online Banking'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenModal('signin')}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#102B50] bg-[#F4F6F8] border border-[#E2E7ED] rounded-md hover:bg-[#E2E7ED]/60 transition-colors self-start lg:self-auto whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2457A7]"
            >
              <span>Account Info</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {actionError && (
          <div className="mb-6 px-4 py-3 rounded-md bg-[#DC2626]/10 border border-[#DC2626]/25 text-sm text-[#DC2626]">
            {actionError}
          </div>
        )}

        {actionSuccess && (
          <div className="mb-6 px-4 py-3 rounded-md bg-[#16A34A]/10 border border-[#16A34A]/25 text-sm text-[#15803D]">
            {actionSuccess}
          </div>
        )}

        {needsActivation && (
          <div className="mb-8 border border-[#E2E7ED] rounded-lg bg-[#F4F6F8] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#102B50]">
                Activate your live multi-currency account
              </p>
              <p className="text-xs text-[#667085] mt-1">
                Signed in as {user?.email}. Initialize your USD, EUR, and GBP balances to submit transaction requests and track live ledger updates.
              </p>
            </div>
            <button
              type="button"
              disabled={activating}
              onClick={() => void handleActivateExistingUser()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {activating ? 'Activating...' : 'Activate Account'}
            </button>
          </div>
        )}

        {showLiveAccount && account ? (
          <div
            className="border border-[#E2E7ED] rounded-lg overflow-hidden bg-[#F4F6F8] shadow-sm"
            aria-label="Live Cytitrustfund online banking workspace"
          >
            {/* Live Workspace Top Strip */}
            <div className="bg-[#102B50] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold tracking-[0.12em] uppercase">
                  CYTITRUSTFUND ONLINE BANKING
                </span>
                <span className="text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-medium text-[#C5A46D]">
                  {statusLabel(account.accountStatus)}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="text-slate-300 hidden sm:inline">
                  {account.ownerName} ({account.ownerEmail})
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 text-slate-200 hover:text-white font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {account.accountStatus !== 'active' && (
              <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-semibold">
                    Account Status: {statusLabel(account.accountStatus)}.
                  </span>{' '}
                  {account.riskNote
                    ? account.riskNote
                    : 'Outbound transaction requests are paused while an administrator reviews your account.'}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Interactive Sidebar */}
              <div className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E7ED] p-5">
                <p className="text-xs font-semibold text-[#667085] mb-3 px-2">
                  Account Navigation
                </p>
                <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5 text-sm">
                  <button
                    type="button"
                    onClick={() => setTab('overview')}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium transition-colors text-left ${
                      tab === 'overview'
                        ? 'bg-[#102B50] text-white'
                        : 'text-[#202A35] hover:bg-[#F4F6F8]'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Overview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('request')}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium transition-colors text-left ${
                      tab === 'request'
                        ? 'bg-[#102B50] text-white'
                        : 'text-[#202A35] hover:bg-[#F4F6F8]'
                    }`}
                  >
                    <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">New Transaction</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('history')}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md font-medium transition-colors text-left ${
                      tab === 'history'
                        ? 'bg-[#102B50] text-white'
                        : 'text-[#202A35] hover:bg-[#F4F6F8]'
                    }`}
                  >
                    <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">History ({transactions.length})</span>
                  </button>
                </div>

                <div className="hidden lg:block mt-8 pt-5 border-t border-[#E2E7ED] px-2 space-y-2">
                  <p className="text-xs font-semibold text-[#102B50]">
                    Approval Workflow
                  </p>
                  <p className="text-xs text-[#667085] leading-relaxed">
                    Submitted requests appear immediately in the administrator queue. Approved entries update your live balances automatically.
                  </p>
                </div>
              </div>

              {/* Live Main Area */}
              <div className="lg:col-span-9 p-5 sm:p-7 space-y-6">
                {/* Live Balances Strip */}
                <div>
                  <div className="flex items-center justify-between gap-4 mb-3.5">
                    <h3 className="text-sm font-semibold text-[#102B50]">
                      Live Multi-Currency Balances
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('request')}
                      className="text-xs font-semibold text-[#2457A7] hover:text-[#102B50]"
                    >
                      Initiate Request →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-[#E2E7ED] rounded-md p-4">
                      <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
                        <span>Personal Checking</span>
                        <span className="font-mono font-semibold text-[#2457A7]">
                          USD
                        </span>
                      </div>
                      <p className="text-xl font-bold text-[#102B50] font-mono tabular-nums mb-1">
                        {formatCurrencyAmount(account.balanceUsd, 'USD')}
                      </p>
                      <p className="text-xs font-mono text-[#667085] tabular-nums">
                        {account.accountNumberUsd}
                      </p>
                    </div>

                    <div className="bg-white border border-[#E2E7ED] rounded-md p-4">
                      <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
                        <span>Euro Account</span>
                        <span className="font-mono font-semibold text-[#2457A7]">
                          EUR
                        </span>
                      </div>
                      <p className="text-xl font-bold text-[#102B50] font-mono tabular-nums mb-1">
                        {formatCurrencyAmount(account.balanceEur, 'EUR')}
                      </p>
                      <p className="text-xs font-mono text-[#667085] tabular-nums">
                        {account.accountNumberEur}
                      </p>
                    </div>

                    <div className="bg-white border border-[#E2E7ED] rounded-md p-4">
                      <div className="flex items-center justify-between text-xs text-[#667085] mb-2">
                        <span>Sterling Account</span>
                        <span className="font-mono font-semibold text-[#2457A7]">
                          GBP
                        </span>
                      </div>
                      <p className="text-xl font-bold text-[#102B50] font-mono tabular-nums mb-1">
                        {formatCurrencyAmount(account.balanceGbp, 'GBP')}
                      </p>
                      <p className="text-xs font-mono text-[#667085] tabular-nums">
                        {account.accountNumberGbp}
                      </p>
                    </div>
                  </div>
                </div>

                {tab === 'request' ? (
                  <form
                    onSubmit={handleSubmitTransaction}
                    className="bg-white border border-[#E2E7ED] rounded-md p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex items-center justify-between gap-4 border-b border-[#E2E7ED] pb-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#102B50]">
                          Submit Transaction Request
                        </h3>
                        <p className="text-xs text-[#667085] mt-0.5">
                          Requests enter pending status until reviewed and approved by an administrator.
                        </p>
                      </div>
                      <Wallet className="w-5 h-5 text-[#2457A7]" aria-hidden="true" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="user-tx-currency"
                          className="block text-xs font-semibold text-[#202A35] mb-1.5"
                        >
                          Currency
                        </label>
                        <select
                          id="user-tx-currency"
                          value={currency}
                          onChange={(e) =>
                            setCurrency(e.target.value as CurrencyCode)
                          }
                          className="w-full h-10 px-3 rounded-md border border-[#E2E7ED] bg-white text-sm text-[#202A35] focus:outline-none focus:border-[#2457A7]"
                        >
                          <option value="USD">USD ($)</option>
                          <option value="EUR">EUR (€)</option>
                          <option value="GBP">GBP (£)</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="user-tx-type"
                          className="block text-xs font-semibold text-[#202A35] mb-1.5"
                        >
                          Request Type
                        </label>
                        <select
                          id="user-tx-type"
                          value={`${direction}:${category}`}
                          onChange={(e) => {
                            const [dir, cat] = e.target.value.split(':');
                            setDirection(dir as TransactionDirection);
                            setCategory(cat as TransactionCategory);
                          }}
                          className="w-full h-10 px-3 rounded-md border border-[#E2E7ED] bg-white text-sm text-[#202A35] focus:outline-none focus:border-[#2457A7]"
                        >
                          <option value="debit:transfer">Outbound Transfer</option>
                          <option value="debit:withdrawal">Withdrawal</option>
                          <option value="credit:deposit">Deposit Request</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="user-tx-amount"
                          className="block text-xs font-semibold text-[#202A35] mb-1.5"
                        >
                          Amount ({currency})
                        </label>
                        <input
                          id="user-tx-amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          max="100000000"
                          required
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          placeholder="250.00"
                          className="w-full h-10 px-3 rounded-md border border-[#E2E7ED] text-sm font-mono tabular-nums text-[#202A35] focus:outline-none focus:border-[#2457A7]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="user-tx-desc"
                          className="block text-xs font-semibold text-[#202A35] mb-1.5"
                        >
                          Description
                        </label>
                        <input
                          id="user-tx-desc"
                          type="text"
                          required
                          maxLength={BANKING_LIMITS.maxDescriptionLength}
                          value={descriptionInput}
                          onChange={(e) => setDescriptionInput(e.target.value)}
                          placeholder="e.g. Wire payment to Northbridge Ltd"
                          className="w-full h-10 px-3 rounded-md border border-[#E2E7ED] text-sm text-[#202A35] focus:outline-none focus:border-[#2457A7]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="user-tx-ref"
                          className="block text-xs font-semibold text-[#202A35] mb-1.5"
                        >
                          Beneficiary / Reference
                        </label>
                        <input
                          id="user-tx-ref"
                          type="text"
                          maxLength={BANKING_LIMITS.maxReferenceLength}
                          value={referenceInput}
                          onChange={(e) => setReferenceInput(e.target.value)}
                          placeholder="e.g. INV-2026-884"
                          className="w-full h-10 px-3 rounded-md border border-[#E2E7ED] text-sm text-[#202A35] focus:outline-none focus:border-[#2457A7]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setTab('overview')}
                        className="px-4 py-2.5 text-xs font-semibold text-[#202A35] bg-[#F4F6F8] border border-[#E2E7ED] rounded-md hover:bg-[#E2E7ED]/60"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={
                          submittingTx || account.accountStatus !== 'active'
                        }
                        className="px-5 py-2.5 text-xs font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7] disabled:opacity-50 transition-colors"
                      >
                        {submittingTx
                          ? 'Submitting...'
                          : 'Submit for Admin Approval'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="bg-white border border-[#E2E7ED] rounded-md overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E2E7ED] flex items-center justify-between gap-4">
                      <h3 className="text-sm font-semibold text-[#102B50]">
                        {tab === 'history'
                          ? 'Complete Account History'
                          : 'Recent Account Activity'}
                      </h3>
                      <span className="text-xs text-[#667085] font-mono tabular-nums">
                        {transactions.length} entries
                      </span>
                    </div>

                    {transactions.length === 0 ? (
                      <div className="p-8 text-center space-y-2.5">
                        <p className="text-sm font-medium text-[#102B50]">
                          No transactions recorded yet
                        </p>
                        <p className="text-xs text-[#667085] max-w-md mx-auto">
                          Submit a transfer or deposit request, or wait for an administrator-initiated ledger entry to appear here.
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab('request')}
                          className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#102B50] rounded-md hover:bg-[#2457A7]"
                        >
                          Submit First Request
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#F4F6F8] border-b border-[#E2E7ED] text-xs font-semibold text-[#667085]">
                              <th className="py-2.5 px-4">Date</th>
                              <th className="py-2.5 px-4">Description</th>
                              <th className="py-2.5 px-4">Origin</th>
                              <th className="py-2.5 px-4">Status</th>
                              <th className="py-2.5 px-4 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E7ED] text-xs sm:text-sm">
                            {(tab === 'overview'
                              ? transactions.slice(0, 5)
                              : transactions
                            ).map((row) => (
                              <tr key={row.txId}>
                                <td className="py-3 px-4 font-mono text-xs text-[#667085] tabular-nums whitespace-nowrap">
                                  {row.effectiveDate}
                                </td>
                                <td className="py-3 px-4">
                                  <p className="font-medium text-[#202A35]">
                                    {row.description}
                                  </p>
                                  <p className="text-xs text-[#667085] mt-0.5">
                                    Ref: {row.reference}
                                    {row.adminNote
                                      ? ` · Note: ${row.adminNote}`
                                      : ''}
                                  </p>
                                </td>
                                <td className="py-3 px-4 text-xs text-[#667085] whitespace-nowrap">
                                  {row.initiatedBy === 'admin'
                                    ? 'Administrator'
                                    : 'Client Request'}
                                </td>
                                <td className="py-3 px-4 text-xs whitespace-nowrap">
                                  <span
                                    className={
                                      row.status === 'approved'
                                        ? 'text-[#15803D] font-semibold'
                                        : row.status === 'declined'
                                          ? 'text-[#DC2626] font-semibold'
                                          : 'text-[#B45309] font-semibold'
                                    }
                                  >
                                    {txStatusText(row.status)}
                                  </span>
                                </td>
                                <td
                                  className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                                    row.direction === 'credit'
                                      ? 'text-[#2457A7]'
                                      : 'text-[#202A35]'
                                  }`}
                                >
                                  {row.direction === 'credit' ? '+' : '-'}
                                  {formatCurrencyAmount(row.amount, row.currency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Static Visual Mockup Frame when Signed Out */
          <div
            className="border border-[#E2E7ED] rounded-lg overflow-hidden bg-[#F4F6F8] shadow-sm"
            aria-label="Preview of Cytitrustfund online banking dashboard"
          >
            <div className="bg-[#102B50] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold tracking-[0.12em] uppercase">
                  CYTITRUSTFUND ONLINE BANKING
                </span>
              </div>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignInAndActivate()}
                className="text-xs text-[#C5A46D] hover:text-white font-semibold transition-colors"
              >
                {signingIn
                  ? 'Connecting...'
                  : 'Sign in with Google for Live Account Access →'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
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
                    Sign in to access your multi-currency USD, EUR, and GBP balances, request transactions, and track administrator approvals.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-9 p-5 sm:p-7 space-y-6">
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
        )}
      </div>
    </section>
  );
}
