import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Pencil,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  approvePendingTransaction,
  BANKING_LIMITS,
  declinePendingTransaction,
  deleteTransactionHistoryEntry,
  formatCurrencyAmount,
  updateTransactionHistoryEntry,
  type BankTransaction,
  type CurrencyCode,
  type TransactionCategory,
  type TransactionDirection,
  type TransactionStatus,
} from '../../lib/bankingService';

interface AdminApprovalsViewProps {
  transactions: BankTransaction[];
  loaded: boolean;
}

type StatusFilter = 'pending' | 'all' | 'approved' | 'declined';

export function AdminApprovalsView({
  transactions,
  loaded,
}: AdminApprovalsViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('pending');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [editingTx, setEditingTx] = useState<BankTransaction | null>(null);
  const [editCurrency, setEditCurrency] = useState<CurrencyCode>('USD');
  const [editDirection, setEditDirection] =
    useState<TransactionDirection>('credit');
  const [editAmount, setEditAmount] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editReference, setEditReference] = useState('');
  const [editCategory, setEditCategory] =
    useState<TransactionCategory>('transfer');
  const [editStatus, setEditStatus] = useState<TransactionStatus>('approved');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let declined = 0;
    for (const tx of transactions) {
      if (tx.status === 'pending') pending += 1;
      else if (tx.status === 'approved') approved += 1;
      else declined += 1;
    }
    return { pending, approved, declined, all: transactions.length };
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter !== 'all' && tx.status !== filter) return false;
      if (!q) return true;
      return (
        tx.ownerName.toLowerCase().includes(q) ||
        tx.ownerEmail.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        tx.currency.toLowerCase().includes(q)
      );
    });
  }, [transactions, filter, search]);

  async function handleApprove(tx: BankTransaction) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(tx.txId);
    try {
      await approvePendingTransaction({
        txId: tx.txId,
        adminNote: noteById[tx.txId] || 'Approved by administrator',
      });
      setSuccessMsg(
        `Approved ${formatCurrencyAmount(tx.amount, tx.currency)} for ${tx.ownerName}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to approve transaction.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecline(tx: BankTransaction) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(tx.txId);
    try {
      await declinePendingTransaction({
        txId: tx.txId,
        adminNote: noteById[tx.txId] || 'Declined by administrator',
      });
      setSuccessMsg(`Declined request for ${tx.ownerName}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to decline transaction.'
      );
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(tx: BankTransaction) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingTx(tx);
    setEditCurrency(tx.currency);
    setEditDirection(tx.direction);
    setEditAmount(String(tx.amount));
    setEditDescription(tx.description);
    setEditReference(tx.reference);
    setEditCategory(tx.category);
    setEditStatus(tx.status);
    setEditDate(tx.effectiveDate);
    setEditNote(tx.adminNote);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingTx) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedAmount = Number.parseFloat(editAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Enter a valid positive amount.');
      return;
    }

    setBusyId(editingTx.txId);
    try {
      await updateTransactionHistoryEntry({
        txId: editingTx.txId,
        currency: editCurrency,
        direction: editDirection,
        amount: parsedAmount,
        description: editDescription,
        reference: editReference,
        category: editCategory,
        status: editStatus,
        adminNote: editNote,
        effectiveDate: editDate,
      });
      setSuccessMsg('Transaction history entry and account balance updated.');
      setEditingTx(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update history entry.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(tx: BankTransaction) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyId(tx.txId);
    try {
      await deleteTransactionHistoryEntry(tx.txId);
      setSuccessMsg('History entry removed and balance reconciled.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to remove entry.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 bg-[#0B111A]">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <p className="text-xs text-slate-400">Pending Approvals</p>
          <p className="text-2xl font-semibold text-amber-400 font-mono tabular-nums mt-1">
            {counts.pending}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <p className="text-xs text-slate-400">Approved Entries</p>
          <p className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums mt-1">
            {counts.approved}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <p className="text-xs text-slate-400">Declined Entries</p>
          <p className="text-2xl font-semibold text-slate-300 font-mono tabular-nums mt-1">
            {counts.declined}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <p className="text-xs text-slate-400">Total Ledger Records</p>
          <p className="text-2xl font-semibold text-white font-mono tabular-nums mt-1">
            {counts.all}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-md bg-red-950/60 border border-red-900/60 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="px-4 py-3 rounded-md bg-emerald-950/60 border border-emerald-800/60 text-xs text-emerald-300">
          {successMsg}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#111827] border border-[#1E293B] rounded-lg self-start">
          {(
            [
              ['pending', `Pending (${counts.pending})`],
              ['all', `All (${counts.all})`],
              ['approved', `Approved (${counts.approved})`],
              ['declined', `Declined (${counts.declined})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                filter === id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by client, reference, currency..."
            aria-label="Filter transactions"
            className="w-full h-9 pl-9 pr-3 rounded-md bg-[#111827] border border-[#1E293B] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      {/* Edit Modal Form (when editing an entry) */}
      {editingTx && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#111827] border border-[#38BDF8]/40 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Update History Entry — {editingTx.ownerName}
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                {editingTx.ownerEmail} · TX {editingTx.txId.slice(0, 10)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingTx(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Effective Date
              </label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Currency
              </label>
              <select
                value={editCurrency}
                onChange={(e) =>
                  setEditCurrency(e.target.value as CurrencyCode)
                }
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Direction
              </label>
              <select
                value={editDirection}
                onChange={(e) =>
                  setEditDirection(e.target.value as TransactionDirection)
                }
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              >
                <option value="credit">Credit (+)</option>
                <option value="debit">Debit (-)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs font-mono tabular-nums text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Category
              </label>
              <select
                value={editCategory}
                onChange={(e) =>
                  setEditCategory(e.target.value as TransactionCategory)
                }
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              >
                <option value="transfer">Transfer</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="adjustment">Adjustment</option>
                <option value="fee">Fee</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Status
              </label>
              <select
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(e.target.value as TransactionStatus)
                }
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="declined">Declined</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Reference
              </label>
              <input
                type="text"
                maxLength={BANKING_LIMITS.maxReferenceLength}
                value={editReference}
                onChange={(e) => setEditReference(e.target.value)}
                required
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
                maxLength={BANKING_LIMITS.maxDescriptionLength}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Administrator Note
              </label>
              <input
                type="text"
                maxLength={BANKING_LIMITS.maxNoteLength}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Optional note visible to user"
                className="w-full h-9 px-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingTx(null)}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#1E293B] rounded-md hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === editingTx.txId}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {busyId === editingTx.txId
                ? 'Saving...'
                : 'Save & Sync Balance'}
            </button>
          </div>
        </form>
      )}

      {/* Transactions Table */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
        {!loaded ? (
          <div className="p-6 text-xs font-mono text-slate-400">
            Loading transaction queue...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-white">
              No {filter === 'all' ? '' : filter} transactions found
            </p>
            <p className="text-xs text-slate-400">
              Client requests and administrator-initiated ledger entries appear here in real time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E293B] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 bg-[#0F172A]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Client Account</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B] text-xs">
                {filtered.map((tx) => {
                  const isBusy = busyId === tx.txId;
                  return (
                    <tr
                      key={tx.txId}
                      className="hover:bg-[#1E293B]/35 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap align-top">
                        {tx.effectiveDate}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-semibold text-white">
                          {tx.ownerName}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono">
                          {tx.ownerEmail}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <p className="text-slate-100 font-medium">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {tx.category} · Ref {tx.reference} ·{' '}
                          {tx.initiatedBy === 'admin' ? 'Admin' : 'Client'}
                        </p>
                        {tx.status === 'pending' && (
                          <input
                            type="text"
                            value={noteById[tx.txId] ?? ''}
                            onChange={(e) =>
                              setNoteById((prev) => ({
                                ...prev,
                                [tx.txId]: e.target.value,
                              }))
                            }
                            placeholder="Optional approval/decline note..."
                            className="mt-2 w-full h-8 px-2.5 rounded bg-[#0B111A] border border-[#1E293B] text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                          />
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <span
                          className={`font-semibold ${
                            tx.status === 'approved'
                              ? 'text-emerald-400'
                              : tx.status === 'declined'
                                ? 'text-red-400'
                                : 'text-amber-400'
                          }`}
                        >
                          {tx.status === 'pending'
                            ? 'Pending'
                            : tx.status === 'approved'
                              ? 'Approved'
                              : 'Declined'}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap align-top ${
                          tx.direction === 'credit'
                            ? 'text-[#38BDF8]'
                            : 'text-white'
                        }`}
                      >
                        {tx.direction === 'credit' ? '+' : '-'}
                        {formatCurrencyAmount(tx.amount, tx.currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1.5">
                          {tx.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleApprove(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold disabled:opacity-50"
                              >
                                <CheckCircle2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDecline(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-semibold disabled:opacity-50"
                              >
                                <XCircle
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Decline</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(tx)}
                            title="Edit history entry"
                            aria-label="Edit history entry"
                            className="p-1.5 rounded bg-[#1E293B] text-slate-300 hover:text-white hover:bg-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(tx)}
                            title="Delete history entry"
                            aria-label="Delete history entry"
                            className="p-1.5 rounded bg-[#1E293B] text-slate-400 hover:text-red-400 hover:bg-slate-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
