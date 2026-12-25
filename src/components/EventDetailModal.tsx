import { useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Users, X } from 'lucide-react';
import { MediaFrame } from './MediaFrame';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { cancelEventRegistration, registerForEvent } from '../lib/firestoreService';
import type { EventItem } from '../types';

interface EventDetailModalProps {
  event: EventItem;
  isRegistered: boolean;
  isSample: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onRegistrationChanged: () => void;
}

export function EventDetailModal({
  event,
  isRegistered,
  isSample,
  onClose,
  onRequireAuth,
  onRegistrationChanged,
}: EventDetailModalProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  const fillPct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));
  const spotsLeft = Math.max(0, event.capacity - event.registeredCount);
  const isPast = event.status === 'past';

  const handleToggleRegister = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isSample) {
      showToast('Viewing sample events. An admin can seed live events in the Admin Dashboard to enable database registrations.', 'info');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before registering for events.', 'error');
      return;
    }

    setBusy(true);
    try {
      if (isRegistered) {
        await cancelEventRegistration(event.id, user.uid);
        showToast(`Cancelled registration for ${event.title}.`, 'info');
      } else {
        if (spotsLeft <= 0) {
          showToast('This event has reached full capacity.', 'error');
          return;
        }
        await registerForEvent(
          event,
          user.uid,
          profile?.displayName || user.displayName || 'NAVARAS Student',
          profile?.department
        );
        showToast(`Confirmed! You are registered for ${event.title}.`, 'success');
      }
      onRegistrationChanged();
      onClose();
    } catch {
      showToast('Could not complete registration action. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 navaras-glass overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <MediaFrame
            assetKey={event.bannerKey}
            alt={event.title}
            aspectClass="aspect-[21/9]"
            overlayClassName="absolute inset-0 bg-gradient-to-t from-[#0B1020]/90 via-[#0B1020]/35 to-transparent"
          />
          <button
            onClick={onClose}
            aria-label="Close event modal"
            className="btn-icon absolute top-4 right-4 h-9 w-9 bg-[#0B1020]/70 text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-5 left-6 right-6 text-white">
            <div className="flex items-center gap-2 text-xs text-slate-200 mb-1.5">
              <span>{event.category}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{event.status}</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{event.title}</h2>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-slate-700 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 mt-0.5 text-[#7657FF] shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Date</p>
                <p className="font-medium text-[#0B1020] dark:text-white">{event.date}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 mt-0.5 text-[#00D4FF] shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Time</p>
                <p className="font-medium text-[#0B1020] dark:text-white">{event.time}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 mt-0.5 text-[#7657FF] shrink-0" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Venue</p>
                <p className="font-medium text-[#0B1020] dark:text-white">{event.venue}</p>
              </div>
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {event.description}
          </p>

          {/* Capacity Indicator */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <Users className="w-3.5 h-3.5" />
                Registration Capacity
              </span>
              <span className="font-mono tabular-nums text-[#0B1020] dark:text-white">
                {event.registeredCount} / {event.capacity} ({spotsLeft} left)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7657FF] to-[#00D4FF] transition-all duration-300"
                style={{ width: `${fillPct}%` }}
              />
            </div>
            {event.organizer && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">Organized by {event.organizer}</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {isRegistered ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Registration Confirmed
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isPast ? 'This event has concluded.' : user ? 'Instant confirmation to your dashboard.' : 'Sign in required to reserve your seat.'}
              </span>
            )}

            {!isPast && (
              <button
                onClick={handleToggleRegister}
                disabled={busy || (!isRegistered && spotsLeft <= 0)}
                className={`${isRegistered ? 'btn-secondary' : 'btn-accent'} px-5 py-2.5 text-sm whitespace-nowrap shrink-0`}
              >
                {busy ? 'Processing...' : isRegistered ? 'Cancel Registration' : spotsLeft <= 0 ? 'Event Full' : 'Register Now'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
