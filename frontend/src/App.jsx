import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';
import { Search, Train, ArrowRight, ArrowLeft, Clock, MapPin, Gauge, Bell, WifiOff, Globe, Info } from 'lucide-react';
import Roadmap from './components/Roadmap';
import CrowdAnalysis from './components/CrowdAnalysis';
import CrossingMonitor from './components/CrossingMonitor';

const socket = io('http://localhost:3000');

function App() {
  const [searchMode, setSearchMode] = useState('route'); // 'route' or 'number'
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [trainInput, setTrainInput] = useState('');

  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [liveTrains, setLiveTrains] = useState([]);
  const [selectedTrain, setSelectedTrain] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isInsideTrain, setIsInsideTrain] = useState(false);
  const [lastNotifiedStation, setLastNotifiedStation] = useState({});
  const [apiLiveData, setApiLiveData] = useState(null);
  const formatTime = (time) => {
    if (!time || time === 'END') return 'END';
    if (typeof time !== 'string') return String(time);
    if (time.includes('AM') || time.includes('PM')) return time;
    const parts = time.split(':');
    if (parts.length < 2) return time;
    let hour = parseInt(parts[0], 10);
    const minute = parts[1];
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    hour = hour ? hour : 12;
    return `${hour}:${minute} ${ampm}`;
  };

  const getStationTime = (train, stationCode, type) => {
    const stop = train.schedule.find(s => s.station === stationCode);
    if (!stop) return '--:--';
    return type === 'arrival' ? formatTime(stop.arrival) : formatTime(stop.departure);
  };

  useEffect(() => {
    socket.on('trainUpdate', (data) => {
      setLiveTrains(data);
      localStorage.setItem('cachedLiveTrains', JSON.stringify(data));
      if (selectedTrain && isInsideTrain) {
        const current = data.find(t => t.id === selectedTrain.trainNumber);
        if (current && current.lastCrossedStation !== lastNotifiedStation[selectedTrain.trainNumber]) {
          if (Notification.permission === 'granted') {
            new Notification("Track My Train", {
              body: `Train ${selectedTrain.trainNumber} just crossed ${current.lastCrossedStation}`,
              icon: '/train-icon.png'
            });
          }
          setLastNotifiedStation(prev => ({ ...prev, [selectedTrain.trainNumber]: current.lastCrossedStation }));
        }
      }
    });

    if (Notification.permission === 'default') Notification.requestPermission();

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => {
      setIsOffline(true);
      const cached = localStorage.getItem('cachedLiveTrains');
      if (cached) setLiveTrains(JSON.parse(cached));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (!navigator.onLine) handleOffline();

    return () => {
      socket.off('trainUpdate');
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [selectedTrain, isInsideTrain, lastNotifiedStation]);

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    setSearchResults(null);
    try {
      let endpoint = `http://localhost:3000/api/trains/search`;
      if (searchMode === 'route') {
        if (!source || !destination) {
          setError("Please enter both source and destination stations.");
          setLoading(false);
          return;
        }
        endpoint += `?source=${source}&destination=${destination}`;
      } else {
        if (!trainInput) {
          setError("Please enter a train number or name.");
          setLoading(false);
          return;
        }
        endpoint += `?number=${trainInput}`;
      }
      const res = await axios.get(endpoint);
      setSearchResults(res.data);
      const hasForward = res.data.forward?.length > 0;
      const hasBackward = res.data.backward?.length > 0;
      if (!hasForward && !hasBackward) {
        setError("No trains found for your search. Try different stations or train names.");
      }
    } catch (err) {
      console.error("Search failed", err);
      setError("Unable to connect to the railway server. Please check if the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const currentLive = liveTrains.find(t => t.id === selectedTrain?.trainNumber);

  return (
    <div className="container">
      {isOffline && (
        <div className="badge badge-offline" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', marginBottom: '1rem' }}>
          <WifiOff size={14} /> You are currently offline. Showing cached data.
        </div>
      )}

      <header style={{ marginBottom: '3rem', position: 'relative' }}>
        {(selectedTrain || searchResults) && (
          <button
            onClick={() => {
              if (selectedTrain) setSelectedTrain(null);
              else if (searchResults) setSearchResults(null);
            }}
            className="back-arrow-btn"
            title="Go Back"
          >
            <ArrowLeft size={24} />
          </button>
        )}
        <h1 className="title" onClick={() => { setSelectedTrain(null); setSearchResults(null); }} style={{ cursor: 'pointer' }}>
          TRACK MY TRAIN
        </h1>
        <p className="subtitle">Real-time Railway Intelligence Platform</p>
      </header>

      {!selectedTrain ? (
        <div className="glass-card search-section fadeIn">
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', justifyContent: 'center' }}>
            <button
              onClick={() => { setSearchMode('route'); setError(null); }}
              className={searchMode === 'route' ? 'tab-active' : 'tab-inactive'}
            >
              Route Search
            </button>
            <button
              onClick={() => { setSearchMode('number'); setError(null); }}
              className={searchMode === 'number' ? 'tab-active' : 'tab-inactive'}
            >
              Train Number/Name
            </button>
          </div>

          <div className="search-grid" style={{ display: 'grid', gridTemplateColumns: searchMode === 'route' ? '1fr 1fr auto' : '1fr auto', gap: '1rem', alignItems: 'end' }}>
            {searchMode === 'route' ? (
              <>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>From</label>
                  <input value={source} onChange={(e) => setSource(e.target.value.toUpperCase())} placeholder="e.g. TPJ (Trichy)" />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>To</label>
                  <input value={destination} onChange={(e) => setDestination(e.target.value.toUpperCase())} placeholder="e.g. MS (Chennai)" />
                </div>
              </>
            ) : (
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Search Train</label>
                <input value={trainInput} onChange={(e) => setTrainInput(e.target.value)} placeholder="e.g. 12636 or Vaigai" />
              </div>
            )}
            <button 
               onClick={handleSearch} 
               disabled={loading} 
               style={{ height: '48px', padding: '0 2rem', background: 'var(--primary)', boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)' }}
            >
              {loading ? "Searching..." : <><Search size={20} /> Locate Trains</>}
            </button>
          </div>

          {error && (
            <div style={{ marginTop: '1.5rem', color: 'var(--danger)', textAlign: 'center', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', padding: '1rem', borderRadius: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
                <Info size={16} /> <span>{error}</span>
              </div>
            </div>
          )}

          {searchResults && (
            <div style={{ marginTop: '2.5rem' }} className="fadeIn">
              {searchMode === 'route' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
                  {/* Forward Trains Column */}
                  <div className="results-column">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', paddingBottom: '0.75rem', borderBottom: '2px solid var(--primary)' }}>
                      <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                        <ArrowRight size={20} color="var(--primary)" />
                        {source || 'Source'} → {destination || 'Dest'}
                      </h3>
                      <span className="badge badge-live" style={{ background: 'rgba(99, 102, 241, 0.2)' }}>{searchResults.forward?.length || 0} Found</span>
                    </div>

                    <div style={{ display: 'grid', gap: '1.25rem' }}>
                      {searchResults.forward && searchResults.forward.length > 0 ? (
                        searchResults.forward.map((train) => (
                          <div 
                            key={train._id || train.trainNumber} 
                            className="glass-card result-card"
                            onClick={() => setSelectedTrain(train)}
                          >
                            <div className="card-header">
                              <div>
                                <span className="train-id">#{train.trainNumber}</span>
                                <h4 className="train-title">{train.name}</h4>
                              </div>
                              <div className="train-type-badge">{train.type}</div>
                            </div>
                            <div className="card-body">
                              <div className="time-row">
                                <div className="time-block">
                                  <label>{source}</label>
                                  <div className="time-val">{getStationTime(train, source, 'departure')}</div>
                                </div>
                                <div className="route-indicator">
                                  <div className="line"></div>
                                  <Train size={14} style={{ opacity: 0.5 }} />
                                  <div className="line"></div>
                                </div>
                                <div className="time-block" style={{ textAlign: 'right' }}>
                                  <label>{destination}</label>
                                  <div className="time-val">{getStationTime(train, destination, 'arrival')}</div>
                                </div>
                              </div>
                              <div className="train-meta">
                                <span><Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }}/> Starts: {formatTime(train.schedule[0].departure)}</span>
                                <span>Ends: {formatTime(train.schedule[train.schedule.length - 1].arrival)} <MapPin size={12} style={{ verticalAlign: 'middle', marginLeft: '4px' }}/></span>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="empty-state">
                          <Train size={32} style={{ marginBottom: '0.8rem', opacity: 0.3 }} />
                          <p>No direct trains found for this route.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Backward Trains Column */}
                  <div className="results-column">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', paddingBottom: '0.75rem', borderBottom: '2px solid var(--text-muted)' }}>
                      <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                        <ArrowLeft size={20} color="var(--text-muted)" />
                        {destination || 'Dest'} → {source || 'Source'}
                      </h3>
                      <span className="badge badge-offline">{searchResults.backward?.length || 0} Return</span>
                    </div>

                    <div style={{ display: 'grid', gap: '1.25rem' }}>
                      {searchResults.backward && searchResults.backward.length > 0 ? (
                        searchResults.backward.map((train) => (
                          <div 
                            key={train._id || train.trainNumber} 
                            className="glass-card result-card"
                            onClick={() => setSelectedTrain(train)}
                          >
                            <div className="card-header">
                              <div>
                                <span className="train-id">#{train.trainNumber}</span>
                                <h4 className="train-title">{train.name}</h4>
                              </div>
                              <div className="train-type-badge">{train.type}</div>
                            </div>
                            <div className="card-body">
                              <div className="time-row">
                                <div className="time-block">
                                  <label>{destination}</label>
                                  <div className="time-val">{getStationTime(train, destination, 'departure')}</div>
                                </div>
                                <div className="route-indicator">
                                  <div className="line"></div>
                                  <Train size={14} style={{ opacity: 0.5 }} />
                                  <div className="line"></div>
                                </div>
                                <div className="time-block" style={{ textAlign: 'right' }}>
                                  <label>{source}</label>
                                  <div className="time-val">{getStationTime(train, source, 'arrival')}</div>
                                </div>
                              </div>
                              <div className="train-meta">
                                <span><Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }}/> Starts: {formatTime(train.schedule[0].departure)}</span>
                                <span>Ends: {formatTime(train.schedule[train.schedule.length - 1].arrival)} <MapPin size={12} style={{ verticalAlign: 'middle', marginLeft: '4px' }}/></span>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="empty-state">
                          <Train size={32} style={{ marginBottom: '0.8rem', opacity: 0.3 }} />
                          <p>No return trains available.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* Search by number / name mode result list */
                <div>
                  <h3 style={{ marginBottom: '1.5rem', color: 'var(--primary)', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
                    Matching Trains ({searchResults.forward?.length || 0})
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
                    {searchResults.forward && searchResults.forward.length > 0 ? (
                      searchResults.forward.map(train => (
                        <div
                          key={train._id || train.trainNumber}
                          className="glass-card result-card"
                          onClick={() => setSelectedTrain(train)}
                        >
                          <div className="card-header">
                            <div>
                              <span className="train-id">#{train.trainNumber}</span>
                              <h4 className="train-title">{train.name}</h4>
                            </div>
                            <div className="train-type-badge">{train.type}</div>
                          </div>
                          <div className="card-body">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', margin: '1.25rem 0' }}>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Origin</div>
                                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{train.source}</div>
                              </div>
                              <ArrowRight size={20} color="var(--primary)" style={{ opacity: 0.5 }} />
                              <div style={{ flex: 1, textAlign: 'right' }}>
                                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Terminal</div>
                                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{train.destination}</div>
                              </div>
                            </div>
                            <div className="train-meta">
                              <span><Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }}/> Starts: {formatTime(train.schedule[0].departure)}</span>
                              <span>Ends: {formatTime(train.schedule[train.schedule.length - 1].arrival)}</span>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                         <Search size={32} style={{ marginBottom: '0.8rem', opacity: 0.3 }} />
                         <p>No matches found for "{trainInput}"</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Selected Train Detail Page */
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)', gap: '2rem' }} className="fadeIn">
          <div className="main-column">
            <button
              onClick={() => setSelectedTrain(null)}
              style={{ background: 'transparent', border: '1px solid var(--glass-border)', marginBottom: '1.5rem', padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
            >
              ← Back to Search
            </button>

            <div className="glass-card" style={{ borderLeft: '4px solid var(--primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.4rem' }}>{selectedTrain?.name}</h2>
                  <p style={{ opacity: 0.6 }}>Train #{selectedTrain?.trainNumber}</p>
                </div>
                <span className={`badge ${currentLive?.status === 'RUNNING' ? 'badge-live pulse' : 'badge-offline'}`}>
                  {currentLive?.status || 'OFFLINE'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '0.5rem' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>FROM</div>
                  <div style={{ fontWeight: 600 }}>{selectedTrain?.source}</div>
                  <div style={{ fontSize: '0.9rem' }}>Dep: {selectedTrain?.schedule?.[0] ? formatTime(selectedTrain.schedule[0].departure) : '--'}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '0.5rem', textAlign: 'right' }}>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>TO</div>
                  <div style={{ fontWeight: 600 }}>{selectedTrain?.destination}</div>
                  <div style={{ fontSize: '0.9rem' }}>Arr: {selectedTrain?.schedule?.length > 0 ? formatTime(selectedTrain.schedule[selectedTrain.schedule.length - 1].arrival) : '--'}</div>
                </div>
              </div>

              <div style={{ padding: '1rem', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '0.5rem', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <MapPin size={18} color="var(--primary)" />
                  <strong style={{ fontSize: '1.1rem' }}>{currentLive?.currentPosition || 'Finding location...'}</strong>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>LAST STATION</div>
                    <div style={{ fontSize: '0.9rem' }}>{currentLive?.lastCrossedStation || 'Source'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>NEXT STATION</div>
                    <div style={{ fontSize: '0.9rem' }}>{currentLive?.nextStation || 'Dest'} (ETA: {currentLive?.nextStationEta}m)</div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
                <div className="stat-card">
                  <label><Gauge size={14} /> Speed</label>
                  <div style={{ fontSize: '1.2rem' }}>{(currentLive?.currentSpeed || 0).toFixed(0)} <small>km/h</small></div>
                </div>
                <div className="stat-card">
                  <label><Clock size={14} /> Delay</label>
                  <div style={{ fontSize: '1.2rem', color: currentLive?.delayMinutes > 0 ? 'var(--warning)' : 'var(--success)' }}>
                    {currentLive?.delayMinutes || 0} <small>mins</small>
                  </div>
                </div>
                <div className="stat-card">
                  <label><Globe size={14} /> Mode</label>
                  <div style={{ fontSize: '1.2rem' }}>{isOffline ? 'Offline' : 'Online'}</div>
                </div>
              </div>

              <div style={{ marginTop: '2rem', padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem' }}>Are you inside this train?</h4>
                    <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>Get real-time crossing & station alerts</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => setIsInsideTrain(true)} style={{ padding: '0.3rem 1rem', background: isInsideTrain ? 'var(--primary)' : 'transparent' }}>Yes</button>
                    <button onClick={() => setIsInsideTrain(false)} style={{ padding: '0.3rem 1rem', background: !isInsideTrain ? 'rgba(255,255,255,0.1)' : 'transparent' }}>No</button>
                  </div>
                </div>
              </div>
            </div>
            <CrossingMonitor trainNumber={selectedTrain.trainNumber} isInsideTrain={isInsideTrain} formatTime={formatTime} />
            <CrowdAnalysis trainNumber={selectedTrain.trainNumber} />
          </div>

          <div className="roadmap-column">
            <div className="glass-card" style={{ height: 'fit-content' }}>
              <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ArrowRight size={18} /> LIVE ROUTE
              </h3>
              <Roadmap
                schedule={selectedTrain.schedule}
                currentKm={currentLive?.currentKm || 0}
                currentStatus={currentLive?.status}
                formatTime={formatTime}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
