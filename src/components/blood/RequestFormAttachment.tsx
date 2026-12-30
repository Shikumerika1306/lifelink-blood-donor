'use client';

import React, { useState } from 'react';
import { FileText, Eye, Download, X, ShieldCheck } from 'lucide-react';

interface RequestFormAttachmentProps {
  fileName?: string;
  fileUrl?: string;
  patientName?: string;
}

export function RequestFormAttachment({
  fileName,
  fileUrl,
  patientName,
}: RequestFormAttachmentProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!fileName && !fileUrl) return null;

  const displayName = fileName || 'Blood_Request_Form';
  const isPdf =
    displayName.toLowerCase().endsWith('.pdf') ||
    (fileUrl ? fileUrl.startsWith('data:application/pdf') : false);

  return (
    <>
      <div className="mt-2 inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50/80 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/60 text-xs">
        <FileText className="w-3.5 h-3.5 text-[#BB2B29] shrink-0" />
        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[180px]">
          Blood Request Form: {displayName}
        </span>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#BB2B29] dark:text-red-400 font-bold text-[11px] hover:bg-red-50 dark:hover:bg-slate-700 transition"
        >
          <Eye className="w-3 h-3" />
          <span>View Form</span>
        </button>
        {fileUrl && (
          <a
            href={fileUrl}
            download={displayName}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-[11px] hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            <Download className="w-3 h-3" />
            <span>Download</span>
          </a>
        )}
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950 text-[#BB2B29] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    Uploaded Blood Request Form
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {patientName ? `Patient: ${patientName} • ` : ''}
                    {displayName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition"
                aria-label="Close form preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-950 max-h-[65vh] overflow-auto flex items-center justify-center">
              {fileUrl ? (
                isPdf ? (
                  <iframe
                    src={fileUrl}
                    title={displayName}
                    className="w-full h-[50vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                  />
                ) : (
                  <img
                    src={fileUrl}
                    alt={`Blood Request Form - ${displayName}`}
                    className="max-h-[55vh] w-auto rounded-xl border border-slate-200 dark:border-slate-800 object-contain shadow"
                  />
                )
              ) : (
                <div className="text-center py-10 space-y-2">
                  <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Document Verified: {displayName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    File preview is stored locally on the requester&apos;s session or server document store.
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Hospital Requisition / Doctor Prescription
              </span>
              <div className="flex items-center gap-2">
                {fileUrl && (
                  <a
                    href={fileUrl}
                    download={displayName}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-[#BB2B29] hover:bg-[#9E2220] text-white font-bold inline-flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
