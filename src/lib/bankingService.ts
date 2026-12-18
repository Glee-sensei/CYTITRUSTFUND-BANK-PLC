import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export const BANKING_LIMITS = {
  maxNameLength: 120,
  maxEmailLength: 254,
  maxDescriptionLength: 240,
  maxReferenceLength: 120,
  maxNoteLength: 500,
  maxAmount: 100_000_000,
  idPattern: /^[a-zA-Z0-9_-]+$/,
} as const;

export type CurrencyCode = 'USD' | 'EUR' | 'GBP';
export type AccountStatus = 'active' | 'under_review' | 'restricted';
export type TransactionDirection = 'credit' | 'debit';
export type TransactionStatus = 'pending' | 'approved' | 'declined';
export type TransactionCategory =
  | 'transfer'
  | 'deposit'
  | 'withdrawal'
  | 'adjustment'
  | 'fee';

export interface BankAccount {
  uid: string;
  ownerName: string;
  ownerEmail: string;
  accountStatus: AccountStatus;
  accountNumberUsd: string;
  accountNumberEur: string;
  accountNumberGbp: string;
  balanceUsd: number;
  balanceEur: number;
  balanceGbp: number;
  riskNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BankTransaction {
  txId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  currency: CurrencyCode;
  direction: TransactionDirection;
  amount: number;
  description: string;
  reference: string;
  category: TransactionCategory;
  status: TransactionStatus;
  initiatedBy: 'user' | 'admin';
  adminNote: string;
  effectiveDate: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function assertValidId(id: string, label: string) {
  if (!id || id.length > 128 || !BANKING_LIMITS.idPattern.test(id)) {
    throw new Error(`Invalid ${label} identifier.`);
  }
}

function balanceKeyForCurrency(
  currency: CurrencyCode
): 'balanceUsd' | 'balanceEur' | 'balanceGbp' {
  switch (currency) {
    case 'USD':
      return 'balanceUsd';
    case 'EUR':
      return 'balanceEur';
    case 'GBP':
      return 'balanceGbp';
  }
}

function deriveLastFour(uid: string, offset: number): string {
  let hash = 1315423911 + offset * 7919;
  for (let i = 0; i < uid.length; i += 1) {
    hash = ((hash << 5) + hash + uid.charCodeAt(i)) >>> 0;
  }
  return String(1000 + (hash % 9000));
}

export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode
): string {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function ensureUserBankAccount(user: User): Promise<BankAccount> {
  if (!user.email || !user.emailVerified) {
    throw new Error('A verified Google account is required.');
  }
  assertValidId(user.uid, 'user');

  const path = `bank_accounts/${user.uid}`;
  const ref = doc(db, 'bank_accounts', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    return existingSnap.data() as BankAccount;
  }

  const ownerEmail = clampString(user.email, BANKING_LIMITS.maxEmailLength);
  const ownerName = clampString(
    user.displayName || ownerEmail.split('@')[0] || 'Client',
    BANKING_LIMITS.maxNameLength
  );

  const payload = {
    uid: user.uid,
    ownerName,
    ownerEmail,
    accountStatus: 'active' as AccountStatus,
    accountNumberUsd: `•••• ${deriveLastFour(user.uid, 1)}`,
    accountNumberEur: `•••• ${deriveLastFour(user.uid, 2)}`,
    accountNumberGbp: `•••• ${deriveLastFour(user.uid, 3)}`,
    balanceUsd: 18450,
    balanceEur: 7240.5,
    balanceGbp: 5610.25,
    riskNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as BankAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitUserTransactionRequest(params: {
  user: User;
  currency: CurrencyCode;
  direction: TransactionDirection;
  amount: number;
  description: string;
  reference: string;
  category: TransactionCategory;
}): Promise<string> {
  const { user, currency, direction, amount, description, reference, category } =
    params;

  if (!user.email || !user.emailVerified) {
    throw new Error('A verified Google account is required.');
  }
  assertValidId(user.uid, 'user');

  const cleanAmount = roundMoney(amount);
  if (
    !Number.isFinite(cleanAmount) ||
    cleanAmount <= 0 ||
    cleanAmount > BANKING_LIMITS.maxAmount
  ) {
    throw new Error('Enter a valid positive amount.');
  }

  const cleanDescription = clampString(
    description,
    BANKING_LIMITS.maxDescriptionLength
  );
  const cleanReference = clampString(
    reference || 'Client Online Request',
    BANKING_LIMITS.maxReferenceLength
  );
  if (!cleanDescription) {
    throw new Error('Please enter a transaction description.');
  }

  const txRef = doc(collection(db, 'transactions'));
  const path = `transactions/${txRef.id}`;

  const ownerEmail = clampString(user.email, BANKING_LIMITS.maxEmailLength);
  const ownerName = clampString(
    user.displayName || ownerEmail.split('@')[0] || 'Client',
    BANKING_LIMITS.maxNameLength
  );

  try {
    await setDoc(txRef, {
      txId: txRef.id,
      ownerUid: user.uid,
      ownerName,
      ownerEmail,
      currency,
      direction,
      amount: cleanAmount,
      description: cleanDescription,
      reference: cleanReference,
      category,
      status: 'pending',
      initiatedBy: 'user',
      adminNote: '',
      effectiveDate: todayIsoDate(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return txRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approvePendingTransaction(params: {
  txId: string;
  adminNote?: string;
}): Promise<void> {
  const { txId, adminNote = '' } = params;
  assertValidId(txId, 'transaction');

  const txRef = doc(db, 'transactions', txId);
  const cleanNote = clampString(adminNote, BANKING_LIMITS.maxNoteLength);

  try {
    await runTransaction(db, async (trx) => {
      const txSnap = await trx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('Transaction record no longer exists.');
      }
      const txData = txSnap.data() as BankTransaction;
      if (txData.status !== 'pending') {
        throw new Error('Only pending transactions can be approved.');
      }

      const accRef = doc(db, 'bank_accounts', txData.ownerUid);
      const accSnap = await trx.get(accRef);
      if (!accSnap.exists()) {
        throw new Error('Target user bank account does not exist.');
      }
      const accData = accSnap.data() as BankAccount;

      const key = balanceKeyForCurrency(txData.currency);
      const currentBalance = accData[key];
      const nextBalance =
        txData.direction === 'credit'
          ? roundMoney(currentBalance + txData.amount)
          : roundMoney(currentBalance - txData.amount);

      if (nextBalance < 0) {
        throw new Error(
          `Insufficient ${txData.currency} balance (${formatCurrencyAmount(
            currentBalance,
            txData.currency
          )}) to approve this debit.`
        );
      }

      trx.update(accRef, {
        [key]: nextBalance,
        updatedAt: serverTimestamp(),
      });

      trx.update(txRef, {
        status: 'approved',
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Insufficient') ||
        error.message.includes('Only pending') ||
        error.message.includes('does not exist'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function declinePendingTransaction(params: {
  txId: string;
  adminNote?: string;
}): Promise<void> {
  const { txId, adminNote = '' } = params;
  assertValidId(txId, 'transaction');

  const txRef = doc(db, 'transactions', txId);
  const cleanNote = clampString(
    adminNote || 'Declined by administrator',
    BANKING_LIMITS.maxNoteLength
  );

  try {
    await updateDoc(txRef, {
      status: 'declined',
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${txId}`);
  }
}

export async function initiateAdminTransaction(params: {
  account: BankAccount;
  currency: CurrencyCode;
  direction: TransactionDirection;
  amount: number;
  description: string;
  reference: string;
  category: TransactionCategory;
  status: TransactionStatus;
  adminNote: string;
  effectiveDate: string;
}): Promise<string> {
  const {
    account,
    currency,
    direction,
    amount,
    description,
    reference,
    category,
    status,
    adminNote,
    effectiveDate,
  } = params;

  assertValidId(account.uid, 'account');
  const cleanAmount = roundMoney(amount);
  if (
    !Number.isFinite(cleanAmount) ||
    cleanAmount <= 0 ||
    cleanAmount > BANKING_LIMITS.maxAmount
  ) {
    throw new Error('Enter a valid positive transaction amount.');
  }

  const cleanDescription = clampString(
    description,
    BANKING_LIMITS.maxDescriptionLength
  );
  const cleanReference = clampString(
    reference || 'Admin Operations Entry',
    BANKING_LIMITS.maxReferenceLength
  );
  const cleanNote = clampString(adminNote, BANKING_LIMITS.maxNoteLength);
  const cleanDate = clampString(effectiveDate || todayIsoDate(), 40);

  if (!cleanDescription) {
    throw new Error('Transaction description is required.');
  }

  const accRef = doc(db, 'bank_accounts', account.uid);
  const txRef = doc(collection(db, 'transactions'));

  try {
    await runTransaction(db, async (trx) => {
      const accSnap = await trx.get(accRef);
      if (!accSnap.exists()) {
        throw new Error('Target bank account was not found.');
      }
      const accData = accSnap.data() as BankAccount;

      if (status === 'approved') {
        const key = balanceKeyForCurrency(currency);
        const currentBalance = accData[key];
        const nextBalance =
          direction === 'credit'
            ? roundMoney(currentBalance + cleanAmount)
            : roundMoney(currentBalance - cleanAmount);

        if (nextBalance < 0) {
          throw new Error(
            `Insufficient ${currency} balance (${formatCurrencyAmount(
              currentBalance,
              currency
            )}) for an immediate debit.`
          );
        }

        trx.update(accRef, {
          [key]: nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      trx.set(txRef, {
        txId: txRef.id,
        ownerUid: accData.uid,
        ownerName: accData.ownerName,
        ownerEmail: accData.ownerEmail,
        currency,
        direction,
        amount: cleanAmount,
        description: cleanDescription,
        reference: cleanReference,
        category,
        status,
        initiatedBy: 'admin',
        adminNote: cleanNote,
        effectiveDate: cleanDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return txRef.id;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Insufficient') ||
        error.message.includes('not found'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txRef.id}`);
  }
}

export async function updateTransactionHistoryEntry(params: {
  txId: string;
  currency: CurrencyCode;
  direction: TransactionDirection;
  amount: number;
  description: string;
  reference: string;
  category: TransactionCategory;
  status: TransactionStatus;
  adminNote: string;
  effectiveDate: string;
}): Promise<void> {
  const {
    txId,
    currency,
    direction,
    amount,
    description,
    reference,
    category,
    status,
    adminNote,
    effectiveDate,
  } = params;

  assertValidId(txId, 'transaction');
  const cleanAmount = roundMoney(amount);
  if (
    !Number.isFinite(cleanAmount) ||
    cleanAmount <= 0 ||
    cleanAmount > BANKING_LIMITS.maxAmount
  ) {
    throw new Error('Amount must be greater than zero.');
  }

  const cleanDescription = clampString(
    description,
    BANKING_LIMITS.maxDescriptionLength
  );
  const cleanReference = clampString(
    reference || 'Admin Adjustment',
    BANKING_LIMITS.maxReferenceLength
  );
  const cleanNote = clampString(adminNote, BANKING_LIMITS.maxNoteLength);
  const cleanDate = clampString(effectiveDate || todayIsoDate(), 40);

  if (!cleanDescription) {
    throw new Error('Description cannot be empty.');
  }

  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (trx) => {
      const txSnap = await trx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('Transaction entry not found.');
      }
      const oldTx = txSnap.data() as BankTransaction;

      const accRef = doc(db, 'bank_accounts', oldTx.ownerUid);
      const accSnap = await trx.get(accRef);
      if (!accSnap.exists()) {
        throw new Error('Associated bank account not found.');
      }
      const acc = accSnap.data() as BankAccount;

      const nextBalances: Record<
        'balanceUsd' | 'balanceEur' | 'balanceGbp',
        number
      > = {
        balanceUsd: acc.balanceUsd,
        balanceEur: acc.balanceEur,
        balanceGbp: acc.balanceGbp,
      };

      // Reverse previous approved effect
      if (oldTx.status === 'approved') {
        const oldKey = balanceKeyForCurrency(oldTx.currency);
        const reverseDelta =
          oldTx.direction === 'credit' ? -oldTx.amount : oldTx.amount;
        nextBalances[oldKey] = roundMoney(nextBalances[oldKey] + reverseDelta);
      }

      // Apply new approved effect
      if (status === 'approved') {
        const newKey = balanceKeyForCurrency(currency);
        const applyDelta = direction === 'credit' ? cleanAmount : -cleanAmount;
        nextBalances[newKey] = roundMoney(nextBalances[newKey] + applyDelta);
      }

      if (
        nextBalances.balanceUsd < 0 ||
        nextBalances.balanceEur < 0 ||
        nextBalances.balanceGbp < 0
      ) {
        throw new Error(
          'This history adjustment would result in a negative currency balance.'
        );
      }

      const balanceUpdates: Partial<
        Pick<BankAccount, 'balanceUsd' | 'balanceEur' | 'balanceGbp'>
      > & { updatedAt: ReturnType<typeof serverTimestamp> } = {
        updatedAt: serverTimestamp(),
      };
      let balanceChanged = false;
      if (nextBalances.balanceUsd !== acc.balanceUsd) {
        balanceUpdates.balanceUsd = nextBalances.balanceUsd;
        balanceChanged = true;
      }
      if (nextBalances.balanceEur !== acc.balanceEur) {
        balanceUpdates.balanceEur = nextBalances.balanceEur;
        balanceChanged = true;
      }
      if (nextBalances.balanceGbp !== acc.balanceGbp) {
        balanceUpdates.balanceGbp = nextBalances.balanceGbp;
        balanceChanged = true;
      }

      if (balanceChanged) {
        trx.update(accRef, balanceUpdates);
      }

      trx.update(txRef, {
        currency,
        direction,
        amount: cleanAmount,
        description: cleanDescription,
        reference: cleanReference,
        category,
        status,
        adminNote: cleanNote,
        effectiveDate: cleanDate,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('negative currency balance') ||
        error.message.includes('not found'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function deleteTransactionHistoryEntry(txId: string): Promise<void> {
  assertValidId(txId, 'transaction');
  const txRef = doc(db, 'transactions', txId);

  try {
    await runTransaction(db, async (trx) => {
      const txSnap = await trx.get(txRef);
      if (!txSnap.exists()) return;
      const oldTx = txSnap.data() as BankTransaction;

      if (oldTx.status === 'approved') {
        const accRef = doc(db, 'bank_accounts', oldTx.ownerUid);
        const accSnap = await trx.get(accRef);
        if (accSnap.exists()) {
          const acc = accSnap.data() as BankAccount;
          const key = balanceKeyForCurrency(oldTx.currency);
          const reverseDelta =
            oldTx.direction === 'credit' ? -oldTx.amount : oldTx.amount;
          const nextBal = roundMoney(acc[key] + reverseDelta);
          if (nextBal < 0) {
            throw new Error(
              'Removing this credit would cause a negative account balance.'
            );
          }
          trx.update(accRef, {
            [key]: nextBal,
            updatedAt: serverTimestamp(),
          });
        }
      }

      trx.delete(txRef);
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('negative account balance')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `transactions/${txId}`);
  }
}

export async function updateAccountMonitoring(params: {
  uid: string;
  accountStatus: AccountStatus;
  riskNote: string;
}): Promise<void> {
  const { uid, accountStatus, riskNote } = params;
  assertValidId(uid, 'account');
  const path = `bank_accounts/${uid}`;

  try {
    await updateDoc(doc(db, 'bank_accounts', uid), {
      accountStatus,
      riskNote: clampString(riskNote, BANKING_LIMITS.maxNoteLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
