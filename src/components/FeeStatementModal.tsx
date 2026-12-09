import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Download,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import {
  buildFeeStatement,
  type FeeStatementScope,
} from '../lib/feeStatement';
import { exportFeeStatementToPdf } from '../lib/feeStatementPdf';
import { formatKes } from '../lib/validation';
import type { FeeItem, JobApplication, UserProfile } from '../types/portal';
import { useToast } from './ToastProvider';

interface FeeStatementModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  applications: JobApplication[];
  fees: FeeItem[];
  selectedAppId?: string | null;
  initialScope?: FeeStatementScope;
}

export const FeeStatementModal: React.FC<FeeStatementModalProps> = ({
  open,
  onClose,
  profile,
  applications,
  fees,
  selectedAppId,
  initialScope = 'current',
}) => {
  const { notify } = useToast();
  const [scope, setScope] = useState<FeeStatementScope>(initialScope);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (open) {
      setScope(initialScope);
    }
  }, [open, initialScope]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const statement = useMemo(
    () =>
      buildFeeStatement({
        profile,
        applications,
        fees,
        selectedAppId,
        scope: applications.length === 0 ? 'all' : scope,
      }),
    [profile, applications, fees, selectedAppId, scope],
  );

  const handleDownloadPdf = () => {
    setDownloading(true);
    try {
      const { fileName } = exportFeeStatementToPdf(statement);
      notify(
        'success',
        'Fee Statement PDF Downloaded',
        `Saved formatted ledger and receipts to ${fileName}.`,
      );
    } catch (err) {
      notify(
        'error',
        'PDF export failed',
        err instanceof Error ? err.message : 'Unable to generate PDF summary.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="fee-statement-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-[#1F130D]/65 backdrop-blur-md overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible print:block print:opacity-100"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fee-statement-modal-title"
        >
          <motion.div
            key="fee-statement-container"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-4xl mx-auto glass-panel rounded-2xl overflow-hidden print:max-w-none print:w-full print:bg-white print:rounded-none print:overflow-visible print:!transform-none print:opacity-100"
          >
            {/* Non-Printing Sticky Espresso Glass Action Bar */}
            <div className="sticky top-0 z-10 glass-espresso text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#FACC15]/15 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-[#FACC15]" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="fee-statement-modal-title"
                    className="font-display text-sm font-bold text-white truncate"
                  >
                    Printable Fee Ledger &amp; Payment History
                  </h2>
                  <p className="font-mono text-[11px] text-[#E6D7C3] truncate tabular-nums">
                    {statement.statementNumber}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {applications.length > 1 && (
                  <div
                    className="inline-flex items-center bg-white/10 rounded-xl p-1"
                    role="group"
                    aria-label="Statement application scope"
                  >
                    <button
                      type="button"
                      onClick={() => setScope('current')}
                      className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        scope === 'current'
                          ? 'bg-[#FACC15] text-[#1F130D]'
                          : 'text-[#E6D7C3] hover:text-white'
                      }`}
                    >
                      Selected Case
                    </button>
                    <button
                      type="button"
                      onClick={() => setScope('all')}
                      className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        scope === 'all'
                          ? 'bg-[#FACC15] text-[#1F130D]'
                          : 'text-[#E6D7C3] hover:text-white'
                      }`}
                    >
                      All Cases ({applications.length})
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePrint}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/20 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Print Statement</span>
                </button>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownloadPdf}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_8px_20px_-6px_rgba(250,204,21,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close fee statement preview"
                  className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-[#E6D7C3] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Formatted Printable Statement Document Sheet */}
            <article
              id="printable-fee-statement"
              className="bg-[#FFFCF6] text-[#1F130D] print:bg-white print:text-black"
            >
              {/* Warm Espresso Statement Banner */}
              <header className="bg-[#231610] text-white px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-display text-xl font-bold tracking-tight text-white">
                    DiasporaPath
                  </p>
                  <p className="text-xs text-[#FACC15] mt-0.5 font-medium">
                    Kenya-to-Diaspora Relocation &amp; Visa Support Statement
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A]">
                    Itemized Fee Ledger &amp; Payment Summary
                  </p>
                  <p className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
                    {statement.statementNumber}
                  </p>
                  <p className="font-mono text-[11px] text-[#E6D7C3] tabular-nums mt-0.5">
                    Issued {statement.generatedDateLabel}
                  </p>
                </div>
              </header>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Applicant Dossier & Case Scope Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="glass-subsurface print:bg-[#FAF5EB] rounded-xl p-4 text-xs space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
                      Applicant Dossier
                    </p>
                    <p className="text-sm font-bold text-[#1F130D]">
                      {statement.applicant.fullName}
                    </p>
                    <p className="text-[#574134]">
                      {statement.applicant.email} · {statement.applicant.phone}
                    </p>
                    <p className="text-[#574134]">
                      National ID:{' '}
                      <span className="font-mono text-[#1F130D] tabular-nums">
                        {statement.applicant.nationalIdNumber}
                      </span>{' '}
                      · {statement.applicant.nationality}
                      {statement.applicant.gender !== 'Not specified'
                        ? ` · ${statement.applicant.gender}`
                        : ''}
                    </p>
                    <p className="text-[#574134]">
                      Locality: {statement.applicant.locality}
                    </p>
                    <p className="text-[#574134]">
                      Education: {statement.applicant.educationLevel} · Languages: {statement.applicant.languages}
                    </p>
                    <p className="text-[#574134]">
                      Passport:{' '}
                      <span className="font-semibold text-[#1F130D]">
                        {statement.applicant.passportStatusLabel}
                      </span>
                    </p>
                  </div>

                  <div className="glass-subsurface print:bg-[#FAF5EB] rounded-xl p-4 text-xs space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
                      Application Scope
                    </p>
                    {statement.cases.length === 1 ? (
                      <>
                        <p className="text-sm font-bold text-[#1F130D]">
                          {statement.cases[0].caseNumber} — {statement.cases[0].jobTitle}
                        </p>
                        <p className="text-[#574134]">
                          {statement.cases[0].employer} · {statement.cases[0].location}
                        </p>
                        <p className="text-[#574134]">
                          Current Stage:{' '}
                          <span className="font-semibold text-[#1F130D]">
                            {statement.cases[0].stage}
                          </span>{' '}
                          <span className="font-mono text-[#92400E] font-semibold tabular-nums">
                            ({statement.cases[0].progressPercent}%)
                          </span>
                        </p>
                      </>
                    ) : statement.cases.length > 1 ? (
                      <>
                        <p className="text-sm font-bold text-[#1F130D]">
                          All Active Relocation Cases ({statement.cases.length})
                        </p>
                        <p className="text-[#574134]">
                          Included cases:{' '}
                          <span className="font-mono text-[#1F130D]">
                            {statement.cases.map((c) => c.caseNumber).join(', ')}
                          </span>
                        </p>
                        <p className="text-[#574134]">
                          Target Region: {statement.applicant.targetRegion}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-[#1F130D]">
                          Pre-Screening &amp; Passport Dossier
                        </p>
                        <p className="text-[#574134]">
                          No active job application selected yet.
                        </p>
                      </>
                    )}
                    <p className="text-[#785E4F]">
                      Settlement Currency: Kenyan Shillings (KSh)
                    </p>
                  </div>
                </div>

                {/* 3-Column Borderless Financial Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 glass-subsurface print:bg-[#FAF5EB] rounded-xl">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#785E4F]">
                      Total Scheduled Fees
                    </p>
                    <p className="font-mono text-lg font-bold text-[#1F130D] tabular-nums mt-1">
                      {formatKes(statement.totals.scheduledKes)}
                    </p>
                    <p className="text-[11px] text-[#574134] mt-0.5 tabular-nums">
                      {statement.totals.itemCount} itemized milestone(s)
                    </p>
                  </div>

                  <div className="p-4 glass-amber print:bg-[#FEF3C7] rounded-xl">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#92400E]">
                      Total Paid to Date
                    </p>
                    <p className="font-mono text-lg font-bold text-[#1F130D] tabular-nums mt-1">
                      {formatKes(statement.totals.paidKes)}
                    </p>
                    <p className="text-[11px] text-[#574134] mt-0.5 tabular-nums">
                      {statement.totals.paidCount} verified receipt(s)
                    </p>
                  </div>

                  <div className="p-4 glass-subsurface print:bg-[#FAF5EB] rounded-xl">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#785E4F]">
                      Remaining Balance
                    </p>
                    <p className="font-mono text-lg font-bold text-[#1F130D] tabular-nums mt-1">
                      {formatKes(statement.totals.remainingKes)}
                    </p>
                    <p className="text-[11px] text-[#574134] mt-0.5 tabular-nums">
                      {statement.totals.pendingCount} pending item(s)
                    </p>
                  </div>
                </div>

                {/* Section 1: Itemized Fee Ledger */}
                <section className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#1F130D]">
                      1. Itemized Milestone Fee Ledger
                    </h3>
                    <span className="font-mono text-[11px] text-[#785E4F] tabular-nums">
                      {statement.itemizedFees.length} line item(s)
                    </span>
                  </div>

                  <div className="rounded-xl overflow-hidden shadow-[0_12px_30px_-14px_rgba(35,22,16,0.12)] print:shadow-none overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#231610] text-white">
                          <th className="py-2.5 px-3.5 font-semibold">Step / Case</th>
                          <th className="py-2.5 px-3.5 font-semibold">Fee Item &amp; Category</th>
                          <th className="py-2.5 px-3.5 font-semibold">Payer</th>
                          <th className="py-2.5 px-3.5 font-semibold">Status &amp; Reference</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statement.itemizedFees.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-5 px-4 text-center text-[#785E4F] bg-[#FAF5EB]"
                            >
                              No milestone fees scheduled for this scope yet.
                            </td>
                          </tr>
                        ) : (
                          statement.itemizedFees.map((row) => (
                            <tr
                              key={row.id}
                              className="bg-white/75 odd:bg-[#231610]/[0.03] print:bg-white print:odd:bg-[#FAF5EB]"
                            >
                              <td className="py-2.5 px-3.5 whitespace-nowrap align-top">
                                <p className="font-mono font-semibold text-[#1F130D] tabular-nums">
                                  {row.isPassportFee ? 'PRE-00' : `Step 0${row.stepOrder}`}
                                </p>
                                <p className="font-mono text-[11px] text-[#785E4F] tabular-nums">
                                  {row.isPassportFee ? 'eCitizen' : row.caseNumber}
                                </p>
                              </td>
                              <td className="py-2.5 px-3.5 align-top">
                                <p className="font-semibold text-[#1F130D]">
                                  {row.feeLabel}
                                </p>
                                <p className="text-[11px] text-[#785E4F]">
                                  {row.category}
                                </p>
                              </td>
                              <td className="py-2.5 px-3.5 text-[#574134] whitespace-nowrap align-top">
                                {row.payer === 'Employer Covered' ? 'Employer' : 'Applicant'}
                              </td>
                              <td className="py-2.5 px-3.5 align-top">
                                {row.status === 'Paid' ? (
                                  <div>
                                    <span className="font-semibold text-[#047857]">
                                      Paid
                                    </span>
                                    <p className="font-mono text-[11px] text-[#574134] tabular-nums">
                                      {row.paymentReference || row.paidDate || 'Verified'}
                                    </p>
                                  </div>
                                ) : row.status === 'Waived' ? (
                                  <span className="font-semibold text-[#574134]">
                                    Waived
                                  </span>
                                ) : (
                                  <span className="font-semibold text-[#92400E]">
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1F130D] text-right tabular-nums whitespace-nowrap align-top">
                                {row.amountFormatted}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {statement.itemizedFees.length > 0 && (
                        <tfoot>
                          <tr className="bg-[#FEF3C7]/75 print:bg-[#FEF3C7] font-semibold">
                            <td colSpan={3} className="py-2.5 px-3.5 text-[#1F130D]">
                              Total Scheduled Summary
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[#047857] tabular-nums">
                              Paid: {formatKes(statement.totals.paidKes)}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[#1F130D] text-right tabular-nums">
                              {formatKes(statement.totals.scheduledKes)}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </section>

                {/* Section 2: Payment History & Receipts */}
                <section className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#1F130D] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                      <span>2. Verified Payment History &amp; Receipts</span>
                    </h3>
                    <span className="font-mono text-[11px] text-[#785E4F] tabular-nums">
                      {statement.paymentHistory.length} transaction(s)
                    </span>
                  </div>

                  <div className="rounded-xl overflow-hidden shadow-[0_12px_30px_-14px_rgba(35,22,16,0.12)] print:shadow-none overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#3B2317] text-white">
                          <th className="py-2.5 px-3.5 font-semibold">Date</th>
                          <th className="py-2.5 px-3.5 font-semibold">Receipt Reference</th>
                          <th className="py-2.5 px-3.5 font-semibold">Method</th>
                          <th className="py-2.5 px-3.5 font-semibold">Milestone / Case</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statement.paymentHistory.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-5 px-4 text-center text-[#785E4F] bg-[#FAF5EB]"
                            >
                              No confirmed M-Pesa, card, or passport fee receipts recorded yet.
                            </td>
                          </tr>
                        ) : (
                          statement.paymentHistory.map((evt) => (
                            <tr
                              key={evt.id}
                              className="bg-white/75 odd:bg-[#231610]/[0.03] print:bg-white print:odd:bg-[#FAF5EB]"
                            >
                              <td className="py-2.5 px-3.5 font-mono text-[#574134] tabular-nums whitespace-nowrap">
                                {evt.date}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#047857] tabular-nums whitespace-nowrap">
                                {evt.paymentReference}
                              </td>
                              <td className="py-2.5 px-3.5 text-[#574134] whitespace-nowrap">
                                {evt.methodLabel}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <p className="font-semibold text-[#1F130D]">
                                  {evt.description}
                                </p>
                                <p className="font-mono text-[11px] text-[#785E4F] tabular-nums">
                                  {evt.caseNumber}
                                </p>
                              </td>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1F130D] text-right tabular-nums whitespace-nowrap">
                                {evt.amountFormatted}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Statement Footer */}
                <footer className="pt-4 bg-[#FAF5EB]/80 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#574134]">
                  <span>
                    Paybill 522533 · Account: DIASPORAPATH · Official applicant fee &amp; receipt summary
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#1F130D]">
                    {statement.statementNumber}
                  </span>
                </footer>
              </div>
            </article>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
