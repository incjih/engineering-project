import { useCallback, useDeferredValue, useEffect, useMemo, useState, useTransition } from 'react';
import { CATEGORIES, SEED_REPORTS } from './data.js';
import { createReport, fetchReports, syncActions, voteOnReport } from './api.js';
import { clearQueuedActions, getQueuedActions, queueAction } from './idb.js';
import { getSessionFingerprint } from './hash.js';

const badgeMeta = {
  open: { label: 'Reported', className: 'open', color: '#c94b2f' },
  review: { label: 'In review', className: 'review', color: '#c98218' },
  fixed: { label: 'Fixed', className: 'fixed', color: '#1f8a5b' },
  pending: { label: 'Pending sync', className: 'pending', color: '#4c5fd7' }
};

function statusMeta(status) {
  return badgeMeta[status] || badgeMeta.open;
}

function toPendingReport(action, fingerprint) {
  const payload = action.payload;
  return {
    id: `pending-${action.id}`,
    cat: payload.cat,
    title: payload.title,
    address: payload.address,
    district: payload.district,
    description: payload.description,
    status: 'pending',
    votes: 1,
    date: new Date().toISOString().slice(0, 10),
    x: payload.x,
    y: payload.y,
    voters: fingerprint ? [fingerprint] : [],
    clientActionId: action.id,
    isPending: true
  };
}

