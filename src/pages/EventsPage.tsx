import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Search } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { EVENT_CATEGORIES, MEDIA_ASSETS } from '../lib/constants';
import type { EventItem, EventStatus } from '../types';

interface EventsPageProps {
  events: EventItem[];
  registeredEventIds: string[];
  isSample: boolean;
  onSelectEvent: (event: EventItem) => void;
}

export function EventsPage({ events, registeredEventIds, isSample, onSelectEvent }: EventsPageProps) {
  const [statusTab, setStatusTab] = useState<'all' | EventStatus>('upcoming');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (statusTab !== 'all' && e.status !== statusTab) return false;
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
      if (q && !`${e.title} ${e.description} ${e.venue} ${e.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, statusTab, categoryFilter, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] mb-2">Events & Activities</p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-3">
            Learn by building together
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Register for hackathons, technical workshops, innovation challenges, seminars, and networking evenings.
          </p>
        </div>
        {isSample && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing sample campus events (replace or seed from Admin Dashboard).
          </p>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['upcoming', 'ongoing', 'past', 'all'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusTab(tab)}
              data-active={statusTab === tab ? 'true' : 'false'}
              className="btn-chip px-4 py-1.5 text-xs capitalize whitespace-nowrap"
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events..."
              className="w-full sm:w-60 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] pl-9 pr-3.5 py-2 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter events by category"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] px-3.5 py-2 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
          >
            <option value="All">All Categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Events Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-12 text-center">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-base font-semibold text-[#0B1020] dark:text-white mb-1">No matching events found</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Try switching the status tab or clearing your search filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((event) => {
            const registered = registeredEventIds.includes(event.id);
            const pct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));

            return (
              <article
                key={event.id}
                className="navaras-card-interactive group rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col hover:border-[#138808]/60 shadow-xl"
              >
                <MediaFrame assetKey={event.bannerKey} alt={event.title} aspectClass="aspect-[16/10]" />
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span>{event.category}</span>
                    {registered ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Registered
                      </span>
                    ) : (
                      <span className="capitalize">{event.status}</span>
                    )}
                  </div>

                  <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white mb-2">{event.title}</h2>
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 mb-3">
                    <p className="flex items-center gap-2"><Calendar className="w-3.5 h-3.5 text-[#7657FF]" />{event.date}</p>
                    <p className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-[#00D4FF]" />{event.time}</p>
                    <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-slate-400" />{event.venue}</p>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1 mb-4">
                    {event.description}
                  </p>

                  <div className="mb-4">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 font-mono tabular-nums">
                      <span>Seats Filled</span>
                      <span>{event.registeredCount}/{event.capacity}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#7657FF] to-[#00D4FF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => onSelectEvent(event)}
                    className={`w-full ${event.status === 'past' || registered ? 'btn-secondary' : 'btn-accent'} py-2.5 text-xs`}
                  >
                    {registered ? 'Manage Registration' : event.status === 'past' ? 'View Recap' : 'View Details & Register'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Event Gallery */}
      <section className="pt-10 border-t border-slate-200 dark:border-slate-800">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#7657FF] dark:text-[#00D4FF] mb-1">Highlights</p>
          <h2 className="text-2xl font-bold text-[#0B1020] dark:text-white">From past sessions & studios</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { src: MEDIA_ASSETS.hackathon, caption: 'Overnight Buildathon Studio' },
            { src: MEDIA_ASSETS.communityCollab, caption: 'Cross-Disciplinary Design Reviews' },
            { src: MEDIA_ASSETS.heroLab, caption: 'Evening Prototyping Hours' },
          ].map((item) => (
            <figure key={item.caption} className="group relative rounded-2xl overflow-hidden aspect-[16/10] border border-slate-200 dark:border-slate-800">
              <img
                src={item.src}
                alt={item.caption}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <figcaption className="absolute bottom-3.5 left-4 text-xs font-medium text-white">
                {item.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
