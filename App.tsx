
import React, { useState, useMemo } from 'react';
import { parseCSV, parseSuppressedCSV, calculateStats } from './utils/dataProcessor';
import { DashboardStats, ProcessedData, SuppressedData } from './types';
import Dashboard from './components/Dashboard';
import { 
  FileUp, Loader2, AlertCircle, Calendar, LayoutDashboard, 
  Database, MapPin, XOctagon, Timer, TrendingDown, ClipboardList, Info
} from 'lucide-react';

type Module = 'overview' | 'otif' | 'impact' | 'suppressed';

const App: React.FC = () => {
  const [activeModule, setActiveModule] = useState<Module>('overview');
  const [rawData, setRawData] = useState<ProcessedData[] | null>(null);
  const [suppressedRawData, setSuppressedRawData] = useState<SuppressedData[] | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [selectedLinha, setSelectedLinha] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableDates = useMemo(() => {
    if (!rawData) return [];
    const dates = Array.from(new Set(rawData.map(d => d.data))) as string[];
    return dates.sort((a, b) => a.localeCompare(b));
  }, [rawData]);

  const availableLines = useMemo(() => {
    if (!rawData) return [];
    const lines = Array.from(new Set(rawData.map(d => d.linha))) as string[];
    return lines.sort((a, b) => a.localeCompare(b));
  }, [rawData]);

  const stats = useMemo(() => {
    if (!rawData) return null;
    let data = rawData;
    let suprimidas = suppressedRawData || [];
    
    if (selectedDate !== 'all') {
      data = data.filter(d => d.data === selectedDate);
      suprimidas = suprimidas.filter(s => s.data === selectedDate);
    }
    if (selectedLinha !== 'all') {
      data = data.filter(d => d.linha === selectedLinha);
      suprimidas = suprimidas.filter(s => s.linha === selectedLinha);
    }
    return calculateStats(data, suprimidas);
  }, [rawData, suppressedRawData, selectedDate, selectedLinha]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>, isSuppression = false) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (isSuppression) {
          setSuppressedRawData(parseSuppressedCSV(content));
        } else {
          setRawData(parseCSV(content));
          setSelectedDate('all');
          setSelectedLinha('all');
        }
      } catch (err: any) {
        setError(`Erro: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
  };

  const navItems = [
    { id: 'overview' as Module, label: 'Eficiência', icon: LayoutDashboard },
    { id: 'otif' as Module, label: 'Controle OTIF', icon: Timer },
    { id: 'impact' as Module, label: 'Evasão', icon: TrendingDown },
    { id: 'suppressed' as Module, label: 'Supressões', icon: XOctagon },
  ];

  const activeNavItem = navItems.find(n => n.id === activeModule);
  const ActiveIcon = activeNavItem?.icon;

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden font-sans text-slate-900">
      {/* SIDEBAR COMPACTA - WIDTH REDUZIDA PARA 56 */}
      <aside className="w-56 bg-slate-900 text-white flex flex-col shadow-xl z-20 border-r border-slate-800">
        <div className="p-4 border-b border-slate-800 flex flex-col gap-1">
          <div className="text-base font-black italic tracking-tighter text-emerald-400 flex items-center gap-2">
            <div className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center text-slate-900">V</div>
            VIA VERDE
          </div>
          <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest">Analytics Pro</span>
        </div>

        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveModule(item.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-black transition-all group ${
                activeModule === item.id 
                  ? 'bg-emerald-600 text-white' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <item.icon className={`w-3.5 h-3.5 ${activeModule === item.id ? 'text-white' : 'text-slate-500'}`} />
              {item.label.toUpperCase()}
            </button>
          ))}
          
          <div className="pt-4 px-2">
            <h2 className="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-2">Importar</h2>
            <div className="space-y-1">
              <label className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 px-3 py-2 rounded-lg cursor-pointer font-black text-[9px] border border-slate-700">
                <FileUp className="w-3 h-3" />
                <span>OPERAÇÃO</span>
                <input type="file" accept=".csv" onChange={e => handleFileUpload(e)} className="hidden" />
              </label>
              <label className="flex items-center gap-2 bg-slate-800/50 hover:bg-slate-700 text-slate-400 px-3 py-2 rounded-lg cursor-pointer font-black text-[9px] border border-slate-700">
                <XOctagon className="w-3 h-3" />
                <span>SUPRESSÃO</span>
                <input type="file" accept=".csv" onChange={e => handleFileUpload(e, true)} className="hidden" />
              </label>
            </div>
          </div>
        </nav>

        <footer className="p-3 border-t border-slate-800">
           <div className="bg-slate-800/50 p-2 rounded-lg border border-slate-700/50">
              <p className="text-[8px] text-emerald-500 font-bold">TransPlan v4.0</p>
           </div>
        </footer>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 overflow-hidden flex flex-col relative">
        <header className="h-12 bg-white border-b border-slate-200 flex items-center justify-between px-5 sticky top-0 z-10 shadow-sm">
          <div className="flex items-center gap-3">
             {ActiveIcon && <ActiveIcon className="w-3.5 h-3.5 text-slate-500" />}
             <h1 className="text-sm font-black text-slate-800 tracking-tight uppercase">{activeNavItem?.label}</h1>
          </div>

          <div className="flex items-center gap-2">
             {rawData && (
               <div className="flex items-center bg-slate-50 rounded-lg border border-slate-200 divide-x divide-slate-200">
                  <div className="flex items-center px-2 py-1 gap-1.5">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <select value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="bg-transparent text-[9px] font-black outline-none">
                      <option value="all">DATAS: TODAS</option>
                      {availableDates.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center px-2 py-1 gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <select value={selectedLinha} onChange={e => setSelectedLinha(e.target.value)} className="bg-transparent text-[9px] font-black outline-none">
                      <option value="all">LINHAS: TODAS</option>
                      {availableLines.map(l => <option key={l} value={l}>L {l}</option>)}
                    </select>
                  </div>
               </div>
             )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg flex items-center gap-2 text-red-800">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <p className="text-[10px] font-black uppercase">{error}</p>
            </div>
          )}

          {!rawData && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 bg-slate-200 text-slate-400 rounded-xl flex items-center justify-center mb-3">
                <Database className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-black text-slate-800 mb-1 uppercase tracking-tight">Base Operacional</h2>
              <p className="text-slate-400 text-[10px] font-medium uppercase tracking-widest">Aguardando Importação CSV</p>
            </div>
          )}

          {loading && (
            <div className="h-full flex flex-col items-center justify-center">
              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            </div>
          )}

          {rawData && stats && (
            <div className="max-w-[1600px] mx-auto animate-in fade-in duration-300">
               <Dashboard stats={stats} activeModule={activeModule} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
