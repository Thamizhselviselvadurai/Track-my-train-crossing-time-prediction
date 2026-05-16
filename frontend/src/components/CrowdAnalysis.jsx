import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, Info } from 'lucide-react';

const CrowdAnalysis = ({ trainNumber, isInsideTrain }) => {
    const [showForm, setShowForm] = useState(false);
    const [compartment, setCompartment] = useState('Sleeper');
    const [level, setLevel] = useState('Medium');
    const [status, setStatus] = useState(null);
    const [submitted, setSubmitted] = useState(false);

    const fetchStatus = async () => {
        try {
            const res = await axios.get(`http://localhost:5000/api/crowd/status/${trainNumber}`);
            setStatus(res.data.status);
        } catch (err) {
            console.error("Failed to fetch crowd status", err);
        }
    };

    useEffect(() => {
        fetchStatus();
        const interval = setInterval(fetchStatus, 30000);
        return () => clearInterval(interval);
    }, [trainNumber]);

    const handleSubmit = async () => {
        if (!isInsideTrain) {
            alert("Crowd reports can only be submitted by passengers inside the train.");
            return;
        }
        try {
            await axios.post('http://localhost:5000/api/crowd/report', {
                trainNumber,
                compartmentType: compartment,
                crowdLevel: level
            });
            setSubmitted(true);
            fetchStatus();
            setTimeout(() => {
                setShowForm(false);
                setSubmitted(false);
            }, 2000);
        } catch (err) {
            alert("Submission failed");
        }
    };

    const getIndicatorColor = (lvl) => {
        if (lvl === 'Low') return '#10b981';
        if (lvl === 'Medium') return '#f59e0b';
        if (lvl === 'High') return '#ef4444';
        return '#475569';
    };

    return (
        <div className="glass-card" style={{ marginTop: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Users size={20} /> Compartment crowd status
                </h3>
                {isInsideTrain && (
                    <button
                        style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'var(--primary)' }}
                        onClick={() => setShowForm(!showForm)}
                    >
                        {showForm ? 'Cancel' : 'Report Crowd'}
                    </button>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                {['General', 'Sleeper', 'AC'].map(type => {
                    const currentLvl = status?.[type];
                    const isUnknown = currentLvl?.includes('Unknown') || !currentLvl;
                    return (
                        <div key={type} style={{ textAlign: 'center', padding: '0.75rem', borderRadius: '0.5rem', background: 'rgba(15, 23, 42, 0.4)', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginBottom: '0.5rem', textTransform: 'uppercase' }}>{type}</div>
                            <div style={{
                                height: '8px',
                                borderRadius: '4px',
                                background: isUnknown ? '#334155' : getIndicatorColor(currentLvl),
                                boxShadow: isUnknown ? 'none' : `0 0 10px ${getIndicatorColor(currentLvl)}55`,
                                margin: '0 0.5rem'
                            }}></div>
                            <div style={{ fontSize: '0.75rem', marginTop: '0.8rem', color: isUnknown ? '#64748b' : 'white' }}>
                                {isUnknown ? 'Low data' : currentLvl}
                            </div>
                        </div>
                    );
                })}
            </div>

            {showForm && isInsideTrain && (
                <div className="crowd-form-overlay" style={{ marginTop: '1.5rem', padding: '1.5rem', background: 'rgba(255,255,255,0.03)', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
                    {submitted ? (
                        <div style={{ textAlign: 'center', color: '#10b981', padding: '1rem' }}>
                            <Info size={32} style={{ marginBottom: '0.5rem' }} />
                            <div>Thank you! Your report helps other passengers.</div>
                        </div>
                    ) : (
                        <>
                            <p style={{ fontSize: '0.9rem', marginBottom: '1.5rem', color: '#cbd5e1' }}>Select your travel details:</p>

                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '0.5rem', display: 'block' }}>Compartment Type</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    {['General', 'Sleeper', 'AC'].map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setCompartment(c)}
                                            style={{
                                                flex: 1,
                                                fontSize: '0.85rem',
                                                background: compartment === c ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                                                border: '1px solid ' + (compartment === c ? 'var(--primary)' : 'var(--glass-border)')
                                            }}
                                        >
                                            {c}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '0.5rem', display: 'block' }}>Crowd Level</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    {['Low', 'Medium', 'High'].map(l => (
                                        <button
                                            key={l}
                                            onClick={() => setLevel(l)}
                                            style={{
                                                flex: 1,
                                                fontSize: '0.85rem',
                                                background: level === l ? getIndicatorColor(l) : 'rgba(255,255,255,0.05)',
                                                border: '1px solid ' + (level === l ? getIndicatorColor(l) : 'var(--glass-border)'),
                                                color: level === l ? 'white' : 'inherit'
                                            }}
                                        >
                                            {l}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                style={{ width: '100%', padding: '1rem', background: 'var(--primary)', fontWeight: 600 }}
                                onClick={handleSubmit}
                            >
                                Submit Live status
                            </button>
                        </>
                    )}
                </div>
            )}

            {!isInsideTrain && (
                <div style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#64748b', textAlign: 'center', fontStyle: 'italic' }}>
                    * Only verified passengers inside the train can report crowd levels.
                </div>
            )}
        </div>
    );
};

export default CrowdAnalysis;
