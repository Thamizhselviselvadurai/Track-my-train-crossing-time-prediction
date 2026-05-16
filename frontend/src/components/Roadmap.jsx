import React from 'react';
import { Train as TrainIcon, Navigation } from 'lucide-react';

const Roadmap = ({ schedule, currentKm, currentStatus, formatTime }) => {
    if (!schedule || schedule.length === 0) return <div>No route data available</div>;
    const totalKm = schedule[schedule.length - 1].distance;
    const progressPercent = (currentKm / totalKm) * 100;

    return (
        <div className="roadmap-container">
            <div className="roadmap-line"></div>

            {/* Train Position Indicator */}
            <div
                className="train-icon-float"
                style={{ top: `calc(${progressPercent}% - 12px)` }}
            >
                <TrainIcon size={24} fill="currentColor" />
            </div>

            {schedule.map((stop, idx) => {
                const isPassed = currentKm > stop.distance;
                const isNext = !isPassed && (idx === 0 || currentKm > schedule[idx - 1].distance);

                return (
                    <div key={stop.station} className="roadmap-step">
                        <div className={`roadmap-dot ${isPassed ? 'passed' : ''} ${isNext ? 'active' : ''}`}></div>
                        <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h4 style={{ color: isNext ? '#a5b4fc' : (isPassed ? '#94a3b8' : 'white') }}>
                                    {stop.station}
                                </h4>
                                <div style={{ textAlign: 'right', fontSize: '0.8rem', color: '#94a3b8' }}>
                                    <div>Arr: {formatTime(stop.arrival)}</div>
                                    <div>Dep: {formatTime(stop.departure)}</div>
                                </div>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                                Distance: {stop.distance} km
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default Roadmap;
