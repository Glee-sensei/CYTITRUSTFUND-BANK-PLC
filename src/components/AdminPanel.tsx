import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSearch,
  Inbox,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ServerCrash,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { useFirebaseAuth } from '../context/FirebaseAuthContext';
import { useBankingProfile } from '../context/BankingProfileContext';
import {
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  CHAT_LIMITS,
  markAdminThreadRead,
  sendAdminReply,
  updateAdminThreadStatus,
  type ChatMessage,
  type ChatThread,
} from '../lib/chatService';
import { AdminDashboardView } from './admin/AdminDashboardView';
import { AdminCustomersView } from './admin/AdminCustomersView';
import { AdminAccountsView } from './admin/AdminAccountsView';
import { AdminTransactionsView } from './admin/AdminTransactionsView';
import { AdminApprovalsView } from './admin/AdminApprovalsView';
import { AdminStaffView } from './admin/AdminStaffView';
import { AdminAuditLogsView } from './admin/AdminAuditLogsView';
import { AdminReportsView } from './admin/AdminReportsView';
import { AdminSettingsView } from './admin/AdminSettingsView';

type AdminModule =
  | 'dashboard'
  | 'customers'
  | 'accounts'
  | 'transactions'
  | 'approvals'
  | 'chat'
  | 'staff'
  | 'audit'
  | 'reports'
  | 'settings';

type QueueFilter = 'all' | 'open' | 'unread' | 'resolved';

interface AdminPanelProps {
  onExitAdmin: () => void;
  onOpenCustomerPortal?: () => void;
}

