import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Shuffle, Clock, MapPin, Bell } from 'lucide-react';

const CrossingMonitor = ({ trainNumber, isInsideTrain, formatTime }) => {
    const [prediction, setPrediction] = useState(null);
    const [lastNotifiedTime, setLastNotifiedTime] = useState(null);

    const fetchPrediction = async () => {
        try {
            const res = await axios.get(`http://localhost:3000/api/predictions/crossing?t1=${trainNumber}`);
            setPrediction(res.data);

            // Notification logic for users inside the train
            if (isInsideTrain && res.data && res.data.timeToCrossMins <= 15 && res.data.timeToCrossMins > 0) {
                if (lastNotifiedTime !== res.data.estimatedTime) {
                    if (Notification.permission === 'granted') {
                        new Notification("Train Crossing Alert", {
                            body: `Upcoming crossing with ${res.data.opposingTrain} expected at ${res.data.crossingStation} in ${res.data.timeToCrossMins} mins.`,
                        });
                        setLastNotifiedTime(res.data.estimatedTime);
                    }
                }
            }
        } catch (err) {
            console.error("Failed to fetch crossing prediction", err);
        }
    };

    useEffect(() => {
        fetchPrediction();
        const interval = setInterval(fetchPrediction, 10000); // Update every 10s
        return () => clearInterval(interval);
    }, [trainNumber, isInsideTrain]);

    if (!prediction) return null;

    if (prediction.status === "ALREADY_CROSSED") {
        return (
            <div className="glass-card" style={{ marginTop: '1.5rem', borderLeft: '4px solid #94a3b8' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 0.6 }}>
                    <Shuffle size={20} /> Latest Crossing
                </h3>
                <p style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
                    Crossing completed with <strong>{prediction.trainSide}</strong>.
                </p>
            </div>
        );
    }

    return (
        <div className="glass-card" style={{ marginTop: '1.5rem', borderLeft: '4px solid #f59e0b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Shuffle size={20} color="#f59e0b" /> Smart Crossing Predictor
                </h3>
                <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b' }}>PREDICTING</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ background: 'rgba(245, 158, 11, 0.05)', padding: '1rem', borderRadius: '0.5rem' }}>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>OPPOSING TRAIN</div>
                    <div style={{ fontWeight: 600 }}>{prediction.opposingTrain}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>#{prediction.opposingTrainNumber}</div>
                </div>

                <div style={{ background: 'rgba(245, 158, 11, 0.05)', padding: '1rem', borderRadius: '0.5rem' }}>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>EXPECTED AT</div>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <MapPin size={14} /> {prediction.crossingStation}
                    </div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>KM {prediction.crossingKm}</div>
                </div>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ flex: 1, height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div
                        style={{
                            height: '100%',
                            width: `${Math.max(0, 100 - (prediction.timeToCrossMins / 60) * 100)}%`,
                            background: '#f59e0b',
                            boxShadow: '0 0 10px #f59e0b66'
                        }}
                    />
                </div>
                <div style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={16} color="#f59e0b" />
                    <strong style={{ fontSize: '1.1rem' }}>{prediction.timeToCrossMins} <small>mins</small></strong>
                </div>
            </div>

            <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
                <span>Confidence: {prediction.confidence}%</span>
                <span>Scheduled: {formatTime(prediction.estimatedTime)}</span>
            </div>

            {isInsideTrain && prediction.timeToCrossMins <= 15 && (
                <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '0.4rem', border: '1px solid rgba(245, 158, 11, 0.2)', fontSize: '0.85rem', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Bell size={14} /> You will receive a notification as the train approaches the crossing.
                </div>
            )}
        </div>
    );
};

export default CrossingMonitor;
