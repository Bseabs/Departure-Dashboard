import React, { useState, useEffect, useMemo } from 'react';
import { 
  Search, Plus, Wifi, WifiOff, 
  Trash2, FileSpreadsheet, AlertTriangle, ArrowRight, X, RefreshCw, CheckCircle, History, LayoutDashboard
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, type User 
} from 'firebase/auth';
import { 
  getFirestore, collection, addDoc, deleteDoc, doc, 
  onSnapshot, query, serverTimestamp, writeBatch, getDocs, type Timestamp
} from 'firebase/firestore';

// --- TYPES ---
interface DepartureLoad {
  id: string;
  orderNumber: string;
  bol: string;
  carrier: string;
  brokerageStatus: string;
  ctrlName: string;
  originCity: string;
  earlyPickup: string; // ISO string
  destinationCity: string;
  departedAt?: Timestamp; 
  departureStatus?: string;
  createdAt?: any;
  lastUpdatedBy?: string;
}

// --- FIREBASE CONFIG ---
const firebaseConfig = {
  apiKey: "AIzaSyBHL0mkjyukl5oJGwNspPpkoN7xhvNXQNc",
  authDomain: "exp-departure-board.firebaseapp.com",
  projectId: "exp-departure-board",
  storageBucket: "exp-departure-board.firebasestorage.app",
  messagingSenderId: "683998960118",
  appId: "1:683998960118:web:0bdd1219850378a4a2cfd7"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "my-logistics-team";

// --- COMPONENTS ---

const SimpleTruckV4 = () => {
  return (
    <div className="w-full h-24 bg-slate-100 relative overflow-hidden border-b-4 border-slate-300 flex items-end">
      <div className="absolute bottom-2 w-full border-b-2 border-dashed border-slate-400"></div>
      
      <div className="absolute bottom-2 animate-drive-truck flex items-end text-slate-200">
        
        <div className="relative">
            {/* Cargo Box */}
            <div className="h-14 w-32 bg-white rounded-sm border-2 border-slate-400 relative shadow-md flex items-center justify-center z-10 mb-2">
                <div className="flex flex-col items-center leading-none z-20">
                    <span 
                      className="text-2xl font-black italic tracking-tighter text-slate-900" 
                      style={{ textShadow: '1px 1px 0 #DC2626' }}
                    >
                      UTXL
                    </span>
                </div>
                <div className="absolute bottom-2 left-0 w-full h-1 bg-red-600/20"></div>
            </div>

            {/* Cab */}
            <div className="absolute bottom-2 -right-8 h-10 w-10 bg-slate-900 rounded-r-lg border-2 border-l-0 border-slate-400 z-0">
                <div className="absolute top-1 right-1 h-4 w-6 bg-slate-700 rounded-tr-md"></div>
            </div>

            {/* Wheels */}
            <div className="absolute -bottom-1 left-4 h-6 w-6 rounded-full bg-slate-900 border-4 border-slate-500 shadow-sm z-30"></div>
            <div className="absolute -bottom-1 right-[-20px] h-6 w-6 rounded-full bg-slate-900 border-4 border-slate-500 shadow-sm z-30"></div>
        </div>

      </div>
      <style>{`
        @keyframes drive {
          from { transform: translateX(-200px); }
          to { transform: translateX(100vw); }
        }
        .animate-drive-truck {
          animation: drive 12s linear infinite;
        }
      `}</style>
    </div>
  );
};

const ConnectivityWidget = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  return (
    <div className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isOnline ? 'bg-slate-800 text-white border border-slate-700' : 'bg-red-100 text-red-700'}`}>
      {isOnline ? <Wifi size={16} className="text-emerald-400" /> : <WifiOff size={16} />}
      <span>{isOnline ? 'Online' : 'Offline'}</span>
    </div>
  );
};

// Load Card Component
const LoadCard = ({ load, onDepart }: { load: DepartureLoad; onDepart: (l: DepartureLoad) => void }) => {
  const [statusColor, setStatusColor] = useState('bg-white border-slate-200');
  const [cushionText, setCushionText] = useState('');
  const [progress, setProgress] = useState(100);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculate = () => {
      if (!load.earlyPickup) return;
      const now = new Date();
      const apptTime = new Date(load.earlyPickup);
      const deadline = new Date(apptTime.getTime() + 60 * 60 * 1000);
      const totalDuration = 60 * 60 * 1000;
      const timeLeft = deadline.getTime() - now.getTime();

      if (timeLeft < 0) {
        setStatusColor('bg-red-50 border-red-200');
        setCushionText('EXPIRED');
        setProgress(0);
        setIsExpired(true);
      } else if (timeLeft < 30 * 60 * 1000) {
        setStatusColor('bg-orange-50 border-orange-200');
        setCushionText(`${Math.floor(timeLeft / 60000)} min`);
        setProgress((timeLeft / totalDuration) * 100);
        setIsExpired(false);
      } else {
        setStatusColor('bg-white border-slate-200');
        setCushionText(`${Math.floor(timeLeft / 60000)} min`);
        setProgress((timeLeft / totalDuration) * 100);
        setIsExpired(false);
      }
    };
    calculate();
    const interval = setInterval(calculate, 30000);
    return () => clearInterval(interval);
  }, [load.earlyPickup]);

  const apptDate = new Date(load.earlyPickup);
  const deadlineDate = new Date(apptDate.getTime() + 60 * 60 * 1000);

  const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const formatDate = (date: Date) => date.toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <div className={`rounded-xl border-2 shadow-sm p-4 flex flex-col gap-3 relative overflow-hidden transition-all ${statusColor}`}>
      {isExpired && (
        <div className="absolute top-2 right-2 text-red-500 animate-pulse">
          <AlertTriangle size={20} />
        </div>
      )}

      <div className="flex justify-between items-start mb-1">
        <div>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">APPT TIME</div>
          <div className="text-2xl font-black text-slate-800">{formatTime(apptDate)}</div>
          <div className="text-xs font-medium text-slate-400">{formatDate(apptDate)}</div>
        </div>
        
        <div className="mt-3 text-slate-300">
          <ArrowRight size={20} />
        </div>

        <div className="text-right">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">DEPARTURE</div>
          <div className={`text-2xl font-black ${isExpired ? 'text-red-600' : 'text-slate-800'}`}>{formatTime(deadlineDate)}</div>
        </div>
      </div>

      <div className="w-full">
        <div className="flex justify-between text-[10px] font-bold text-red-500 uppercase mb-1">
          <span>CUSHION LEFT</span>
          <span>{cushionText}</span>
        </div>
        <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-500 ${isExpired ? 'bg-red-500' : progress < 50 ? 'bg-orange-500' : 'bg-emerald-500'}`} 
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          ></div>
        </div>
      </div>

      <div className="flex items-center gap-2 py-2 border-t border-b border-slate-200/60 my-1">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] text-slate-400 uppercase">ORIGIN</div>
          <div className="text-sm font-bold text-slate-700 truncate">{load.originCity}</div>
        </div>
        <div className="text-slate-300">→</div>
        <div className="flex-1 min-w-0 text-right">
          <div className="text-[10px] text-slate-400 uppercase">DEST</div>
          <div className="text-sm font-bold text-slate-700 truncate">{load.destinationCity}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-y-2 text-xs">
        <div>
          <span className="text-slate-400 block text-[10px] uppercase">Order #</span>
          <span className="font-mono font-medium text-slate-700">{load.orderNumber}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase">BOL</span>
          <span className="font-mono font-medium text-slate-700">{load.bol}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase">Ctrl Name</span>
          <span className="font-medium text-slate-700">{load.ctrlName}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase">Carrier</span>
          <span className="font-medium text-slate-700 truncate block">{load.carrier}</span>
        </div>
      </div>

      <div className="mt-2 flex justify-between items-center pt-2">
        <div className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide">
          {load.brokerageStatus}
        </div>
        <button 
          onClick={() => onDepart(load)} 
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded transition-colors flex items-center gap-1 text-xs font-bold shadow-sm"
          title="Mark as Departed"
        >
          <CheckCircle size={14} /> Depart
        </button>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loads, setLoads] = useState<DepartureLoad[]>([]);
  const [historyLoads, setHistoryLoads] = useState<DepartureLoad[]>([]);
  const [view, setView] = useState('board');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkData, setBulkData] = useState('');
  
  const [formData, setFormData] = useState({
    orderNumber: '', bol: '', carrier: '', brokerageStatus: 'Pending',
    ctrlName: '', originCity: '', earlyPickup: '', destinationCity: ''
  });

  useEffect(() => {
    signInAnonymously(auth).catch(console.error);
    return onAuthStateChanged(auth, setUser);
  }, []);

  // Fetch Active Loads
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'departures'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DepartureLoad));
      data.sort((a, b) => new Date(a.earlyPickup).getTime() - new Date(b.earlyPickup).getTime());
      setLoads(data);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsubscribe();
  }, [user]);

  // Fetch History Loads
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'departure_history'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DepartureLoad));
      data.sort((a, b) => (b.departedAt?.seconds || 0) - (a.departedAt?.seconds || 0));
      setHistoryLoads(data);
    });
    return () => unsubscribe();
  }, [user]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'departures'), {
        ...formData,
        createdAt: serverTimestamp(),
        lastUpdatedBy: user.uid
      });
      setShowModal(false);
      setFormData({
        orderNumber: '', bol: '', carrier: '', brokerageStatus: 'Pending',
        ctrlName: '', originCity: '', earlyPickup: '', destinationCity: ''
      });
    } catch (err) { console.error(err); }
  };

  const handleBulkSubmit = async () => {
    if (!user || !bulkData.trim()) return;
    const rows = bulkData.trim().split('\n');
    let count = 0;
    for (const row of rows) {
      const cols = row.includes('\t') ? row.split('\t') : row.split(',');
      if (cols.length < 3) continue;
      try {
        const [orderNumber, bol, carrier, brokerageStatus, ctrlName, originCity, pickupRaw, destinationCity] = cols;
        let earlyPickup = new Date().toISOString().slice(0, 16);
        const d = new Date(pickupRaw);
        if (!isNaN(d.getTime())) {
            const offset = d.getTimezoneOffset() * 60000;
            earlyPickup = new Date(d.getTime() - offset).toISOString().slice(0, 16);
        }

        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'departures'), {
            orderNumber: orderNumber?.trim(), bol: bol?.trim(), carrier: carrier?.trim(),
            brokerageStatus: brokerageStatus?.trim() || 'Pending', ctrlName: ctrlName?.trim(),
            originCity: originCity?.trim(), earlyPickup, destinationCity: destinationCity?.trim(),
            createdAt: serverTimestamp(), lastUpdatedBy: user.uid
        });
        count++;
      } catch (err) {}
    }
    alert(`Imported ${count} loads.`);
    setBulkData('');
    setShowBulkModal(false);
  };

  const handleDepart = async (load: DepartureLoad) => {
    if (!confirm(`Mark Order #${load.orderNumber} as DEPARTED?`)) return;
    
    const now = new Date();
    const apptTime = new Date(load.earlyPickup);
    const deadline = new Date(apptTime.getTime() + 60 * 60 * 1000); 
    
    const isLate = now > deadline;
    const status = isLate ? 'LATE' : 'ON TIME';

    try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'departure_history'), {
            ...load,
            departedAt: serverTimestamp(),
            departureStatus: status,
            departedBy: user?.uid
        });
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'departures', load.id));
    } catch (err) {
        console.error("Error departing load:", err);
        alert("Failed to update load status.");
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    if (!confirm('DANGER: Delete ALL active loads? This cannot be undone.')) return;
    try {
      const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'departures'));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    } catch (err) { console.error(err); }
  };

  const activeList = useMemo(() => {
    if (!searchTerm) return loads;
    const lower = searchTerm.toLowerCase();
    return loads.filter(l => 
      l.orderNumber?.toLowerCase().includes(lower) || l.carrier?.toLowerCase().includes(lower) ||
      l.bol?.toLowerCase().includes(lower)
    );
  }, [loads, searchTerm]);

  const historyList = useMemo(() => {
    if (!searchTerm) return historyLoads;
    const lower = searchTerm.toLowerCase();
    return historyLoads.filter(l => 
      l.orderNumber?.toLowerCase().includes(lower) || l.carrier?.toLowerCase().includes(lower)
    );
  }, [historyLoads, searchTerm]);

  const stats = useMemo(() => {
    const total = historyList.length;
    const late = historyList.filter(l => l.departureStatus === 'LATE').length;
    const onTime = total - late;
    return { total, late, onTime };
  }, [historyList]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-20">
      <SimpleTruckV4 />
      <nav className="bg-slate-900 text-white shadow-lg p-4 flex justify-between items-center w-full border-b-4 border-red-600 sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-start leading-none select-none">
             <div className="flex items-baseline">
                <h1 className="text-3xl font-black italic tracking-tighter text-white" style={{ textShadow: '2px 2px 0 #DC2626' }}>
                  UTXL
                </h1>
             </div>
             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] ml-0.5">
               Express Logistics
             </span>
          </div>
          
          <div className="hidden md:flex bg-slate-800 rounded-lg p-1 ml-8">
            <button 
                onClick={() => setView('board')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${view === 'board' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <LayoutDashboard size={16} /> Active Board
            </button>
            <button 
                onClick={() => setView('history')}
                className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${view === 'history' ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <History size={16} /> Daily Logs
            </button>
          </div>
        </div>
        <ConnectivityWidget />
      </nav>

      <div className="w-full max-w-7xl mx-auto px-4 py-6">
        
        {view === 'board' ? (
            <>
                <div className="flex flex-col md:flex-row justify-between gap-4 mb-8">
                  <div className="relative w-full md:w-96">
                    <Search className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="Search Active Loads..." 
                      className="w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm focus:ring-2 focus:ring-red-500 outline-none"
                      value={searchTerm} 
                      onChange={(e) => setSearchTerm(e.target.value)} 
                    />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleClearAll} className="flex items-center gap-2 bg-slate-200 text-slate-600 px-4 py-2 rounded-lg font-semibold shadow hover:bg-red-100 hover:text-red-600 border border-slate-300" title="Clear All">
                        <Trash2 size={18} />
                    </button>
                    <button onClick={() => setShowBulkModal(true)} className="flex items-center gap-2 bg-slate-700 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-slate-800">
                        <FileSpreadsheet size={18} /> Import
                    </button>
                    <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg font-semibold shadow hover:bg-red-700">
                        <Plus size={18} /> Add
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="text-center py-20 text-slate-500 flex flex-col items-center gap-2">
                    <RefreshCw className="animate-spin text-red-500" /> Loading...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {activeList.map(load => (
                      <LoadCard key={load.id} load={load} onDepart={handleDepart} />
                    ))}
                    {activeList.length === 0 && (
                      <div className="col-span-full text-center py-10 text-slate-400">
                        No active loads found.
                      </div>
                    )}
                  </div>
                )}
            </>
        ) : (
            <div className="animate-in fade-in duration-500">
                <div className="grid grid-cols-3 gap-4 mb-8">
                    <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-slate-800">
                        <div className="text-xs font-bold text-slate-400 uppercase">Total Departures</div>
                        <div className="text-3xl font-black text-slate-900">{stats.total}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-emerald-500">
                        <div className="text-xs font-bold text-slate-400 uppercase">On Time</div>
                        <div className="text-3xl font-black text-emerald-600">{stats.onTime}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-red-500">
                        <div className="text-xs font-bold text-slate-400 uppercase">Late</div>
                        <div className="text-3xl font-black text-red-600">{stats.late}</div>
                    </div>
                </div>

                <div className="bg-white shadow-sm border border-slate-200 rounded-lg overflow-hidden">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Order #</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Carrier</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Origin</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Sched. Departure</th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase">Actual Departure</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {historyList.map((load) => {
                                const departTime = load.departedAt ? new Date(load.departedAt.seconds * 1000) : new Date();
                                const schedTime = new Date(new Date(load.earlyPickup).getTime() + 60*60*1000);
                                
                                return (
                                    <tr key={load.id} className="hover:bg-slate-50">
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold ${load.departureStatus === 'LATE' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                {load.departureStatus}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-medium">{load.orderNumber}</td>
                                        <td className="px-6 py-4 text-sm">{load.carrier}</td>
                                        <td className="px-6 py-4 text-sm text-slate-500">{load.originCity}</td>
                                        <td className="px-6 py-4 text-sm font-mono text-slate-500">
                                            {schedTime.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-mono">
                                            {departTime.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                                        </td>
                                    </tr>
                                );
                            })}
                            {historyList.length === 0 && (
                                <tr><td colSpan={6} className="p-8 text-center text-slate-400">No departures recorded today.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full shadow-2xl border-t-4 border-red-600">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black italic text-slate-900">New Load</h2>
                <button onClick={() => setShowModal(false)}>
                  <X size={24} className="text-slate-400 hover:text-slate-600" />
                </button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
              
              <input
                required
                name="orderNumber"
                placeholder="Order #"
                value={formData.orderNumber}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <input
                required
                name="bol"
                placeholder="BOL #"
                value={formData.bol}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <input
                required
                name="carrier"
                placeholder="Carrier"
                value={formData.carrier}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <select
                name="brokerageStatus"
                value={formData.brokerageStatus}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              >
                <option>Pending</option>
                <option>Covered</option>
                <option>Dispatched</option>
                <option>In Transit</option>
                <option>Issue</option>
              </select>
              
              <input
                required
                name="ctrlName"
                placeholder="Controller"
                value={formData.ctrlName}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <div className="flex flex-col">
                <span className="text-xs text-slate-500 font-bold uppercase">Early P/U Time</span>
                <input
                  required
                  type="datetime-local"
                  name="earlyPickup"
                  value={formData.earlyPickup}
                  onChange={handleInputChange}
                  className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
                />
              </div>
              
              <input
                required
                name="originCity"
                placeholder="Origin"
                value={formData.originCity}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <input
                required
                name="destinationCity"
                placeholder="Destination"
                value={formData.destinationCity}
                onChange={handleInputChange}
                className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none"
              />
              
              <button 
                type="submit" 
                className="col-span-2 p-3 bg-red-600 text-white rounded font-bold hover:bg-red-700 mt-2"
              >
                Save Load
              </button>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl p-6 max-w-4xl w-full h-[80vh] flex flex-col shadow-2xl border-t-4 border-emerald-600">
                <div className="flex justify-between items-center mb-2">
                    <h2 className="text-2xl font-black italic text-slate-900">Bulk Import</h2>
                    <button onClick={() => setShowBulkModal(false)}>
                      <X size={24} className="text-slate-400 hover:text-slate-600" />
                    </button>
                </div>
                <textarea 
                    className="flex-1 w-full border p-4 font-mono text-sm rounded bg-slate-50 focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder={`Paste Excel rows...`} 
                    value={bulkData} 
                    onChange={(e) => setBulkData(e.target.value)} 
                />
                <button 
                  onClick={handleBulkSubmit} 
                  className="mt-4 p-3 bg-emerald-600 text-white rounded font-bold hover:bg-emerald-700"
                >
                  Import Loads
                </button>
            </div>
        </div>
      )}
    </div>
  );
}