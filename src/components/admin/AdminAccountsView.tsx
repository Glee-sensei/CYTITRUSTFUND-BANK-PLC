import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  approvePendingTransaction,
  BANKING_LIMITS,
  declinePendingTransaction,
  deleteTransactionHistoryEntry,
  formatCurrencyAmount,
  initiateAdminTransaction,
  todayIsoDate,
  updateAccountMonitoring,
  updateTransactionHistoryEntry,
  type AccountStatus,
  type BankAccount,
  type BankTransaction,
  type CurrencyCode,
  type TransactionCategory,
  type TransactionDirection,
  type TransactionStatus,
} from '../../lib/bankingService';

interface AdminAccountsViewProps {
  accounts: BankAccount[];
  accountsLoaded: boolean;
  transactions: BankTransaction[];
}

export function AdminAccountsView({
  accounts,
  accountsLoaded,
  transactions,
}: AdminAccountsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  // Account monitoring controls
  const [monitorStatus, setMonitorStatus] = useState<AccountStatus>('active');
  const [riskNote, setRiskNote] = useState('');
  const [savingMonitor, setSavingMonitor] = useState(false);

  // Admin initiate transaction form
  const [txCurrency, setTxCurrency] = useState<CurrencyCode>('USD');
  const [txDirection, setTxDirection] =
    useState<TransactionDirection>('credit');
  const [txCategory, setTxCategory] =
    useState<TransactionCategory>('deposit');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txReference, setTxReference] = useState('');
  const [txStatus, setTxStatus] = useState<TransactionStatus>('approved');
  const [txDate, setTxDate] = useState(todayIsoDate);
  const [txNote, setTxNote] = useState('');
  const [initiating, setInitiating] = useState(false);

  // Edit user history item
  const [editingTx, setEditingTx] = useState<BankTransaction | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editReference, setEditReference] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editStatus, setEditStatus] = useState<TransactionStatus>('approved');
  const [editDirection, setEditDirection] =
    useState<TransactionDirection>('credit');
  const [editCurrency, setEditCurrency] = useState<CurrencyCode>('USD');
  const [editCategory, setEditCategory] =
    useState<TransactionCategory>('deposit');
  const [editNote, setEditNote] = useState('');
  const [busyTxId, setBusyTxId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (statusFilter !== 'all' && acc.accountStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        acc.ownerName.toLowerCase().includes(q) ||
        acc.ownerEmail.toLowerCase().includes(q) ||
        acc.accountNumberUsd.toLowerCase().includes(q) ||
        acc.accountNumberEur.toLowerCase().includes(q) ||
        acc.accountNumberGbp.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, statusFilter]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.uid === selectedUid) ?? null,
    [accounts, selectedUid]
  );

  useEffect(() => {
    if (!selectedAccount) return;
    setMonitorStatus(selectedAccount.accountStatus);
    setRiskNote(selectedAccount.riskNote);
    setEditingTx(null);
    setFeedback(null);
  }, [selectedAccount]);

  const userTransactions = useMemo(() => {
    if (!selectedAccount) return [];
    return transactions.filter((t) => t.ownerUid === selectedAccount.uid);
  }, [transactions, selectedAccount]);

  async function handleSaveMonitoring(e: FormEvent) {
    e.preventDefault();
    if (!selectedAccount || savingMonitor) return;
    setFeedback(null);
    setSavingMonitor(true);
    try {
      await updateAccountMonitoring({
        uid: selectedAccount.uid,
        accountStatus: monitorStatus,
        riskNote,
      });
      setFeedback({
        type: 'success',
        text: `Updated monitoring status for ${selectedAccount.ownerName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to update monitoring.',
      });
    } finally {
      setSavingMonitor(false);
    }
  }

  async function handleInitiateTx(e: FormEvent) {
    e.preventDefault();
    if (!selectedAccount || initiating) return;
    setFeedback(null);

    const parsed = Number.parseFloat(txAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback({ type: 'error', text: 'Enter a valid positive amount.' });
      return;
    }

    setInitiating(true);
    try {
      await initiateAdminTransaction({
        account: selectedAccount,
        currency: txCurrency,
        direction: txDirection,
        amount: parsed,
        description: txDescription,
        reference: txReference,
        category: txCategory,
        status: txStatus,
        adminNote: txNote,
        effectiveDate: txDate,
      });
      setTxAmount('');
      setTxDescription('');
      setTxReference('');
      setTxNote('');
      setFeedback({
        type: 'success',
        text: `Initiated ${formatCurrencyAmount(parsed, txCurrency)} ${txDirection} for ${selectedAccount.ownerName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Unable to initiate transaction.',
      });
    } finally {
      setInitiating(false);
    }
  }

  function openEditHistory(tx: BankTransaction) {
    setEditingTx(tx);
    setEditAmount(String(tx.amount));
    setEditDescription(tx.description);
    setEditReference(tx.reference);
    setEditDate(tx.effectiveDate);
    setEditStatus(tx.status);
    setEditDirection(tx.direction);
    setEditCurrency(tx.currency);
    setEditCategory(tx.category);
    setEditNote(tx.adminNote);
  }

  async function handleSaveHistoryEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingTx) return;
    setFeedback(null);

    const parsed = Number.parseFloat(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback({ type: 'error', text: 'Amount must be greater than zero.' });
      return;
    }

    setBusyTxId(editingTx.txId);
    try {
      await updateTransactionHistoryEntry({
        txId: editingTx.txId,
        currency: editCurrency,
        direction: editDirection,
        amount: parsed,
        description: editDescription,
        reference: editReference,
        category: editCategory,
        status: editStatus,
        adminNote: editNote,
        effectiveDate: editDate,
      });
      setEditingTx(null);
      setFeedback({
        type: 'success',
        text: 'Account history updated and balances synchronized.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update history.',
      });
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleQuickApprove(tx: BankTransaction) {
    setFeedback(null);
    setBusyTxId(tx.txId);
    try {
      await approvePendingTransaction({
        txId: tx.txId,
        adminNote: 'Approved from account monitor',
      });
      setFeedback({
        type: 'success',
        text: `Approved ${formatCurrencyAmount(tx.amount, tx.currency)}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Approval failed.',
      });
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleQuickDecline(tx: BankTransaction) {
    setFeedback(null);
    setBusyTxId(tx.txId);
    try {
      await declinePendingTransaction({
        txId: tx.txId,
        adminNote: 'Declined from account monitor',
      });
      setFeedback({ type: 'success', text: 'Transaction declined.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Decline failed.',
      });
    } finally {
      setBusyTxId(null);
    }
  }

  async function handleDeleteHistory(tx: BankTransaction) {
    setFeedback(null);
    setBusyTxId(tx.txId);
    try {
      await deleteTransactionHistoryEntry(tx.txId);
      setFeedback({
        type: 'success',
        text: 'History entry removed and balance reconciled.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Delete failed.',
      });
    } finally {
      setBusyTxId(null);
    }
  }

  return (
    <div className="flex-1 flex min-h-0 bg-[#0B111A]">
      {/* Accounts Directory Pane */}
      <section
        aria-label="Monitored client accounts"
        className={`${
          selectedAccount ? 'hidden md:flex' : 'flex'
        } w-full md:w-[340px] lg:w-[360px] shrink-0 bg-[#0F172A] border-r border-[#1E293B] flex-col`}
      >
        <div className="p-3.5 border-b border-[#1E293B] space-y-2.5">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or account..."
              aria-label="Search client accounts"
              className="w-full h-9 pl-9 pr-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['all', 'All'],
                ['active', 'Active'],
                ['under_review', 'Review'],
                ['restricted', 'Restricted'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap transition-colors ${
                  statusFilter === val
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-400 hover:text-white bg-[#0B111A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
          {!accountsLoaded ? (
            <div className="p-4 text-xs font-mono text-slate-400">
              Loading client accounts...
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <UserCheck
                className="w-7 h-7 text-slate-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-300">
                No accounts found
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Client accounts appear here as soon as a user activates Online Banking on the website.
              </p>
            </div>
          ) : (
            filteredAccounts.map((acc) => {
              const selected = acc.uid === selectedUid;
              const pendingForUser = transactions.filter(
                (t) => t.ownerUid === acc.uid && t.status === 'pending'
              ).length;

              return (
                <button
                  key={acc.uid}
                  type="button"
                  onClick={() => setSelectedUid(acc.uid)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    selected ? 'bg-[#1E293B]' : 'hover:bg-[#111827]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      {acc.ownerName}
                    </span>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        acc.accountStatus === 'active'
                          ? 'text-emerald-400'
                          : acc.accountStatus === 'under_review'
                            ? 'text-amber-400'
                            : 'text-red-400'
                      }`}
                    >
                      {acc.accountStatus === 'active'
                        ? 'Active'
                        : acc.accountStatus === 'under_review'
                          ? 'Under Review'
                          : 'Restricted'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 truncate mt-0.5 font-mono">
                    {acc.ownerEmail}
                  </p>

                  <div className="flex items-center justify-between gap-2 mt-2 text-xs font-mono tabular-nums text-slate-300">
                    <span>{formatCurrencyAmount(acc.balanceUsd, 'USD')}</span>
                    <span className="text-slate-500">·</span>
                    <span>{formatCurrencyAmount(acc.balanceEur, 'EUR')}</span>
                    <span className="text-slate-500">·</span>
                    <span>{formatCurrencyAmount(acc.balanceGbp, 'GBP')}</span>
                  </div>

                  {pendingForUser > 0 && (
                    <p className="mt-1.5 text-[11px] text-amber-400 font-semibold font-mono">
                      {pendingForUser} pending approval
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Account Monitor Detail Workspace */}
      <main
        className={`${
          selectedAccount ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col overflow-y-auto p-5 sm:p-7 space-y-6`}
      >
        {!selectedAccount ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-lg bg-[#111827] border border-[#1E293B] text-slate-400 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-white">
              Select a client account to monitor
            </h2>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Inspect multi-currency balances, initiate credits or debits, approve pending requests, and manage account history entries.
            </p>
          </div>
        ) : (
          <>
            {/* Account Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E293B] pb-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedUid(null)}
                  aria-label="Back to accounts list"
                  className="md:hidden p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-[#1E293B]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {selectedAccount.ownerName}
                  </h2>
                  <p className="text-xs text-slate-400 font-mono">
                    {selectedAccount.ownerEmail} · UID {selectedAccount.uid.slice(0, 10)}
                  </p>
                </div>
              </div>

              <span
                className={`text-xs font-semibold ${
                  selectedAccount.accountStatus === 'active'
                    ? 'text-emerald-400'
                    : selectedAccount.accountStatus === 'under_review'
                      ? 'text-amber-400'
                      : 'text-red-400'
                }`}
              >
                Status:{' '}
                {selectedAccount.accountStatus === 'active'
                  ? 'Active'
                  : selectedAccount.accountStatus === 'under_review'
                    ? 'Under Review'
                    : 'Restricted'}
              </span>
            </div>

            {feedback && (
              <div
                className={`px-4 py-3 rounded-md text-xs border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-300'
                    : 'bg-red-950/60 border-red-900/60 text-red-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Live Multi-Currency Balance Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>USD Checking</span>
                  <span className="font-mono text-[#38BDF8]">
                    {selectedAccount.accountNumberUsd}
                  </span>
                </div>
                <p className="text-xl font-bold text-white font-mono tabular-nums">
                  {formatCurrencyAmount(selectedAccount.balanceUsd, 'USD')}
                </p>
              </div>

              <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Euro Account</span>
                  <span className="font-mono text-[#38BDF8]">
                    {selectedAccount.accountNumberEur}
                  </span>
                </div>
                <p className="text-xl font-bold text-white font-mono tabular-nums">
                  {formatCurrencyAmount(selectedAccount.balanceEur, 'EUR')}
                </p>
              </div>

              <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Sterling Account</span>
                  <span className="font-mono text-[#38BDF8]">
                    {selectedAccount.accountNumberGbp}
                  </span>
                </div>
                <p className="text-xl font-bold text-white font-mono tabular-nums">
                  {formatCurrencyAmount(selectedAccount.balanceGbp, 'GBP')}
                </p>
              </div>
            </div>

            {/* Monitoring Controls + Initiate Transaction Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Account Monitoring Form */}
              <form
                onSubmit={handleSaveMonitoring}
                className="xl:col-span-5 bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-4"
              >
                <h3 className="text-sm font-semibold text-white">
                  Account Monitoring & Controls
                </h3>

                <div>
                  <label
                    htmlFor="admin-monitor-status"
                    className="block text-[11px] font-medium text-slate-400 mb-1.5"
                  >
                    Operational Status
                  </label>
                  <select
                    id="admin-monitor-status"
                    value={monitorStatus}
                    onChange={(e) =>
                      setMonitorStatus(e.target.value as AccountStatus)
                    }
                    className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white focus:outline-none focus:border-[#38BDF8]"
                  >
                    <option value="active">Active (Transactions Allowed)</option>
                    <option value="under_review">
                      Under Review (Client Requests Paused)
                    </option>
                    <option value="restricted">
                      Restricted (Account Frozen)
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-risk-note"
                    className="block text-[11px] font-medium text-slate-400 mb-1.5"
                  >
                    Monitoring / Compliance Note
                  </label>
                  <textarea
                    id="admin-risk-note"
                    rows={3}
                    maxLength={BANKING_LIMITS.maxNoteLength}
                    value={riskNote}
                    onChange={(e) => setRiskNote(e.target.value)}
                    placeholder="Record compliance review notes or restriction reason..."
                    className="w-full rounded-md bg-[#0B111A] border border-[#1E293B] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingMonitor}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#1E293B] rounded-md hover:bg-slate-700 disabled:opacity-50 transition-colors"
                >
                  {savingMonitor ? 'Updating...' : 'Update Monitoring Status'}
                </button>
              </form>

              {/* Initiate Transaction for User */}
              <form
                onSubmit={handleInitiateTx}
                className="xl:col-span-7 bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Initiate Transaction for Client
                  </h3>
                  <Plus className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Currency
                    </label>
                    <select
                      value={txCurrency}
                      onChange={(e) =>
                        setTxCurrency(e.target.value as CurrencyCode)
                      }
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Direction & Type
                    </label>
                    <select
                      value={`${txDirection}:${txCategory}`}
                      onChange={(e) => {
                        const [dir, cat] = e.target.value.split(':');
                        setTxDirection(dir as TransactionDirection);
                        setTxCategory(cat as TransactionCategory);
                      }}
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    >
                      <option value="credit:deposit">Credit / Deposit</option>
                      <option value="credit:adjustment">
                        Credit Adjustment
                      </option>
                      <option value="debit:transfer">Outbound Transfer</option>
                      <option value="debit:withdrawal">Debit / Withdrawal</option>
                      <option value="debit:fee">Service Fee</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Amount ({txCurrency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="500.00"
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono tabular-nums text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Posting Date
                    </label>
                    <input
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      required
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Posting Mode
                    </label>
                    <select
                      value={txStatus}
                      onChange={(e) =>
                        setTxStatus(e.target.value as TransactionStatus)
                      }
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    >
                      <option value="approved">
                        Approve & Update Balance Now
                      </option>
                      <option value="pending">Queue as Pending</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Reference
                    </label>
                    <input
                      type="text"
                      maxLength={BANKING_LIMITS.maxReferenceLength}
                      value={txReference}
                      onChange={(e) => setTxReference(e.target.value)}
                      placeholder="e.g. ADM-2026-01"
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Ledger Description
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={BANKING_LIMITS.maxDescriptionLength}
                      value={txDescription}
                      onChange={(e) => setTxDescription(e.target.value)}
                      placeholder="e.g. Treasury Settlement Credit"
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Admin Note
                    </label>
                    <input
                      type="text"
                      maxLength={BANKING_LIMITS.maxNoteLength}
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      placeholder="Optional note"
                      className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={initiating}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
                  >
                    {initiating ? 'Processing...' : 'Initiate Transaction'}
                  </button>
                </div>
              </form>
            </div>

            {/* Inline History Editor */}
            {editingTx && (
              <form
                onSubmit={handleSaveHistoryEdit}
                className="bg-[#111827] border border-[#38BDF8]/50 rounded-lg p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
                  <h3 className="text-sm font-semibold text-white">
                    Edit Account History Entry ({editingTx.txId.slice(0, 8)})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    required
                    aria-label="Effective date"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono text-white"
                  />
                  <select
                    value={editCurrency}
                    onChange={(e) =>
                      setEditCurrency(e.target.value as CurrencyCode)
                    }
                    aria-label="Currency"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <select
                    value={editDirection}
                    onChange={(e) =>
                      setEditDirection(e.target.value as TransactionDirection)
                    }
                    aria-label="Direction"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  >
                    <option value="credit">Credit (+)</option>
                    <option value="debit">Debit (-)</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    aria-label="Amount"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono tabular-nums text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as TransactionCategory)
                    }
                    aria-label="Category"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  >
                    <option value="deposit">Deposit</option>
                    <option value="transfer">Transfer</option>
                    <option value="withdrawal">Withdrawal</option>
                    <option value="adjustment">Adjustment</option>
                    <option value="fee">Fee</option>
                  </select>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as TransactionStatus)
                    }
                    aria-label="Status"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="declined">Declined</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={editReference}
                    onChange={(e) => setEditReference(e.target.value)}
                    placeholder="Reference"
                    aria-label="Reference"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Description"
                    aria-label="Description"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  />
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Administrator note"
                    aria-label="Administrator note"
                    className="h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="px-4 py-2 text-xs text-slate-300 bg-[#1E293B] rounded-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyTxId === editingTx.txId}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    Save History Update
                  </button>
                </div>
              </form>
            )}

            {/* User Account History Table */}
            <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E293B] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Client Account History ({userTransactions.length})
                </h3>
                <span className="text-xs text-slate-400">
                  Approve, edit, or remove ledger records
                </span>
              </div>

              {userTransactions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No ledger entries yet for this client. Use Initiate Transaction above to post the first entry.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0F172A] border-b border-[#1E293B] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Description</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E293B] text-xs">
                      {userTransactions.map((tx) => (
                        <tr key={tx.txId}>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                            {tx.effectiveDate}
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-white font-medium">
                              {tx.description}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {tx.category} · Ref {tx.reference} ·{' '}
                              {tx.initiatedBy === 'admin' ? 'Admin' : 'Client'}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                tx.status === 'approved'
                                  ? 'text-emerald-400'
                                  : tx.status === 'declined'
                                    ? 'text-red-400'
                                    : 'text-amber-400'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              tx.direction === 'credit'
                                ? 'text-[#38BDF8]'
                                : 'text-white'
                            }`}
                          >
                            {tx.direction === 'credit' ? '+' : '-'}
                            {formatCurrencyAmount(tx.amount, tx.currency)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {tx.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyTxId === tx.txId}
                                    onClick={() => void handleQuickApprove(tx)}
                                    title="Approve transaction"
                                    aria-label="Approve transaction"
                                    className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-500"
                                  >
                                    <CheckCircle2
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyTxId === tx.txId}
                                    onClick={() => void handleQuickDecline(tx)}
                                    title="Decline transaction"
                                    aria-label="Decline transaction"
                                    className="px-2 py-1 rounded bg-red-600/80 text-white text-[11px] font-semibold hover:bg-red-500"
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                disabled={busyTxId === tx.txId}
                                onClick={() => openEditHistory(tx)}
                                title="Edit history entry"
                                aria-label="Edit history entry"
                                className="p-1.5 rounded bg-[#1E293B] text-slate-300 hover:text-white hover:bg-slate-700"
                              >
                                <Pencil
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={busyTxId === tx.txId}
                                onClick={() => void handleDeleteHistory(tx)}
                                title="Remove history entry"
                                aria-label="Remove history entry"
                                className="p-1.5 rounded bg-[#1E293B] text-slate-400 hover:text-red-400 hover:bg-slate-700"
                              >
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