function formatTimestamp(ts: Timestamp | null): string {
  if (!ts) return '--:--';
  try {
    const date = ts.toDate();
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    if (sameDay) {
      return date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

const CANNED_REPLIES = [
  {
    label: 'Greeting',
    text: 'Hello, thank you for contacting Cytitrustfund Bank Plc Support. How may I assist you today?',
  },
  {
    label: 'Transaction Approved',
    text: 'Your requested transaction has been reviewed and approved. Your updated balance is now reflected in Online Banking.',
  },
  {
    label: 'Multi-Currency Info',
    text: 'Cytitrustfund Bank Plc supports segregated accounts in USD, EUR, and GBP with real-time statement tracking.',
  },
];

export function AdminPanel({ onExitAdmin, onOpenCustomerPortal }: AdminPanelProps) {
  const { authReady, user, isAdmin: isFirestoreChatAdmin, adminCheckPending } =
    useFirebaseAuth();
  const {
    authMe,
    loading: profileLoading,
    error: profileError,
    isBackendOffline,
    isBankStaff,
    refreshProfile,
  } = useBankingProfile();

  const [activeModule, setActiveModule] = useState<AdminModule>('dashboard');

  // Preserved Firestore Live Chat state
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [threadsLoaded, setThreadsLoaded] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isFirestoreChatAdmin) {
      setThreads([]);
      setThreadsLoaded(false);
      return;
    }

    const unsubThreads = onSnapshot(
      query(collection(db, 'chat_threads'), orderBy('updatedAt', 'desc'), limit(50)),
      (snapshot) => {
        setThreads(snapshot.docs.map((d) => d.data() as ChatThread));
        setThreadsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'chat_threads');
      }
    );

    return () => {
      unsubThreads();
    };
  }, [authReady, user, isFirestoreChatAdmin]);

  // If Django backend is offline while Firestore Support Desk is active, default straight to Support Desk
  useEffect(() => {
    if (isBackendOffline && isFirestoreChatAdmin && activeModule === 'dashboard') {
      setActiveModule('chat');
    }
  }, [isBackendOffline, isFirestoreChatAdmin, activeModule]);

  const unreadChatCount = useMemo(
    () => threads.filter((t) => t.unreadForAdmin > 0).length,
    [threads]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === 'open' && t.status !== 'open') return false;
      if (filter === 'resolved' && t.status !== 'resolved') return false;
      if (filter === 'unread' && t.unreadForAdmin <= 0) return false;
      if (!q) return true;
      return (
        t.visitorName.toLowerCase().includes(q) ||
        t.visitorEmail.toLowerCase().includes(q) ||
        t.lastMessageText.toLowerCase().includes(q) ||
        t.threadId.toLowerCase().includes(q)
      );
    });
  }, [threads, filter, searchQuery]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.threadId === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  useEffect(() => {
    if (!authReady || !user || !isFirestoreChatAdmin || !selectedThreadId) {
      setMessages([]);
      return;
    }

    const path = `chat_threads/${selectedThreadId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(200));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMessages(snapshot.docs.map((d) => d.data() as ChatMessage));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, user, isFirestoreChatAdmin, selectedThreadId]);

  useEffect(() => {
    if (!selectedThread || !isFirestoreChatAdmin) return;
    if (selectedThread.unreadForAdmin > 0) {
      void markAdminThreadRead(selectedThread.threadId, selectedThread.unreadForAdmin);
    }
  }, [selectedThread, isFirestoreChatAdmin]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedThreadId]);

  async function handleGoogleSignIn() {
    setErrorText(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorText('Sign-in did not complete. Please allow popups and try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSendReply() {
    if (!user || !selectedThread || sending) return;
    const trimmed = replyDraft.trim();
    if (!trimmed) return;

    setErrorText(null);
    setSending(true);
    try {
      await sendAdminReply({
        adminUser: user,
        threadId: selectedThread.threadId,
        text: trimmed,
      });
      setReplyDraft('');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSendReply();
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendReply();
    }
  }

  async function handleToggleStatus() {
    if (!selectedThread || statusUpdating) return;
    setErrorText(null);
    setStatusUpdating(true);
    try {
      const nextStatus = selectedThread.status === 'open' ? 'resolved' : 'open';
      await updateAdminThreadStatus(selectedThread.threadId, nextStatus);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Failed to update thread status.'
      );
    } finally {
      setStatusUpdating(false);
    }
  }

  if (!authReady || (user && (adminCheckPending || profileLoading))) {
    return (
      <div className="min-h-screen bg-[#0B111A] text-slate-100 flex items-center justify-center px-5">
        <div className="text-sm text-slate-400 font-mono">
          Verifying administrator session and banking permissions...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B111A] text-slate-100 flex flex-col justify-between px-5 py-8">
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight text-white">
            Cytitrustfund Operations Console
          </span>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to Public Site</span>
          </button>
        </div>

        <div className="max-w-md w-full mx-auto bg-[#111827] border border-[#1E293B] rounded-lg p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-md bg-[#1E293B] text-[#38BDF8] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-white">
              Staff &amp; Administrator Sign In
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in with an authorized bank staff Google account to access customer accounts, double-entry ledger operations, approvals, audit logs, and live support.
            </p>
          </div>

          {errorText && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-900/60 rounded-md px-3 py-2.5">
              {errorText}
            </p>
          )}

          <button
            type="button"
            disabled={authLoading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
          >
            {authLoading ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>

        <div className="max-w-7xl w-full mx-auto text-center text-xs text-slate-500">
          Cytitrustfund Bank Plc · Academic Banking Administration
        </div>
      </div>
    );
  }

  const hasPortalAccess = isBankStaff || (isBackendOffline && isFirestoreChatAdmin);

  if (!hasPortalAccess) {
    return (
      <div className="min-h-screen bg-[#0B111A] text-slate-100 flex items-center justify-center px-5">
        <div className="max-w-md w-full bg-[#111827] border border-[#1E293B] rounded-lg p-8 space-y-5">
          <div className="w-10 h-10 rounded-md bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-white">
              {isBackendOffline
                ? 'Django Banking API Unreachable'
                : 'Staff Authorization Required'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Signed in as <span className="text-slate-200 font-medium">{user.email}</span>.{' '}
              {isBackendOffline
                ? profileError || 'Start the Django REST backend server to verify staff permissions.'
                : `Your current banking role is ${authMe?.user.role_display ?? 'Customer'}, which does not permit access to the Administrator Operations Console.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-2">
            {isBackendOffline && (
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8]"
              >
                Retry Connection
              </button>
            )}
            {onOpenCustomerPortal && (
              <button
                type="button"
                onClick={onOpenCustomerPortal}
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-[#102B50] border border-[#2457A7] rounded-md hover:bg-[#2457A7]"
              >
                Customer Banking Portal
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-200 bg-[#1E293B] rounded-md hover:bg-slate-700"
            >
              Switch Account
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-300 border border-[#1E293B] rounded-md hover:bg-[#1E293B]"
            >
              Public Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  const staffUser = authMe?.user ?? null;
  const staffRole = staffUser?.role ?? 'support_officer';
  const canOperateAccounts =
    staffRole === 'operations_admin' || staffRole === 'super_admin';
  const isSuperAdmin = staffRole === 'super_admin';

  const moduleNav: Array<{
    id: AdminModule;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'transactions', label: 'Transactions', icon: ListOrdered },
    { id: 'approvals', label: 'Pending Approvals', icon: ClipboardCheck },
    {
      id: 'chat',
      label: 'Support Desk',
      icon: MessageSquareText,
      badge: unreadChatCount > 0 ? unreadChatCount : undefined,
    },
    { id: 'staff', label: 'Staff & Permissions', icon: UserCog },
    { id: 'audit', label: 'Audit Logs', icon: FileSearch },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const currentModuleTitle =
    moduleNav.find((m) => m.id === activeModule)?.label ?? 'Dashboard';

  return (
    <div className="h-screen bg-[#0B111A] text-slate-100 flex overflow-hidden">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#111827] border-r border-[#1E293B] flex-col justify-between overflow-y-auto">
        <div>
          <div className="h-16 px-5 border-b border-[#1E293B] flex items-center justify-between">
            <span className="text-sm font-semibold tracking-tight text-white">
              Cytitrustfund Ops
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0B111A] border border-[#1E293B] text-[#C5A46D]">
              ADMIN
            </span>
          </div>

          <nav aria-label="Administrator modules" className="p-3 space-y-1">
            <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              10-Module Banking Desk
            </p>
            {moduleNav.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs transition-colors ${
                    active
                      ? 'bg-[#1E293B] text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#1E293B]/50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="font-mono tabular-nums text-[11px] text-amber-400 font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeModule === 'chat' && (
            <div className="p-3 pt-4 border-t border-[#1E293B] space-y-1">
              <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                Support Queue Filters
              </p>
              {(
                [
                  ['all', 'All Threads'],
                  ['open', 'Open Queue'],
                  ['unread', 'Unread'],
                  ['resolved', 'Resolved'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors ${
                    filter === id
                      ? 'bg-[#2563EB]/20 text-[#38BDF8] font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[#1E293B] space-y-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-white truncate">
              {staffUser?.full_name || user.displayName || 'Administrator'}
            </p>
            <p className="text-[11px] text-[#38BDF8] truncate font-medium">
              {staffUser?.role_display || 'Support Desk Admin'}
            </p>
            <p className="text-[11px] text-slate-400 truncate font-mono">
              {user.email}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-[#1E293B] rounded-md hover:bg-slate-700 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Public Site</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white border border-[#1E293B] rounded-md hover:bg-[#1E293B]/60 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Bar */}
        <header className="h-16 px-4 sm:px-6 bg-[#111827] border-b border-[#1E293B] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs text-slate-500 hidden sm:inline">
              Operations Desk
            </span>
            <span className="text-xs text-slate-600 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm font-semibold text-white truncate">
              {currentModuleTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {activeModule === 'chat' && (
              <div className="relative hidden sm:block w-64">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search visitor or message..."
                  aria-label="Search conversations"
                  className="w-full h-9 pl-9 pr-3 rounded-md bg-[#0B111A] border border-[#1E293B] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={onExitAdmin}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#1E293B] rounded-md hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Public Site</span>
            </button>
          </div>
        </header>

        {/* Mobile/Tablet Module Switcher */}
        <div className="lg:hidden px-4 py-2.5 bg-[#111827] border-b border-[#1E293B] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {moduleNav.map((item) => {
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-400 hover:text-white bg-[#0B111A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Backend Offline Notice when running Support Desk only */}
        {isBackendOffline && activeModule !== 'chat' && (
          <div className="m-6 bg-[#111827] border border-red-900/50 rounded-lg p-6 max-w-xl space-y-4">
            <div className="flex items-center gap-2.5 text-red-300 text-sm font-semibold">
              <ServerCrash className="w-5 h-5" aria-hidden="true" />
              <span>Django Banking Backend Offline</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {profileError} Start the local Python Django REST server (`cytitrustfund-backend`) to load customers, multi-currency balances, double-entry ledger approvals, audit logs, and financial reports. The Firestore Live Support Desk remains available right now.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void refreshProfile()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Backend Connection</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('chat')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[#1E293B] text-slate-200 hover:bg-slate-700"
              >
                <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Support Desk</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Module Body */}
        {!isBackendOffline && activeModule === 'dashboard' && (
          <AdminDashboardView onNavigate={(id) => setActiveModule(id as AdminModule)} />
        )}
        {!isBackendOffline && activeModule === 'customers' && (
          <AdminCustomersView
            canEdit={canOperateAccounts}
            initiatorEmail={user.email || ''}
          />
        )}
        {!isBackendOffline && activeModule === 'accounts' && (
          <AdminAccountsView
            canEdit={canOperateAccounts}
            initiatorEmail={user.email || ''}
          />
        )}
        {!isBackendOffline && activeModule === 'transactions' && (
          <AdminTransactionsView canReverse={canOperateAccounts} />
        )}
        {!isBackendOffline && activeModule === 'approvals' && staffUser && (
          <AdminApprovalsView
            currentUserId={staffUser.id}
            currentUserRole={staffUser.role}
          />
        )}
        {!isBackendOffline && activeModule === 'staff' && staffUser && (
          <AdminStaffView
            isSuperAdmin={isSuperAdmin}
            currentUserId={staffUser.id}
          />
        )}
        {!isBackendOffline && activeModule === 'audit' && (
          <AdminAuditLogsView role={staffRole} />
        )}
        {!isBackendOffline && activeModule === 'reports' && <AdminReportsView />}
        {!isBackendOffline && activeModule === 'settings' && staffUser && (
          <AdminSettingsView authUser={staffUser} />
        )}

        {/* Module 6: Preserved Firestore Live Support Chat Inbox */}
        {activeModule === 'chat' && !isFirestoreChatAdmin && (
          <div className="flex-1 p-6">
            <div className="max-w-lg bg-[#111827] border border-[#1E293B] rounded-md p-6 space-y-2">
              <p className="text-sm font-semibold text-white">
                Firestore Live Chat Authorization Required
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Live support chat threads are stored in Firestore and require the signed-in Google account to be registered in the Firestore administrator allowlist.
              </p>
            </div>
          </div>
        )}

        {activeModule === 'chat' && isFirestoreChatAdmin && (
          <div className="flex-1 flex min-h-0">
            <section
              aria-label="Conversation queue"
              className={`${
                selectedThread ? 'hidden md:flex' : 'flex'
              } w-full md:w-[340px] lg:w-[360px] shrink-0 bg-[#0F172A] border-r border-[#1E293B] flex-col`}
            >
              <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
                {!threadsLoaded ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="h-16 rounded-md bg-[#111827] animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <Inbox className="w-7 h-7 text-slate-600 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-300">
                      No conversations found
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Incoming messages submitted through the public Live Chat button will appear here immediately.
                    </p>
                  </div>
                ) : (
                  filteredThreads.map((thread) => {
                    const isSelected = selectedThreadId === thread.threadId;
                    return (
                      <button
                        key={thread.threadId}
                        type="button"
                        onClick={() => setSelectedThreadId(thread.threadId)}
                        className={`w-full text-left px-4 py-3.5 transition-colors ${
                          isSelected ? 'bg-[#1E293B]' : 'hover:bg-[#111827]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {thread.visitorName}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                            {formatTimestamp(thread.updatedAt)}
                          </span>
                        </div>

                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {thread.visitorEmail}
                        </p>

                        <p className="text-xs text-slate-300 line-clamp-1 mt-1.5">
                          {thread.lastSenderRole === 'admin' ? 'You: ' : ''}
                          {thread.lastMessageText}
                        </p>

                        <div className="flex items-center gap-2 mt-2 text-[11px]">
                          <span
                            className={
                              thread.status === 'open'
                                ? 'text-emerald-400 font-medium'
                                : 'text-slate-500 font-medium'
                            }
                          >
                            {thread.status === 'open' ? 'Open' : 'Resolved'}
                          </span>
                          {thread.unreadForAdmin > 0 && (
                            <>
                              <span className="text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-amber-400 font-semibold font-mono tabular-nums">
                                {thread.unreadForAdmin} unread
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            <main
              className={`${
                selectedThread ? 'flex' : 'hidden md:flex'
              } flex-1 flex-col bg-[#0B111A] min-w-0`}
            >
              {!selectedThread ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-lg bg-[#111827] border border-[#1E293B] text-slate-400 flex items-center justify-center">
                    <MessageSquareText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h2 className="text-base font-semibold text-white">
                    Select a conversation
                  </h2>
                  <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                    Choose a visitor thread from the inbox on the left to inspect messages and send a live administrator reply.
                  </p>
                </div>
              ) : (
                <>
                  <div className="px-4 sm:px-6 py-3.5 bg-[#111827] border-b border-[#1E293B] flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedThreadId(null)}
                        aria-label="Back to inbox"
                        className="md:hidden p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-[#1E293B]"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <h2 className="text-sm font-semibold text-white truncate">
                            {selectedThread.visitorName}
                          </h2>
                          <span className="text-xs text-slate-500 hidden sm:inline">
                            ·
                          </span>
                          <span
                            className={`text-xs font-medium hidden sm:inline ${
                              selectedThread.status === 'open'
                                ? 'text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {selectedThread.status === 'open' ? 'Open' : 'Resolved'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate font-mono">
                          {selectedThread.visitorEmail} · ID{' '}
                          {selectedThread.threadId.slice(0, 10)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={statusUpdating}
                      onClick={() => void handleToggleStatus()}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        selectedThread.status === 'open'
                          ? 'border-[#1E293B] bg-[#1E293B] text-slate-100 hover:bg-slate-700'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                      }`}
                    >
                      {selectedThread.status === 'open' ? (
                        <>
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>Mark Resolved</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reopen Thread</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
                    {messages.map((msg) => {
                      const isAdminMsg = msg.senderRole === 'admin';
                      return (
                        <div
                          key={msg.messageId}
                          className={`flex flex-col ${
                            isAdminMsg ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1 text-[11px] text-slate-400">
                            <span className="font-medium text-slate-300">
                              {isAdminMsg
                                ? `${msg.senderName} (Admin)`
                                : msg.senderName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTimestamp(msg.createdAt)}
                            </span>
                          </div>
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isAdminMsg
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-[#111827] text-slate-100 border border-[#1E293B]'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {errorText && (
                    <div className="px-6 py-2 bg-red-950/60 border-t border-red-900/60 text-xs text-red-300">
                      {errorText}
                    </div>
                  )}

                  <div className="p-4 sm:px-6 bg-[#111827] border-t border-[#1E293B] space-y-3 shrink-0">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                        Quick templates:
                      </span>
                      {CANNED_REPLIES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => setReplyDraft(tpl.text)}
                          className="px-2.5 py-1 text-xs text-slate-300 bg-[#0B111A] border border-[#1E293B] rounded-md hover:border-[#38BDF8]/50 hover:text-white whitespace-nowrap shrink-0 transition-colors"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleFormSubmit} className="flex items-end gap-3">
                      <textarea
                        rows={2}
                        value={replyDraft}
                        maxLength={CHAT_LIMITS.maxMessageLength}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        onKeyDown={handleComposerKeyDown}
                        placeholder={`Reply to ${selectedThread.visitorName}...`}
                        aria-label="Administrator reply"
                        className="flex-1 resize-none rounded-md bg-[#0B111A] border border-[#1E293B] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                      />
                      <button
                        type="submit"
                        disabled={sending || !replyDraft.trim()}
                        className="h-11 px-5 rounded-md bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-40 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>{sending ? 'Sending...' : 'Send Reply'}</span>
                      </button>
                    </form>
                  </div>
                </>
              )}
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