export default function App() {
  const [reports, setReports] = useState([]);
  const [pendingReports, setPendingReports] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [fingerprint, setFingerprint] = useState('');
  const [toast, setToast] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  const deferredQuery = useDeferredValue(query);
  const allReports = useMemo(() => [...pendingReports, ...reports], [pendingReports, reports]);

  const filteredReports = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return allReports.filter((report) => {
      if (tab !== 'all' && report.status !== tab) return false;
      if (!needle) return true;
      const haystack = [report.title, report.address, report.district, report.description, report.cat]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [allReports, deferredQuery, tab]);

  const selectedReport = useMemo(
    () => allReports.find((item) => String(item.id) === String(selectedId)),
    [allReports, selectedId]
  );

  const openCount = useMemo(() => allReports.filter((item) => item.status === 'open').length, [allReports]);
  const reviewCount = useMemo(() => allReports.filter((item) => item.status === 'review').length, [allReports]);
  const fixedCount = useMemo(() => allReports.filter((item) => item.status === 'fixed').length, [allReports]);
  const pendingCount = pendingReports.length;

  const loadData = useCallback(async () => {
    const [serverReports, queuedActions, sessionFingerprint] = await Promise.all([
      fetchReports(),
      getQueuedActions(),
      getSessionFingerprint()
    ]);
    setReports(serverReports.length ? serverReports : SEED_REPORTS);
    setFingerprint(sessionFingerprint);
    setPendingReports(queuedActions.filter((action) => action.type === 'report').map((action) => toPendingReport(action, sessionFingerprint)));
    setHasLoaded(true);
  }, []);

  const flushQueue = useCallback(async () => {
    const queuedActions = await getQueuedActions();
    if (!queuedActions.length) return;
    try {
      await syncActions(queuedActions);
      await clearQueuedActions();
      const freshReports = await fetchReports();
      setReports(freshReports);
      setPendingReports([]);
      showToast(`Synced ${queuedActions.length} queued action${queuedActions.length > 1 ? 's' : ''}.`);
    } catch {
      // Leave the queue intact and retry later.
    }
  }, []);

  useEffect(() => {
    loadData().catch(() => {
      setReports(SEED_REPORTS);
      setHasLoaded(true);
      setToast('Unable to load Supabase right now. Showing demo reports.');
    });
  }, [loadData]);

  useEffect(() => {
    const onOnline = () => flushQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushQueue]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready
      .then((registration) => {
        if ('sync' in registration && navigator.onLine) {
          return registration.sync.register('napraw-sync');
        }
        return undefined;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message) => setToast(message), []);

  const handleSearch = useCallback((value) => {
    startTransition(() => setQuery(value));
  }, []);

  const handleSubmitReport = useCallback(
    async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const formData = new FormData(form);
      const cat = selectedCategory;
      const title = String(formData.get('title') || '').trim();
      const address = String(formData.get('address') || '').trim();
      const district = String(formData.get('district') || '').trim();
      const description = String(formData.get('description') || '').trim();

      if (!cat || !title || !address || !description) {
        showToast('Pick a category and complete all fields.');
        return;
      }

      const catInfo = CATEGORIES.find((item) => item.key === cat) || CATEGORIES[0];
      const point = selectedPoint || { x: 48, y: 36 };
      const clientActionId = crypto.randomUUID();
      const payload = {
        clientActionId,
        fingerprint,
        cat,
        title,
        address,
        district,
        description,
        status: 'open',
        votes: 1,
        date: new Date().toISOString().slice(0, 10),
        x: point.x,
        y: point.y
      };

      try {
        const created = await createReport(payload);
        setReports((current) => [created, ...current]);
        showToast('Report submitted.');
      } catch {
        const snapshot = {
          id: `pending-${clientActionId}`,
          cat,
          title: `${catInfo.label} issue at ${address.split(',')[0]}`,
          address,
          district,
          description,
          status: 'pending',
          votes: 1,
          date: new Date().toISOString().slice(0, 10),
          x: point.x,
          y: point.y,
          voters: fingerprint ? [fingerprint] : [],
          clientActionId,
          isPending: true
        };
        await queueAction({ id: clientActionId, type: 'report', payload: { ...payload, title: snapshot.title, reportSnapshot: snapshot } });
        setPendingReports((current) => [snapshot, ...current]);
        showToast('You are offline. The report is queued.');
      }

      form.reset();
      setModalOpen(false);
      setSelectedCategory(null);
      setSelectedPoint(null);
      setSelectedId(null);
    },
    [fingerprint, selectedCategory, selectedPoint, showToast]
  );

  const handleVote = useCallback(
    async (report) => {
      if (!report) return;
      if (report.isPending) {
        showToast('That report is still syncing.');
        return;
      }
      const existing = report.voters?.includes(fingerprint);
      const action = existing ? 'remove' : 'add';
      const voteActionId = crypto.randomUUID();

      const optimisticUpdate = (item) => {
        const voters = new Set(item.voters || []);
        if (action === 'remove') voters.delete(fingerprint);
        else voters.add(fingerprint);
        return {
          ...item,
          voters: [...voters],
          votes: Math.max(0, action === 'remove' ? item.votes - 1 : item.votes + 1)
        };
      };

      try {
        const updated = await voteOnReport(report.id, { fingerprint, action, voteActionId });
        setReports((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        showToast(action === 'add' ? 'Vote added.' : 'Vote removed.');
      } catch {
        await queueAction({
          id: voteActionId,
          type: 'vote',
          payload: { reportId: report.id, fingerprint, action }
        });
        setReports((current) => current.map((item) => (item.id === report.id ? optimisticUpdate(item) : item)));
        setPendingReports((current) => current.map((item) => (item.clientActionId === report.clientActionId ? optimisticUpdate(item) : item)));
        showToast('Vote queued offline.');
      }
    },
    [fingerprint, showToast]
  );

  const handleMapClick = useCallback(
    (event) => {
      if (event.target.closest('[data-pin]') || event.target.closest('.detail') || event.target.closest('.legend') || event.target.closest('.map-ui')) {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      setSelectedPoint({ x: Math.max(3, Math.min(97, x)), y: Math.max(4, Math.min(96, y)) });
      setModalOpen(true);
      showToast('Location pinned.');
    },
    [showToast]
  );

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">NT</div>
            <div className="brand-copy">
              <p className="eyebrow">Warsaw civic repair desk</p>
              <h1>Napraw To</h1>
              <p>Track potholes, broken lights, graffiti, and other public-space issues on a live city map.</p>
            </div>
          </div>
          <div className="toolbar">
            <div className="chip"><strong>{openCount}</strong> open cases</div>
            <div className="chip"><strong>{fixedCount}</strong> fixed today</div>
            <div className="chip"><strong>{pendingCount}</strong> pending sync</div>
            <button
              className="primary"
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setSelectedPoint(null);
                setModalOpen(true);
              }}
            >
              ＋ Report an issue
            </button>
          </div>
        </div>
      </header>

      <main className="app">
        <aside className="panel sidebar" aria-label="Issue list">
          <div className="section-head">
            <p className="eyebrow">Reports</p>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', letterSpacing: '-0.03em' }}>Community feed</h2>
            <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: '13px', lineHeight: 1.5 }}>
              Browse reported problems, filter by status, and jump straight to the map pin.
            </p>
            {!hasLoaded ? <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: '13px' }}>Loading reports...</p> : null}
          </div>

          <div className="tabs" role="tablist" aria-label="Report filters">
            {['all', 'open', 'review', 'fixed'].map((value) => (
              <button
                key={value}
                className={`tab ${tab === value ? 'active' : ''}`}
                type="button"
                onClick={() => setTab(value)}
              >
                {value === 'all' ? 'All' : value === 'open' ? 'Open' : value === 'review' ? 'Review' : 'Fixed'}
              </button>
            ))}
          </div>

          <div className="search">
            <label className="search-row">
              <input
                type="search"
                placeholder="Search title, address, or district"
                value={query}
                onChange={(event) => handleSearch(event.target.value)}
              />
            </label>
            {isPending ? <div className="helper">Filtering results...</div> : null}
          </div>

          <div className="list" aria-live="polite">
            {filteredReports.length ? filteredReports.map((report) => {
              const cat = CATEGORIES.find((item) => item.key === report.cat) || CATEGORIES[0];
              const meta = statusMeta(report.status);
              return (
                <article
                  key={report.id}
                  className={`card ${String(selectedId) === String(report.id) ? 'selected' : ''}`}
                  onClick={() => setSelectedId(report.id)}
                >
                  <div className="card-icon" style={{ background: cat.color }}>{cat.emoji}</div>
                  <div>
                    <h3 className="card-title">{report.title}</h3>
                    <p className="card-sub">📍 {report.address}</p>
                    <div className="meta">
                      <span className={`badge ${meta.className}`}>{meta.label}</span>
                      <span className="vote">▲ {report.votes}</span>
                    </div>
                  </div>
                </article>
              );
            }) : (
              <div className="empty">
                <strong>No matching reports</strong>
                Try a different keyword or switch to another status tab.
              </div>
            )}
          </div>

          <div className="stats" aria-label="Issue statistics">
            <div className="stat"><strong>{allReports.length}</strong><span>Total</span></div>
            <div className="stat"><strong>{openCount}</strong><span>Open</span></div>
            <div className="stat"><strong>{reviewCount}</strong><span>Review</span></div>
            <div className="stat"><strong>{fixedCount}</strong><span>Fixed</span></div>
          </div>
        </aside>

        <section className="panel map" aria-label="City map" onClick={handleMapClick}>
          <div className="map-ui">
            <div className="chip map-chip">Tip: click the map to place a new report</div>
            <div className="chip map-chip">Live pin selection updates the detail drawer</div>
          </div>

          <svg className="map-surface" viewBox="0 0 1000 720" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="riverFade" x1="0" x2="1">
                <stop offset="0%" stopColor="#d8eef8" stopOpacity="0.32" />
                <stop offset="50%" stopColor="#9ed0e9" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#d8eef8" stopOpacity="0.34" />
              </linearGradient>
            </defs>
            <rect width="1000" height="720" fill="transparent" />
            <path d="M610 0 C635 85 660 135 646 210 C632 280 603 332 614 410 C626 490 662 560 670 720"
              fill="none" stroke="url(#riverFade)" strokeWidth="44" strokeLinecap="round" opacity="0.95" />
            <path d="M610 0 C635 85 660 135 646 210 C632 280 603 332 614 410 C626 490 662 560 670 720"
              fill="none" stroke="#f0f7fb" strokeWidth="28" strokeLinecap="round" opacity="0.45" />

            <path d="M0 250 H1000" stroke="#b79e72" strokeWidth="11" opacity="0.45" />
            <path d="M0 370 H1000" stroke="#b79e72" strokeWidth="8" opacity="0.34" />
            <path d="M290 0 V720" stroke="#b79e72" strokeWidth="8" opacity="0.34" />
            <path d="M460 0 V720" stroke="#b79e72" strokeWidth="6" opacity="0.28" />
            <path d="M730 0 V720" stroke="#b79e72" strokeWidth="6" opacity="0.24" />
            <path d="M90 540 C250 480 380 500 560 430 C690 380 790 300 940 290"
              fill="none" stroke="#b79e72" strokeWidth="6" opacity="0.30" />

            <path d="M90 160 C150 120 230 110 280 140 C330 170 345 220 280 250 C210 285 120 270 80 220"
              fill="#cbd9a2" opacity="0.40" />
            <path d="M150 470 C210 430 300 428 340 470 C381 512 350 575 270 588 C182 602 116 532 150 470"
              fill="#cbd9a2" opacity="0.28" />

            <text x="120" y="128" fontSize="14" fill="#7f6e57" opacity="0.65" fontFamily="Georgia">Wola</text>
            <text x="195" y="310" fontSize="14" fill="#7f6e57" opacity="0.65" fontFamily="Georgia">Ochota</text>
            <text x="357" y="178" fontSize="14" fill="#7f6e57" opacity="0.65" fontFamily="Georgia">Srodmiescie</text>
            <text x="637" y="210" fontSize="14" fill="#7f6e57" opacity="0.65" fontFamily="Georgia">Praga</text>
            <text x="355" y="545" fontSize="14" fill="#7f6e57" opacity="0.65" fontFamily="Georgia">Mokotow</text>
            <text x="70" y="610" fontSize="13" fill="#7f6e57" opacity="0.55" fontFamily="Georgia">Ursynow</text>
            <text x="790" y="470" fontSize="13" fill="#7f6e57" opacity="0.55" fontFamily="Georgia">Targowek</text>
          </svg>

          <div className="map-grid" />
          <div className="map-pins">
            {filteredReports.map((report) => {
              const cat = CATEGORIES.find((item) => item.key === report.cat) || CATEGORIES[0];
              const meta = statusMeta(report.status);
              return (
                <button
                  key={report.id}
                  className={`pin ${meta.className} ${String(selectedId) === String(report.id) ? 'selected' : ''}`}
                  style={{ left: `${report.x}%`, top: `${report.y}%` }}
                  type="button"
                  data-pin="true"
                  aria-label={report.title}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedId(report.id);
                  }}
                >
                  <div className="pin-badge"><span>{cat.emoji}</span></div>
                </button>
              );
            })}
          </div>

          <div className="legend">
            <h3>Legend</h3>
            <div className="legend-row"><span className="legend-dot" style={{ background: badgeMeta.open.color }} />Reported</div>
            <div className="legend-row"><span className="legend-dot" style={{ background: badgeMeta.review.color }} />In review</div>
            <div className="legend-row"><span className="legend-dot" style={{ background: badgeMeta.fixed.color }} />Fixed</div>
            <div className="legend-row"><span className="legend-dot" style={{ background: badgeMeta.pending.color }} />Pending sync</div>
          </div>

          <article className={`detail ${selectedReport ? 'open' : ''}`} aria-live="polite">
            {selectedReport ? (
              <div className="detail-inner">
                <div className="detail-top">
                  <div className="detail-icon" style={{ background: (CATEGORIES.find((item) => item.key === selectedReport.cat) || CATEGORIES[0]).color }}>
                    {(CATEGORIES.find((item) => item.key === selectedReport.cat) || CATEGORIES[0]).emoji}
                  </div>
                  <div className="detail-copy">
                    <h2>{selectedReport.title}</h2>
                    <p>📍 {selectedReport.address}</p>
                  </div>
                  <button className="close" type="button" aria-label="Close details" onClick={() => setSelectedId(null)}>×</button>
                </div>
                <div className="detail-body">{selectedReport.description}</div>
                <div className="detail-footer">
                  <span className={`badge ${statusMeta(selectedReport.status).className}`}>{statusMeta(selectedReport.status).label}</span>
                  <button className="vote-btn" type="button" disabled={selectedReport.isPending} onClick={() => handleVote(selectedReport)}>
                    ▲ <span>{selectedReport.votes}</span> residents agree
                  </button>
                  <div className="detail-date">Reported {selectedReport.date}</div>
                </div>
              </div>
            ) : null}
          </article>
        </section>
      </main>

      <div className={`modal-backdrop ${modalOpen ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modalTitle" onClick={() => setModalOpen(false)}>
        <div className="modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-head">
            <div style={{ minWidth: 0 }}>
              <p className="eyebrow" style={{ marginBottom: 4 }}>New report</p>
              <h2 id="modalTitle">Report a city issue</h2>
              <p>Choose a category, describe the problem, and pin the location on the map.</p>
            </div>
            <button className="close" type="button" aria-label="Close report form" onClick={() => setModalOpen(false)}>×</button>
          </div>

          <form className="modal-body" onSubmit={handleSubmitReport}>
            <div className="field full">
              <div className="label">Category</div>
              <div className="category-grid" id="categoryGrid">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    className={`cat ${selectedCategory === cat.key ? 'selected' : ''}`}
                    onClick={() => setSelectedCategory(cat.key)}
                  >
                    <span className="icon">{cat.emoji}</span>
                    <strong>{cat.label}</strong>
                    <span>{cat.detail}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid">
              <div className="field full">
                <div className="label">Title</div>
                <input className="input" name="title" type="text" placeholder="e.g. Broken street lamp near the river path" />
              </div>
              <div className="field full">
                <div className="label">Description</div>
                <textarea className="textarea" name="description" placeholder="Describe the issue in a few clear words." />
              </div>
              <div className="field full">
                <div className="label">Location</div>
                <div className="location-preview">
                  {selectedPoint ? `Pinned on the map at ${selectedPoint.x.toFixed(1)}%, ${selectedPoint.y.toFixed(1)}%.` : 'Click on the map to set a location, or enter an address below.'}
                </div>
              </div>
              <div className="field">
                <div className="label">Address</div>
                <input className="input" name="address" type="text" placeholder="e.g. Marszalkowska 15, Srodmiescie" />
              </div>
              <div className="field">
                <div className="label">District</div>
                <select className="select" name="district" defaultValue="Srodmiescie">
                  <option>Wola</option>
                  <option>Ochota</option>
                  <option>Srodmiescie</option>
                  <option>Praga</option>
                  <option>Mokotow</option>
                  <option>Targowek</option>
                  <option>Ursynow</option>
                </select>
              </div>
            </div>
            <p className="helper">Reports are stored in your browser if the connection drops, then synced back to the server later.</p>

            <div className="actions">
              <button className="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="primary" type="submit">Submit report</button>
            </div>
          </form>
        </div>
      </div>

      <div className={`toast ${toast ? 'show' : ''}`} aria-live="polite">
        <span className="toast-dot" />
        <span>{toast || 'Saved'}</span>
      </div>
    </div>
  );
}
