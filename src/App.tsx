import React, { useState, useEffect, useMemo } from 'react';
import { 
  Truck, Search, Plus, Wifi, WifiOff, 
  MapPin, Trash2, FileSpreadsheet, AlertTriangle, ArrowRight, X, RefreshCw
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, signInAnonymously, onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, collection, addDoc, deleteDoc, doc, 
  onSnapshot, query, serverTimestamp, writeBatch, getDocs
} from 'firebase/firestore';

// --- YOUR FIREBASE CONFIGURATION ---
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

// --- Components ---

// UTXL Truck Animation
const MovingTruck = () => {
  return (
    <div className="w-full h-20 bg-slate-100 relative overflow-hidden border-b-4 border-slate-300 flex items-end">
      <div className="absolute bottom-2 w-full border-b-2 border-dashed border-slate-400"></div>
      <div className="absolute bottom-1 animate-drive-truck flex items-center gap-0.5 text-slate-200">
        <div className="h-10 w-32 bg-white rounded-sm border border-slate-300 relative shadow-sm flex items-center justify-center">
             <div className="absolute -bottom-1 right-3 h-4 w-4 rounded-full bg-slate-800 border-2 border-slate-400"></div>
             <div className="absolute -bottom-1 right-8 h-4 w-4 rounded-full bg-slate-800 border-2 border-slate-400"></div>
             <div className="flex flex-col items-center leading-none">
                <span className="text-lg font-black italic tracking-tighter text-slate-900" style={{ textShadow: '1px 1px 0 #DC2626' }}>UTXL</span>
                <span className="text-[6px] font-bold text-slate-500 uppercase tracking-widest">EXPRESS LOGISTICS</span>
             </div>
             <div className="absolute bottom-3 left-0 w-full h-0.5 bg-red-600/20"></div>
        </div>
        <Truck size={48} strokeWidth={1.5} className="text-slate-900 fill-slate-800" />
      </div>
      <style>{`
        @keyframes drive {
          from { transform: translateX(-300px); }
          to { transform: translateX(100vw); }
        }
        .animate-drive-truck {
          animation: drive 15s linear infinite;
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

// NEW: Load Card Component
const LoadCard = ({ load, onDelete }) => {
  const [statusColor, setStatusColor] = useState('bg-white border-slate-200');
  const [cushionText, setCushionText] = useState('');
  const [progress, setProgress] = useState(100);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculate = () => {
      if (!load.earlyPickup) return;
      const now = new Date();
      const apptTime = new Date(load.earlyPickup);
      // Cushion deadline is 1 hour after appointment
      const deadline = new Date(apptTime.getTime() + 60 * 60 * 1000);
      const totalDuration = 60 * 60 * 1000; // 1 hour in ms
      const timeLeft = deadline - now;

      if (timeLeft < 0) {
        // Expired
        setStatusColor('bg-red-50 border-red-200');
        setCushionText('EXPIRED');
        setProgress(0);
        setIsExpired(true);
      } else if (timeLeft < 30 * 60 * 1000) {
        // Warning (< 30 mins)
        setStatusColor('bg-orange-50 border-orange-200');
        setCushionText(`${Math.floor(timeLeft / 60000)} min`);
        setProgress((timeLeft / totalDuration) * 100);
        setIsExpired(false);
      } else {
        // Good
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

  const formatTime = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const formatDate = (date) => date.toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <div className={`rounded-xl border-2 shadow-sm p-4 flex flex-col gap-3 relative overflow-hidden transition-all ${statusColor}`}>
      {/* Expired Icon */}
      {isExpired && (
        <div className="absolute top-2 right-2 text-red-500 animate-pulse">
          <AlertTriangle size={20} />
        </div>
      )}

      {/* Header: Times */}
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

      {/* Cushion Bar */}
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

      {/* Route */}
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

      {/* Details Grid */}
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

      {/* Status & Action */}
      <div className="mt-2 flex justify-between items-center pt-2">
        <div className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide">
          {load.brokerageStatus}
        </div>
        <button 
          onClick={() => onDelete(load.id)} 
          className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded transition-colors flex items-center gap-1 text-xs font-medium"
          title="Remove Load"
        >
          <Trash2 size={14} /> Remove
        </button>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [loads, setLoads] = useState([]);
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

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'departures'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => new Date(a.earlyPickup) - new Date(b.earlyPickup));
      setLoads(data);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsubscribe();
  }, [user]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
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
        if (!isNaN(d.getTime())) earlyPickup = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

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

  const handleDelete = async (id) => {
    if (!confirm('Has this load departed? Remove from board?')) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'departures', id));
    } catch (err) { console.error(err); }
  };

  const handleClearAll = async () => {
    if (!user) return;
    if (!confirm('DANGER: Are you sure you want to delete ALL loads from the dashboard? This cannot be undone.')) return;
    
    try {
      const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'departures'));
      const snapshot = await getDocs(q);
      
      // Firestore batch can handle up to 500 ops
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      alert('All loads have been cleared.');
    } catch (err) {
      console.error("Error clearing all:", err);
      alert("Failed to clear all loads. See console for details.");
    }
  };

  const filteredLoads = useMemo(() => {
    if (!searchTerm) return loads;
    const lower = searchTerm.toLowerCase();
    return loads.filter(l => 
      l.orderNumber?.toLowerCase().includes(lower) || l.carrier?.toLowerCase().includes(lower) ||
      l.originCity?.toLowerCase().includes(lower) || l.destinationCity?.toLowerCase().includes(lower) ||
      l.bol?.toLowerCase().includes(lower)
    );
  }, [loads, searchTerm]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-20">
      <MovingTruck />
      <nav className="bg-slate-900 text-white shadow-lg p-4 flex justify-between items-center w-full border-b-4 border-red-600 sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-start leading-none select-none">
             <div className="flex items-baseline">
                <h1 className="text-3xl font-black italic tracking-tighter text-white" style={{ textShadow: '2px 2px 0 #DC2626' }}>UTXL</h1>
             </div>
             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] ml-0.5">Express Logistics</span>
          </div>
          <div className="h-8 w-px bg-slate-700 mx-2 hidden md:block"></div>
          <h2 className="text-lg font-medium text-slate-300 hidden md:block">Departure Dashboard</h2>
        </div>
        <ConnectivityWidget />
      </nav>

      <div className="w-full max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row justify-between gap-4 mb-8">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
            <input type="text" placeholder="Search Order..." className="w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm focus:ring-2 focus:ring-red-500 outline-none"
              value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button onClick={handleClearAll} className="flex items-center gap-2 bg-slate-200 text-slate-600 px-4 py-2 rounded-lg font-semibold shadow hover:bg-red-100 hover:text-red-600 border border-slate-300" title="Clear All Loads">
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

        {/* GRID VIEW OF CARDS */}
        {loading ? (
          <div className="text-center py-20 text-slate-500 flex flex-col items-center gap-2">
            <RefreshCw className="animate-spin text-red-500" /> Loading Loads...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredLoads.map(load => (
              <LoadCard key={load.id} load={load} onDelete={handleDelete} />
            ))}
            {filteredLoads.length === 0 && (
              <div className="col-span-full text-center py-10 text-slate-400">No active loads found.</div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full shadow-2xl border-t-4 border-red-600">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black italic text-slate-900">New Load</h2>
                <button onClick={() => setShowModal(false)}><X size={24} className="text-slate-400 hover:text-slate-600" /></button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
              <input required name="orderNumber" placeholder="Order #" value={formData.orderNumber} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <input required name="bol" placeholder="BOL #" value={formData.bol} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <input required name="carrier" placeholder="Carrier" value={formData.carrier} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <select name="brokerageStatus" value={formData.brokerageStatus} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none">
                <option>Pending</option><option>Covered</option><option>Dispatched</option><option>In Transit</option><option>Issue</option>
              </select>
              <input required name="ctrlName" placeholder="Controller" value={formData.ctrlName} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <div className="flex flex-col"><span className="text-xs text-slate-500 font-bold uppercase">Early P/U Time</span>
              <input required type="datetime-local" name="earlyPickup" value={formData.earlyPickup} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" /></div>
              <input required name="originCity" placeholder="Origin" value={formData.originCity} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <input required name="destinationCity" placeholder="Destination" value={formData.destinationCity} onChange={handleInputChange} className="border p-2 rounded focus:ring-2 focus:ring-red-500 outline-none" />
              <button type="submit" className="col-span-2 p-3 bg-red-600 text-white rounded font-bold hover:bg-red-700 mt-2">Save Load</button>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl p-6 max-w-4xl w-full h-[80vh] flex flex-col shadow-2xl border-t-4 border-emerald-600">
                <div className="flex justify-between items-center mb-2">
                    <h2 className="text-2xl font-black italic text-slate-900">Bulk Import</h2>
                    <button onClick={() => setShowBulkModal(false)}><X size={24} className="text-slate-400 hover:text-slate-600" /></button>
                </div>
                <textarea className="flex-1 w-full border p-4 font-mono text-sm rounded bg-slate-50 focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder={`Paste Excel rows...`} value={bulkData} onChange={(e) => setBulkData(e.target.value)} />
                <button onClick={handleBulkSubmit} className="mt-4 p-3 bg-emerald-600 text-white rounded font-bold hover:bg-emerald-700">Import Loads</button>
            </div>
        </div>
      )}
    </div>
  );
}