'use client';

import React from 'react';
import Link from 'next/link';
import { X, Navigation, Phone, Mail, MapPin, ShieldCheck, Clock, ArrowRight } from 'lucide-react';
import { BloodGroupBadge } from '@/components/blood/BloodGroupBadge';
import { DonorLiveTrackingMap } from '@/components/tracking/DonorLiveTrackingMap';
import { BloodGroup } from '@/lib/types';

interface TrackDonorPopupModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestId: string;
  patientName: string;
  hospitalName: string;
  hospitalCity: string;
  donorName: string;
  donorBloodGroup: BloodGroup;
  donorPhone?: string;
  donorEmail?: string;
  donorCity?: string;
  donorArea?: string;
  eta?: string;
}

export function TrackDonorPopupModal({
  isOpen,
  onClose,
  requestId,
  patientName,
  hospitalName,
  hospitalCity,
  donorName,
  donorBloodGroup,
  donorPhone = '+91 98765 43210',
  donorEmail,
  donorCity,
  donorArea,
  eta = '20-30 mins',
}: TrackDonorPopupModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl border border-emerald-300 dark:border-emerald-800 shadow-2xl">
        {/* Popup Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base sm:text-lg tracking-tight">
                  Track the donor
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase">
                  Request Accepted
                </span>
              </div>
              <p className="text-xs text-emerald-50">
                {donorName} accepted your request for <strong>{patientName}</strong> at {hospitalName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
            aria-label="Close Track the donor popup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Donor Personal Information Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-base text-slate-900 dark:text-white">
                  {donorName}
                </span>
                <BloodGroupBadge bloodGroup={donorBloodGroup} size="sm" />
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Donor
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 font-mono font-semibold">
                  <Phone className="w-3.5 h-3.5 text-[#BB2B29]" />
                  {donorPhone}
                </span>
                {donorEmail && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {donorEmail}
                  </span>
                )}
                {(donorArea || donorCity) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {[donorArea, donorCity].filter(Boolean).join(', ')}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  ETA: {eta}
                </span>
              </div>
            </div>

            <a
              href={`tel:${donorPhone.replace(/\s+/g, '')}`}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs shadow inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call Donor</span>
            </a>
          </div>

          {/* Live Google Maps Tracking */}
          <DonorLiveTrackingMap
            requestId={requestId}
            donorName={donorName}
            donorBloodGroup={donorBloodGroup}
            donorPhone={donorPhone}
            donorEmail={donorEmail}
            donorCity={donorCity}
            donorArea={donorArea}
            hospitalName={hospitalName}
            hospitalCity={hospitalCity}
            initialEta={eta}
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Dismiss
            </button>
            <Link
              href={`/recipient/requests/${requestId}#live-tracking`}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#BB2B29] hover:bg-[#9E2220] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow transition"
            >
              <span>Open Full Tracking Page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
