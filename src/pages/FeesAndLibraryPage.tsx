import React, { useCallback, useEffect, useState } from 'react';
import { BookPlus, CheckCircle, Download, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatCard, StatusText } from '../components/ui/Primitives';
import { exportToCsv, generateFeeChallanPdf } from '../utils/exportUtils';
import type { BookTransaction, FeeRecord, LibraryBook, Student, UniversitySettings } from '../types/campus';

interface EnrichedFee extends FeeRecord {
  studentName?: string;
  registrationNumber?: string;
}

interface EnrichedTx extends BookTransaction {
  bookTitle?: string;
  bookAuthor?: string;
  studentName?: string;
  registrationNumber?: string;
}

export function FeesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [fees, setFees] = useState<EnrichedFee[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<UniversitySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<EnrichedFee | null>(null);
  const [concessionTarget, setConcessionTarget] = useState<EnrichedFee | null>(null);

  const [feeForm, setFeeForm] = useState({
    studentId: '',
    feeType: 'Semester Tuition' as FeeRecord['feeType'],
    semester: 5,
    totalAmount: 4800,
    concessionAmount: 0,
    concessionReason: '',
    dueDate: '2026-12-30',
  });
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState('Bursar Ledger Entry (Simulated Record)');
  const [concessionForm, setConcessionForm] = useState({ concessionAmount: 500, concessionReason: 'Merit Scholarship' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [feeRes, stuRes, setRes] = await Promise.all([
        api.get<{ fees: EnrichedFee[] }>('/fees'),
        isAdmin ? api.get<{ students: Student[] }>('/students') : Promise.resolve({ data: { students: [] } }),
        api.get<{ settings: UniversitySettings }>('/settings'),
      ]);
      setFees(feeRes.data.fees);
      setStudents(stuRes.data.students);
      setSettings(setRes.data.settings);
      if (stuRes.data.students[0] && !feeForm.studentId) {
        setFeeForm((f) => ({ ...f, studentId: stuRes.data.students[0].id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, feeForm.studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = fees.filter((f) => statusFilter === 'all' || f.paymentStatus === statusFilter);
  const totalPayable = fees.reduce((s, f) => s + (f.totalAmount - f.concessionAmount), 0);
  const totalPaid = fees.reduce((s, f) => s + f.paidAmount, 0);
  const totalBalance = fees.reduce((s, f) => s + f.remainingBalance, 0);

  const handleCreateChallan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/fees', feeForm);
      toast.success('Fee challan generated');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      await api.post(`/fees/${payTarget.id}/record-payment`, { amount: Number(payAmount), method: payMethod });
      toast.success('Simulated ledger payment recorded');
      setPayTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleApplyConcession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concessionTarget) return;
    try {
      await api.put(`/fees/${concessionTarget.id}/concession`, concessionForm);
      toast.success('Scholarship / concession applied');
      setConcessionTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Fee & Financial Ledger"
        subtitle="Manage fee challans, scholarships, concessions, and simulated bursar ledger records (no live card billing)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'campus360_fee_ledger',
                  filtered.map((f) => ({
                    Challan: f.challanNumber,
                    Student: f.studentName,
                    FeeType: f.feeType,
                    NetPayable: f.totalAmount - f.concessionAmount,
                    Paid: f.paidAmount,
                    Balance: f.remainingBalance,
                    Status: f.paymentStatus,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Generate Challan</span>
              </button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Net Payable" value={`$${totalPayable.toLocaleString()}`} meta="After applied scholarships & concessions" />
        <StatCard label="Total Recorded Paid" value={`$${totalPaid.toLocaleString()}`} meta="Verified bursar ledger entries" />
        <StatCard label="Remaining Balance" value={`$${totalBalance.toLocaleString()}`} meta="Pending & overdue dues" />
      </div>

      <div className="mb-4 flex items-center gap-2">
        {(['all', 'paid', 'partially_paid', 'pending', 'overdue'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
              statusFilter === st ? 'bg-blue-700 text-white' : 'bg-white border border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No fee records match filter" description="Select another status filter or generate a new fee challan." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3 font-semibold">Challan #</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Net Fee</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold text-right">Balance</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{f.challanNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{f.studentName}</div>
                    <div className="font-mono text-[11px] text-slate-500">{f.registrationNumber}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{f.feeType}</div>
                    {f.concessionAmount > 0 && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        -${f.concessionAmount} ({f.concessionReason})
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    ${(f.totalAmount - f.concessionAmount).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">${f.paidAmount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">${f.remainingBalance.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <StatusText
                      tone={f.paymentStatus === 'paid' ? 'success' : f.paymentStatus === 'overdue' ? 'danger' : 'warning'}
                      label={f.paymentStatus.replace('_', ' ')}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => generateFeeChallanPdf(f, settings?.universityName || 'CAMPUS360')}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700"
                      >
                        Challan PDF
                      </button>
                      {isAdmin && f.remainingBalance > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(f);
                              setPayAmount(f.remainingBalance);
                            }}
                            className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Record Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => setConcessionTarget(f)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium dark:border-slate-700"
                          >
                            Scholarship
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Generate Challan Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Generate Student Fee Challan">
        <form onSubmit={handleCreateChallan} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Student</label>
              <select value={feeForm.studentId} onChange={(e) => setFeeForm((f) => ({ ...f, studentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.registrationNumber})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Fee Category</label>
              <select value={feeForm.feeType} onChange={(e) => setFeeForm((f) => ({ ...f, feeType: e.target.value as FeeRecord['feeType'] }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="Semester Tuition">Semester Tuition</option>
                <option value="Admission Fee">Admission Fee</option>
                <option value="Examination Fee">Examination Fee</option>
                <option value="Library & Lab Fee">Library & Lab Fee</option>
                <option value="Hostel & Transport">Hostel & Transport</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Gross Amount ($)</label>
              <input type="number" min={10} required value={feeForm.totalAmount} onChange={(e) => setFeeForm((f) => ({ ...f, totalAmount: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <input type="date" required value={feeForm.dueDate} onChange={(e) => setFeeForm((f) => ({ ...f, dueDate: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Create Challan</button>
          </div>
        </form>
      </Modal>

      {/* Record Simulated Payment Modal */}
      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={`Record Payment · ${payTarget?.challanNumber || ''}`}>
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <p className="text-xs text-slate-500">
            This records a verified bursar ledger entry inside CAMPUS360 (no live card gateway charge).
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium">Amount ($)</label>
            <input type="number" min={1} max={payTarget?.remainingBalance} required value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Payment Reference / Method</label>
            <input type="text" required value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Ledger Entry</button>
          </div>
        </form>
      </Modal>

      {/* Scholarship Modal */}
      <Modal open={Boolean(concessionTarget)} onClose={() => setConcessionTarget(null)} title="Apply Scholarship / Concession">
        <form onSubmit={handleApplyConcession} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Concession Amount ($)</label>
            <input type="number" min={0} required value={concessionForm.concessionAmount} onChange={(e) => setConcessionForm((f) => ({ ...f, concessionAmount: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Reason / Grant Title</label>
            <input type="text" required value={concessionForm.concessionReason} onChange={(e) => setConcessionForm((f) => ({ ...f, concessionReason: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConcessionTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Apply Concession</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function LibraryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [transactions, setTransactions] = useState<EnrichedTx[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [addOpen, setAddOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    isbn: '',
    publisher: '',
    category: 'Distributed Systems',
    publicationYear: 2024,
    totalCopies: 5,
    shelfLocation: 'CS-B09',
  });
  const [issueForm, setIssueForm] = useState({ bookId: '', studentId: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bkRes, txRes, stuRes] = await Promise.all([
        api.get<{ books: LibraryBook[] }>('/library/books'),
        api.get<{ transactions: EnrichedTx[] }>('/library/transactions'),
        isAdmin ? api.get<{ students: Student[] }>('/students') : Promise.resolve({ data: { students: [] } }),
      ]);
      setBooks(bkRes.data.books);
      setTransactions(txRes.data.transactions);
      setStudents(stuRes.data.students);
      if (bkRes.data.books[0]) setIssueForm((f) => ({ ...f, bookId: f.bookId || bkRes.data.books[0].id }));
      if (stuRes.data.students[0]) setIssueForm((f) => ({ ...f, studentId: f.studentId || stuRes.data.students[0].id }));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categories = Array.from(new Set(books.map((b) => b.category)));
  const filteredBooks = books.filter((b) => {
    const q = search.toLowerCase().trim();
    if (q && !b.title.toLowerCase().includes(q) && !b.author.toLowerCase().includes(q) && !b.isbn.includes(q)) return false;
    if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
    return true;
  });

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/library/books', bookForm);
      toast.success('Book added to library catalog');
      setAddOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleReserve = async (bookId: string) => {
    try {
      await api.post('/library/transactions', { bookId, action: 'reserve' });
      toast.success('Book reservation requested');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/library/transactions', { ...issueForm, action: 'issue' });
      toast.success('Book issued to student');
      setIssueOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="University Library System"
        subtitle="Search the academic catalog, reserve titles, issue copies, and monitor return deadlines."
        actions={
          isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIssueOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Issue Copy</span>
              </button>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <BookPlus className="h-3.5 w-3.5" />
                <span>Add Book</span>
              </button>
            </div>
          )
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, author, ISBN..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredBooks.map((b) => (
              <div key={b.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{b.category} · {b.publicationYear}</span>
                    <span className="font-mono">Shelf {b.shelfLocation}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold">{b.title}</h3>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{b.author}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">ISBN {b.isbn}</div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="font-mono">
                    {b.availableCopies}/{b.totalCopies} available
                  </span>
                  <div className="flex items-center gap-2">
                    {user?.role === 'student' && b.availableCopies > 0 && (
                      <button
                        type="button"
                        onClick={() => handleReserve(b.id)}
                        className="rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800"
                      >
                        Reserve
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.delete(`/library/books/${b.id}`);
                          toast.success('Book deleted');
                          loadData();
                        }}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Circulation Transactions */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold dark:border-slate-800">
              Borrowing & Reservation History ({transactions.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Book Title</th>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Issued</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  {isAdmin && <th className="px-4 py-2.5 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2.5 font-medium">{t.bookTitle}</td>
                    <td className="px-4 py-2.5">{t.studentName}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{t.issueDate}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{t.dueDate}</td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        tone={t.status === 'returned' ? 'success' : t.status === 'overdue' ? 'danger' : 'warning'}
                        label={t.status}
                      />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2.5 text-right">
                        {t.status === 'reserved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/library/transactions/${t.id}/approve`);
                              toast.success('Reservation approved & book issued');
                              loadData();
                            }}
                            className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Issue
                          </button>
                        )}
                        {(t.status === 'borrowed' || t.status === 'overdue') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.put(`/library/transactions/${t.id}/return`);
                              toast.success('Return recorded');
                              loadData();
                            }}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"
                          >
                            Record Return
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Book Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Book to Catalog">
        <form onSubmit={handleAddBook} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Title</label>
              <input type="text" required value={bookForm.title} onChange={(e) => setBookForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Author</label>
              <input type="text" required value={bookForm.author} onChange={(e) => setBookForm((f) => ({ ...f, author: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">ISBN</label>
              <input type="text" required value={bookForm.isbn} onChange={(e) => setBookForm((f) => ({ ...f, isbn: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input type="text" required value={bookForm.category} onChange={(e) => setBookForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Total Copies</label>
              <input type="number" min={1} required value={bookForm.totalCopies} onChange={(e) => setBookForm((f) => ({ ...f, totalCopies: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Add Book</button>
          </div>
        </form>
      </Modal>

      {/* Issue Book Modal */}
      <Modal open={issueOpen} onClose={() => setIssueOpen(false)} title="Issue Library Book">
        <form onSubmit={handleIssue} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Book</label>
            <select value={issueForm.bookId} onChange={(e) => setIssueForm((f) => ({ ...f, bookId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              {books.filter((b) => b.availableCopies > 0).map((b) => (
                <option key={b.id} value={b.id}>{b.title} ({b.availableCopies} avail)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Student</label>
            <select value={issueForm.studentId} onChange={(e) => setIssueForm((f) => ({ ...f, studentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.registrationNumber})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIssueOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Issue Copy</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
