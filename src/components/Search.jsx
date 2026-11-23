import PlaceTile from './PlaceTile.jsx'
import { searchUsers } from '../lib/messaging.js';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
// a question about what was searched for (carries the question bank, so loaded on demand)
const FastFact = lazy(() => import('./FastFact.jsx'));
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { isLive } from '../lib/plans.js'
import { groupsOf, searchText, matches } from '../lib/categories.js'
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { goBack } from '../lib/nav.js'
import { supabase } from '../lib/supabase.js';
import { getListings } from '../lib/cms.js';
import { 
  SearchRegular, 
  ArrowLeftRegular, 
  PersonRegular, 
  LocationRegular, 
  CalendarRegular, 
  StarRegular, 
  DismissRegular,
  ClockRegular,
  StoreMicrosoftRegular,
  WrenchRegular,
  MapRegular
} from '@fluentui/react-icons';

export default function Search() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setSignedIn(!!data?.session?.user?.id)) }, []);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(false);
  
  const [results, setResults] = useState({
    people: [],
    places: [],
    shops: [],
    events: [],
    services: []
  });
  
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('wanda_recent_searches')) || [] } catch { return [] }
  });
  const inputRef = useRef(null);

  const tabs = [
    { id: 'all', label: 'All', icon: <SearchRegular fontSize={16} /> },
    { id: 'people', label: 'People', icon: <PersonRegular fontSize={16} /> },
    { id: 'places', label: 'Places', icon: <MapRegular fontSize={16} /> },
    { id: 'shops', label: 'Shops', icon: <StoreMicrosoftRegular fontSize={16} /> },
    { id: 'events', label: 'Events', icon: <CalendarRegular fontSize={16} /> },
    { id: 'services', label: 'Services', icon: <WrenchRegular fontSize={16} /> },
  ];

  const saveRecentSearch = (term) => {
    if (!term.trim()) return;
    const updated = [term, ...recentSearches.filter(t => t !== term)].slice(0, 10);
    setRecentSearches(updated);
    localStorage.setItem('wanda_recent_searches', JSON.stringify(updated));
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('wanda_recent_searches');
  };

  // Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      if (query) setSearchParams({ q: query }, { replace: true });
      else setSearchParams({}, { replace: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { inputRef.current?.focus() }, []);

  // ─── Search Logic ───
  useEffect(() => {
    const performSearch = async () => {
      if (!debouncedQuery.trim()) {
        setResults({ people: [], places: [], shops: [], events: [], services: [] });
        setLoading(false);
        return;
      }
      setLoading(true);
      const q = debouncedQuery.trim();
      // commas, brackets and wildcards would bend the database filter: search for the words only
      const searchStr = `%${q.replace(/[,()%*\\]/g, ' ').trim()}%`;
      const found = (l) => matches(searchText(l), q, groupsOf(l));

      try {
        // people, shops, events and places all at once (one after another made search feel slow)
        const [peopleData, businessRows, eventsRows, listingsResult] = await Promise.all([
          searchUsers(q).catch(() => []),
          supabase ? supabase.from('business_listings').select('*').eq('status', 'approved').limit(1000).then((r) => r.data || [], () => []) : [],
          supabase ? supabase.from('events')
            .select('id, slug, title, venue_name, category, start_date, image_url')
            .eq('visibility', 'public').eq('status', 'published')
            .or(`title.ilike.${searchStr},venue_name.ilike.${searchStr},category.ilike.${searchStr}`)
            // only events that aren't over (a multi-day one counts until its last day)
            .or(`end_date.gte.${new Date(Date.now() - 864e5).toISOString()},and(end_date.is.null,start_date.gte.${new Date(Date.now() - 864e5).toISOString()})`)
            .order('start_date').limit(15).then((r) => r.data || [], () => []) : [],
          getListings().catch(() => null),
        ]);
        // businesses: every word typed, in any order, with everyday words ("hair" finds wig makers)
        const t = q.toLowerCase();
        const rank = (l) => {
          const name = String(l.name || '').toLowerCase();
          const kind = `${l.category || ''} ${l.subcategory || ''} ${l.trade || ''}`.toLowerCase();
          const hasPhoto = (Array.isArray(l.photos) && l.photos.length) || l.logo_url ? 0 : 0.5;
          return (name.startsWith(t) ? 0 : name.includes(t) ? 1 : kind.includes(t) ? 2 : groupsOf(l)[0] === t ? 3 : 4) + hasPhoto;
        };
        const byRank = (list) => list.map((l, i) => [rank(l), i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
        const businessData = byRank(businessRows.filter(isLive).filter(found)).slice(0, 20);
        const shops = businessData.filter(b => b.listing_type !== 'handyman');
        const services = businessData.filter(b => b.listing_type === 'handyman');
        const eventsData = eventsRows;
        // places: the live listings only (the old Discovery list duplicated them with stale details)
        const places = byRank((Array.isArray(listingsResult?.data) ? listingsResult.data : []).filter(found)).slice(0, 15);

        setResults({ people: peopleData, places, shops, events: eventsData, services });

        if (q.length > 2) saveRecentSearch(q);
      } catch (error) {
        console.error("Search error:", error);
      } finally {
        setLoading(false);
      }
    };
    performSearch();
  }, [debouncedQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClear = () => { setQuery(''); setSearchParams({}, { replace: true }); inputRef.current?.focus(); };
  const handleRecentClick = (term) => setQuery(term);
  const hasResults = Object.values(results).some(arr => arr.length > 0);
  const showRecent = !debouncedQuery && recentSearches.length > 0;
  const showEmpty = debouncedQuery && !loading && !hasResults;
  const totalResults = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);

  // Get first image for a place
  const getPlaceImage = (p) => {
    if (p.photos?.length > 0) return p.photos[0];
    if (p.image) return p.image;
    return null;
  };

  const getTabCount = (tabId) => {
    if (tabId === 'all') return totalResults;
    return results[tabId === 'people' ? 'people' : tabId === 'places' ? 'places' : tabId === 'shops' ? 'shops' : tabId === 'events' ? 'events' : 'services']?.length || 0;
  };

  return (
    <div className="srch">
      <h1 className="sr-only">Search Wanda</h1>

      {/* ─── Sticky Header ─── */}
      <div className="srch-head">
        <div className="srch-bar">
          <button className="srch-back" onClick={() => goBack(navigate, '/')} aria-label="Go back">
            <ArrowLeftRegular fontSize={22} />
          </button>
          <div className="srch-input-wrap">
            <SearchRegular className="srch-ico" fontSize={18} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search people, places, events..."
              className="srch-input"
              aria-label="Search"
            />
            {query && (
              <button className="srch-clear" onClick={handleClear} aria-label="Clear">
                <DismissRegular fontSize={18} />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="srch-tabs-scroll">
          <div className="srch-tabs">
            {tabs.map(tab => (
              <button
                key={tab.id}
                className={`srch-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {debouncedQuery && <span className="srch-tab-count">{getTabCount(tab.id)}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Content ─── */}
      <div className="srch-body">
        {debouncedQuery && <Suspense fallback={null}><FastFact query={debouncedQuery} signedIn={signedIn} /></Suspense>}

        {/* Loading */}
        {loading && (
          <div className="srch-loading">
            <div className="srch-spinner" />
            <p>Searching...</p>
          </div>
        )}

        {/* Recent Searches */}
        {showRecent && (
          <div className="srch-recent">
            <div className="srch-recent-head">
              <h3><ClockRegular fontSize={18} /> Recent Searches</h3>
              <button onClick={clearRecentSearches}>Clear all</button>
            </div>
            {recentSearches.map((term, i) => (
              <button key={i} className="srch-recent-item" onClick={() => handleRecentClick(term)}>
                <ClockRegular fontSize={16} />
                <span>{term}</span>
                <SearchRegular fontSize={14} style={{ marginLeft: 'auto', opacity: 0.4 }} />
              </button>
            ))}
          </div>
        )}

        {/* No results before search */}
        {!debouncedQuery && !showRecent && !loading && (
          <div className="srch-empty">
            <div className="srch-empty-ico"><SearchRegular /></div>
            <h3>Discover Wanda</h3>
            <p>Search for people, places, shops, events, and services across Lagos and beyond.</p>
          </div>
        )}

        {/* Empty results */}
        {showEmpty && (
          <div className="srch-empty">
            <div className="srch-empty-ico"><SearchRegular /></div>
            <h3>No results for "{debouncedQuery}"</h3>
            <p>Try different keywords or check for typos.</p>
          </div>
        )}

        {/* ─── Results ─── */}
        {!loading && debouncedQuery && hasResults && (
          <div className="srch-results">

            {/* People */}
            {(activeTab === 'all' || activeTab === 'people') && results.people.length > 0 && (
              <div className="srch-section">
                <h3 className="srch-section-title"><PersonRegular fontSize={18} /> People</h3>
                <div className="srch-list">
                  {results.people.map(p => (
                    <Link to={`/profile/${p.id}`} key={p.id} className="srch-card srch-card-row">
                      <div className="srch-avatar">
                        {isImageUrl(p.avatar_url) ? <img src={img(p.avatar_url, 96)} alt="" /> : <PersonRegular fontSize={22} />}
                      </div>
                      <div className="srch-card-info">
                        <h4>{p.full_name || p.username}</h4>
                        <p>@{p.username}{p.is_business && <span className="srch-badge">Business</span>}</p>
                        {p.bio && <p className="srch-bio">{p.bio.slice(0, 60)}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Places */}
            {(activeTab === 'all' || activeTab === 'places') && results.places.length > 0 && (
              <div className="srch-section">
                <h3 className="srch-section-title"><MapRegular fontSize={18} /> Places</h3>
                <div className="srch-grid">
                  {results.places.map(p => (
                    <Link to={`/explore/${p.id}`} key={p.id} className="srch-card srch-card-place">
                      <div className="srch-card-img" style={{ backgroundImage: getPlaceImage(p) ? `url(${getPlaceImage(p)})` : undefined }}>
                        {!getPlaceImage(p) && <PlaceTile category={p.category} size="sm" />}
                      </div>
                      <div className="srch-card-info">
                        <h4>{p.name}</h4>
                        <p><LocationRegular fontSize={13} /> {p.area || p.category}</p>
                        {p.rating > 0 && <p className="srch-rating"><StarRegular fontSize={13} /> {p.rating}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Shops */}
            {(activeTab === 'all' || activeTab === 'shops') && results.shops.length > 0 && (
              <div className="srch-section">
                <h3 className="srch-section-title"><StoreMicrosoftRegular fontSize={18} /> Shops & Businesses</h3>
                <div className="srch-list">
                  {results.shops.map(s => (
                    <Link to={`/business/${s.id}`} key={s.id} className="srch-card srch-card-row">
                      <div className="srch-shop-logo">
                        {isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" /> : <span>{s.name?.[0]}</span>}
                      </div>
                      <div className="srch-card-info">
                        <h4>{s.name}</h4>
                        <p>{s.category} · {s.area}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Events */}
            {(activeTab === 'all' || activeTab === 'events') && results.events.length > 0 && (
              <div className="srch-section">
                <h3 className="srch-section-title"><CalendarRegular fontSize={18} /> Events</h3>
                <div className="srch-list">
                  {results.events.map(e => (
                    <Link to={`/pass/${e.slug}`} key={e.id} className="srch-card srch-card-row">
                      <div className="srch-event-img" style={{ backgroundImage: e.image_url ? `url(${e.image_url})` : undefined }}>
                        {!e.image_url && <CalendarRegular fontSize={22} />}
                      </div>
                      <div className="srch-card-info">
                        <h4>{e.title}</h4>
                        <p><CalendarRegular fontSize={13} /> {e.start_date ? new Date(e.start_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'TBD'}</p>
                        <p><LocationRegular fontSize={13} /> {e.venue_name}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Services */}
            {(activeTab === 'all' || activeTab === 'services') && results.services.length > 0 && (
              <div className="srch-section">
                <h3 className="srch-section-title"><WrenchRegular fontSize={18} /> Services & Artisans</h3>
                <div className="srch-list">
                  {results.services.map(s => (
                    <Link to={`/business/${s.id}`} key={s.id} className="srch-card srch-card-row">
                      <div className="srch-shop-logo srch-service">
                        {isImageUrl(s.logo_url) ? <img src={img(s.logo_url, 96)} alt="" /> : <WrenchRegular fontSize={22} />}
                      </div>
                      <div className="srch-card-info">
                        <h4>{s.name}</h4>
                        <p>{s.trade || s.category} · {s.area}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        /* ════════════════════════════════════════
           Search Page: Wanda Design System
           ════════════════════════════════════════ */
        .srch {
          min-height: calc(100svh - 126px);
          background: var(--bg, #0f1923);
          color: var(--text, #e8e6e3);
          display: flex;
          flex-direction: column;
          font-family: var(--font-body, 'Inter', sans-serif);
        }

        /* ── Sticky Header ── */
        .srch-head {
          position: sticky;
          top: 0;
          z-index: 100;
          background: var(--bg);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(0,0,0,0.06);
        }

        .srch-bar {
          display: flex;
          align-items: center;
          padding: 12px 16px;
          gap: 10px;
        }

        .srch-back, .srch-clear {
          background: none;
          border: none;
          color: var(--text-secondary, #a0a0a0);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          transition: all 0.2s;
          flex-shrink: 0;
        }
        .srch-back:hover, .srch-clear:hover {
          background: rgba(0,0,0,0.06);
          color: var(--text);
        }

        .srch-input-wrap {
          flex: 1;
          display: flex;
          align-items: center;
          background: var(--surface-container);
          border: 1px solid transparent;
          border-radius: 14px;
          padding: 0 14px;
          height: 44px;
          transition: all 0.25s;
        }
        .srch-input-wrap:focus-within {
          border-color: var(--text);
          box-shadow: 0 0 0 3px rgba(0,0,0,0.06);
          background: var(--bg);
        }
        .srch-ico { color: var(--text); margin-right: 10px; flex-shrink: 0; }
        .srch-input {
          flex: 1;
          background: transparent;
          border: none;
          color: var(--text, #e8e6e3);
          font-size: 0.95rem;
          outline: none;
          min-width: 0;
        }
        .srch-input::placeholder { color: var(--text-secondary); }

        /* ── Tabs ── */
        .srch-tabs-scroll {
          overflow-x: auto;
          scrollbar-width: none;
          padding: 0 16px 10px;
        }
        .srch-tabs-scroll::-webkit-scrollbar { display: none; }
        .srch-tabs {
          display: flex;
          gap: 6px;
          width: max-content;
        }
        .srch-tab {
          display: flex;
          align-items: center;
          gap: 6px;
          background: transparent;
          border: 1px solid var(--border-strong);
          color: var(--text-secondary, #a0a0a0);
          padding: 7px 14px;
          border-radius: 22px;
          font-size: 0.8rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .srch-tab:hover {
          background: rgba(0,0,0,0.06);
          border-color: rgba(0,0,0,0.10);
        }
        .srch-tab.active {
          background: var(--text);
          border-color: transparent;
          color: var(--bg);
          font-weight: 600;
        }
        .srch-tab-count {
          background: rgba(127,127,127,0.2);
          padding: 1px 6px;
          border-radius: 10px;
          font-size: 0.75rem;
          min-width: 18px;
          text-align: center;
        }
        .srch-tab.active .srch-tab-count {
          background: rgba(127,127,127,0.3);
        }

        /* ── Body ── */
        .srch-body { padding: 16px; flex: 1; }

        /* ── Section ── */
        .srch-section { margin-bottom: 28px; }
        .srch-section-title {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--text);
          margin: 0 0 12px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        /* ── Cards ── */
        .srch-list { display: flex; flex-direction: column; gap: 8px; }
        .srch-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
          gap: 10px;
        }

        .srch-card {
          text-decoration: none;
          color: var(--text, #e8e6e3);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          transition: all 0.2s;
          overflow: hidden;
        }
        .srch-card:hover {
          transform: translateY(-1px);
          border-color: rgba(0,0,0,0.13);
          background: rgba(0,0,0,0.06);
          box-shadow: 0 4px 20px rgba(0,0,0,0.25);
        }

        .srch-card-row {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 12px 14px;
        }

        /* Avatar */
        .srch-avatar {
          width: 44px; height: 44px;
          border-radius: 50%;
          background: var(--text);
          color: var(--bg);
          display: flex; align-items: center; justify-content: center;
          overflow: hidden; flex-shrink: 0;
          border: 1.5px solid rgba(0,0,0,0.13);
        }
        .srch-avatar img { width: 100%; height: 100%; object-fit: cover; }

        /* Shop logo */
        .srch-shop-logo {
          width: 48px; height: 48px;
          border-radius: 12px;
          background: var(--surface-container);
          color: var(--text);
          display: flex; align-items: center; justify-content: center;
          overflow: hidden; flex-shrink: 0;
          font-size: 1.3rem; font-weight: 700;
          border: 1px solid rgba(0,0,0,0.10);
        }
        .srch-shop-logo img { width: 100%; height: 100%; object-fit: cover; }
        .srch-shop-logo.srch-service {
          background: var(--surface-container);
          color: var(--text);
          border-color: var(--border);
        }

        /* Event thumbnail */
        .srch-event-img {
          width: 56px; height: 56px;
          border-radius: 10px;
          background-size: cover; background-position: center;
          background-color: rgba(0,0,0,0.06);
          color: var(--text);
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }

        /* Place card */
        .srch-card-place {
          display: flex; flex-direction: column;
        }
        .srch-card-img {
          position: relative; overflow: hidden;
          height: 110px;
          background-size: cover; background-position: center;
          background-color: rgba(0,0,0,0.06);
          color: rgba(15,20,25,0.4);
          display: flex; align-items: center; justify-content: center;
        }
        .srch-card-place .srch-card-info { padding: 10px 12px; }

        /* Card info */
        .srch-card-info { min-width: 0; flex: 1; }
        .srch-card-info h4 {
          margin: 0 0 3px;
          font-size: 0.92rem;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .srch-card-info p {
          margin: 0;
          font-size: 0.78rem;
          color: var(--text-secondary, #8a8a8a);
          display: flex; align-items: center; gap: 4px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .srch-badge {
          background: var(--text);
          color: var(--bg);
          font-size: 0.6rem;
          padding: 1px 6px;
          border-radius: 6px;
          margin-left: 6px;
          font-weight: 600;
        }
        .srch-bio {
          color: var(--text-secondary) !important;
          font-size: 0.72rem !important;
          margin-top: 2px !important;
        }
        .srch-rating { color: #f5c518 !important; }

        /* ── Recent Searches ── */
        .srch-recent { margin-bottom: 24px; }
        .srch-recent-head {
          display: flex; justify-content: space-between; align-items: center;
          margin-bottom: 8px;
        }
        .srch-recent-head h3 {
          font-size: 0.9rem; font-weight: 600; margin: 0;
          display: flex; align-items: center; gap: 8px;
          color: var(--text, #e8e6e3);
        }
        .srch-recent-head button {
          background: none; border: none;
          color: var(--text); font-size: 0.78rem;
          cursor: pointer; font-weight: 500;
        }
        .srch-recent-item {
          display: flex; align-items: center; gap: 12px;
          padding: 12px 0;
          background: none; border: none;
          border-bottom: 1px solid var(--border);
          color: var(--text, #e8e6e3);
          font-size: 0.88rem;
          cursor: pointer; text-align: left;
          width: 100%;
          transition: color 0.2s;
        }
        .srch-recent-item:last-child { border-bottom: none; }
        .srch-recent-item:hover { color: var(--text); }
        .srch-recent-item svg { color: rgba(15,20,25,0.4); }

        /* ── Empty / Loading ── */
        .srch-empty {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          padding: 60px 24px; text-align: center;
        }
        .srch-empty-ico {
          font-size: 3rem;
          margin-bottom: 16px;
          filter: grayscale(0.3);
        }
        .srch-empty h3 {
          margin: 0 0 8px; font-size: 1.1rem; font-weight: 600;
        }
        .srch-empty p {
          color: var(--text-secondary, #8a8a8a);
          margin: 0; font-size: 0.85rem; max-width: 280px;
        }
        .srch-loading {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          padding: 48px; color: var(--text-secondary, #8a8a8a);
          font-size: 0.85rem;
        }
        .srch-spinner {
          width: 28px; height: 28px;
          border: 2.5px solid rgba(0,0,0,0.06);
          border-top-color: var(--text);
          border-radius: 50%;
          animation: srchSpin 0.7s linear infinite;
          margin-bottom: 12px;
        }
        @keyframes srchSpin { to { transform: rotate(360deg); } }

        /* ── Responsive ── */
        @media (min-width: 768px) {
          .srch-body { max-width: 680px; margin: 0 auto; width: 100%; }
          .srch-grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
        }
      `}</style>
    </div>
  );
}
