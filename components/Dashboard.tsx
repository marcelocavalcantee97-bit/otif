
import React, { useState, useEffect, useMemo } from 'react';
import { DashboardStats, LinePerformance } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, Cell, PieChart, Pie, LineChart, Line, LabelList
} from 'recharts';
import { 
  TrendingUp, Users, Map as MapIcon, AlertTriangle, Lightbulb, Clock, 
  Timer, Repeat, ChevronDown, UserX, TrendingDown, Activity, 
  Calendar, Info, MousePointer2, CheckCircle2, ShieldAlert
} from 'lucide-react';
import { getOperationalRecommendations } from '../services/geminiService';

interface Props {
  stats: DashboardStats;
  activeModule: 'overview' | 'otif' | 'impact' | 'suppressed';
}

const StatCard = ({ title, value, subtitle, icon, variant = 'default' }: { 
  title: string, value: string | number, subtitle: string, icon: React.ReactNode, variant?: 'default' | 'warning' | 'danger'
}) => (
  <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col gap-1 transition-all hover:border-emerald-500 hover:shadow-lg hover:-translate-y-1 cursor-default group">
    <div className="flex items-center justify-between">
      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest group-hover:text-emerald-600 transition-colors">{title}</span>
      <div className={`p-2 rounded-xl transition-all group-hover:rotate-6 ${
        variant === 'warning' ? 'bg-amber-50 text-amber-500 group-hover:bg-amber-100' : 
        variant === 'danger' ? 'bg-red-50 text-red-600 group-hover:bg-red-100' : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100'
      }`}>{React.cloneElement(icon as React.ReactElement, { size: 14 })}</div>
    </div>
    <div className="flex flex-col mt-1">
      <span className="text-2xl font-black text-slate-900 tracking-tighter leading-none">{value}</span>
      <span className="text-[9px] text-slate-400 font-bold uppercase truncate mt-1">{subtitle}</span>
    </div>
  </div>
);

const Dashboard: React.FC<Props> = ({ stats, activeModule }) => {
  const [recommendations, setRecommendations] = useState<string>('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [isAiExpanded, setIsAiExpanded] = useState(false);
  const [selectedLine, setSelectedLine] = useState<LinePerformance | null>(null);
  const [expandedDelayId, setExpandedDelayId] = useState<string | null>(null);
  const [otifTolerance, setOtifTolerance] = useState<3 | 5 | 10>(10);

  useEffect(() => {
    const fetchAI = async () => {
      setLoadingAI(true);
      const rec = await getOperationalRecommendations(stats);
      setRecommendations(rec || "Sem recomendações disponíveis.");
      setLoadingAI(false);
    };
    fetchAI();
    if (stats.lowIpkLines.length > 0 && !selectedLine) {
        setSelectedLine(stats.lowIpkLines[0]);
    }
  }, [stats]);

  // Filtro de adiantamentos: Somente atrasos reais (> tolerance) aparecem na lista de ofensores
  const filteredAtrasos = useMemo(() => {
    return stats.viagensRecorrentesAtraso
      .map(v => ({
        ...v,
        detalhes: v.detalhes.filter(d => d.valor > otifTolerance),
        contagemFiltro: v.detalhes.filter(d => d.valor > otifTolerance).length
      }))
      .filter(v => v.contagemFiltro > 0)
      .sort((a,b) => b.contagemFiltro - a.contagemFiltro);
  }, [stats.viagensRecorrentesAtraso, otifTolerance]);

  const ofensoresData = useMemo(() => {
    const map = new Map<string, number>();
    stats.viagensAtrasadasIda.filter(d => d.atrasoMinutos > otifTolerance).forEach(d => {
      const val = d.atrasoMinutos === 999 ? 30 : d.atrasoMinutos;
      map.set(d.linha, (map.get(d.linha) || 0) + val);
    });
    return Array.from(map.entries())
      .map(([linha, minutos]) => ({ linha, minutos }))
      .sort((a,b) => b.minutos - a.minutos)
      .slice(0, 8);
  }, [stats.viagensAtrasadasIda, otifTolerance]);

  const currentOtifScore = otifTolerance === 3 ? stats.otifScore3min : otifTolerance === 5 ? stats.otifScore5min : stats.otifScore;
  const otifChartData = [
    { name: 'Ok/Adiant', value: currentOtifScore, fill: '#10b981' },
    { name: 'Atraso', value: 100 - currentOtifScore, fill: '#f1f5f9' }
  ];

  return (
    <div className="space-y-5 animate-in fade-in zoom-in-95 duration-500 pb-10">
      
      {activeModule === 'otif' && (
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-xl flex items-start gap-4 shadow-sm animate-in slide-in-from-top-2">
           <ShieldAlert className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
           <div>
              <h4 className="text-[10px] font-black text-amber-800 uppercase tracking-widest">Observação Técnica de Auditoria</h4>
              <p className="text-[10px] text-amber-700 font-medium leading-relaxed mt-1">
                As linhas <strong className="font-black">204</strong> e <strong className="font-black">222</strong> foram desconsideradas deste módulo. 
                Detectamos anomalias sistêmicas no registro de telemetria. <strong className="text-emerald-700">Nota: Adiantamentos são considerados conformidade neste score.</strong>
              </p>
           </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {activeModule === 'overview' && (
          <>
            <StatCard title="IPK Rede" value={stats.ipkGeral.toFixed(2)} subtitle="Média de Eficiência" icon={<Activity />} />
            <StatCard title="Produção KM" value={stats.totalKm.toFixed(0)} subtitle="KM Processado" icon={<MapIcon />} />
            <StatCard title="Demanda Total" value={stats.totalPassageiros.toLocaleString()} subtitle="Volume de Clientes" icon={<Users />} />
            <StatCard title="Linhas Críticas" value={stats.lowIpkLines.filter(l => l.ipkMedio < stats.ipkGeral * 0.5).length} subtitle="IPK < 50% da Média" icon={<AlertTriangle />} variant="warning" />
          </>
        )}
        {activeModule === 'otif' && (
          <>
            <StatCard title={`OTIF (${otifTolerance}m)`} value={`${currentOtifScore.toFixed(1)}%`} subtitle="Pontualidade de IDA" icon={<Timer />} variant={currentOtifScore < 80 ? 'danger' : 'default'} />
            <StatCard title="Viagens Atrasadas" value={stats.viagensAtrasadasIda.filter(d => d.atrasoMinutos > otifTolerance).length} subtitle={`Apenas Atrasos Reais`} icon={<Clock />} variant="danger" />
            <StatCard title="Pontos de Falha" value={filteredAtrasos.length} subtitle="Horários Recorrentes" icon={<Repeat />} variant="warning" />
            <StatCard title="Clientes Afetados" value={stats.viagensAtrasadasIda.filter(d => d.atrasoMinutos > otifTolerance).reduce((a,b) => a + b.passageiros, 0).toLocaleString()} subtitle="Impacto por Atraso" icon={<UserX />} variant="danger" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-[460px] relative overflow-hidden group">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-[11px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-2.5">
                {activeModule === 'overview' ? <><TrendingUp className="w-5 h-5 text-emerald-500" /> Eficiência por Faixa (Pax/KM)</> : <><Timer className="w-5 h-5 text-emerald-500" /> Conformidade (Desconsiderando Adiant.)</>}
            </h3>
            {activeModule === 'otif' && (
              <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200 shadow-inner">
                {[3, 5, 10].map(t => (
                  <button 
                    key={t}
                    onClick={() => setOtifTolerance(t as any)}
                    className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${otifTolerance === t ? 'bg-emerald-600 text-white shadow-md scale-105' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {t} MIN
                  </button>
                ))}
              </div>
            )}
          </div>
          
          <div className="flex-1">
            {activeModule === 'overview' ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.heatmap} margin={{ top: 20, right: 20, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIpk" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="faixaHoraria" fontSize={11} fontWeight="900" axisLine={false} tickLine={false} />
                  <YAxis fontSize={11} fontWeight="900" axisLine={false} tickLine={false} />
                  <Tooltip 
                    cursor={{ stroke: '#10b981', strokeWidth: 2, strokeDasharray: '5 5' }}
                    content={({active, payload}) => active && payload ? (
                      <div className="bg-slate-900 text-white p-4 rounded-2xl text-[12px] font-black shadow-2xl border border-white/10 ring-4 ring-emerald-500/10">
                        <p className="text-emerald-400 mb-1.5 flex items-center gap-2"><Clock className="w-3 h-3" /> {payload[0].payload.faixaHoraria}</p>
                        <div className="flex justify-between gap-6">
                           <span>EFICIÊNCIA:</span>
                           <span className="text-emerald-400">{payload[0].value.toFixed(2)} IPK</span>
                        </div>
                        <p className="text-slate-400 text-[9px] mt-2 font-bold uppercase tracking-widest border-t border-white/5 pt-2">Total Pax / KM Executado</p>
                      </div>
                    ) : null} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="ipkMedio" 
                    stroke="#10b981" 
                    strokeWidth={5} 
                    fillOpacity={1} 
                    fill="url(#colorIpk)" 
                    activeDot={{ r: 8, stroke: '#fff', strokeWidth: 3, fill: '#10b981' }}
                  >
                    <LabelList dataKey="ipkMedio" position="top" offset={15} fontSize={10} fontWeight="900" fill="#047857" formatter={(v: number) => v.toFixed(1)} />
                  </Area>
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-10">
                 <div className="relative group cursor-pointer transition-transform hover:scale-105 duration-500">
                    <PieChart width={280} height={280}>
                      <Pie 
                        data={otifChartData} 
                        cx="50%" cy="50%" 
                        innerRadius={95} outerRadius={120} 
                        paddingAngle={8} 
                        dataKey="value" 
                        stroke="none"
                        startAngle={90}
                        endAngle={-270}
                      >
                        {otifChartData.map((e, i) => <Cell key={i} fill={e.fill} className="transition-all duration-700 hover:opacity-80" />)}
                      </Pie>
                    </PieChart>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                       <span className={`text-5xl font-black tracking-tighter leading-none ${currentOtifScore < 80 ? 'text-rose-600' : 'text-slate-900'}`}>{currentOtifScore.toFixed(0)}%</span>
                       <span className="text-[10px] font-black text-slate-400 uppercase mt-3 tracking-[0.2em]">Compliance Score</span>
                    </div>
                 </div>
                 <div className="grid grid-cols-2 gap-4 w-full max-w-md">
                    <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl flex items-center justify-between shadow-sm">
                       <div className="flex items-center gap-3">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          <span className="text-[10px] font-black text-emerald-700 uppercase">Em Conformidade</span>
                       </div>
                       <span className="text-sm font-black text-emerald-700">{currentOtifScore.toFixed(1)}%</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex items-center justify-between shadow-sm">
                       <div className="flex items-center gap-3">
                          <AlertTriangle className="w-4 h-4 text-slate-400" />
                          <span className="text-[10px] font-black text-slate-500 uppercase">Atrasos Meta</span>
                       </div>
                       <span className="text-sm font-black text-slate-800">{(100 - currentOtifScore).toFixed(1)}%</span>
                    </div>
                 </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="bg-slate-900 rounded-3xl border border-slate-800 flex flex-col h-[60%] min-h-[300px] overflow-hidden shadow-2xl relative">
             <div className="p-5 border-b border-white/5 bg-white/5 flex items-center justify-between sticky top-0 z-10 backdrop-blur-md">
                <h3 className="text-[11px] font-black text-white flex items-center gap-3 uppercase tracking-widest">
                    {activeModule === 'overview' ? <><Activity className="w-5 h-5 text-amber-500" /> Ranking de Ociosidade (IPK)</> : <><Repeat className="w-5 h-5 text-amber-500" /> Ofensores de Horário (Atrasos)</>}
                </h3>
                <div className="flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-[8px] font-black text-slate-500 uppercase">Cronológico</span>
                </div>
             </div>
             
             <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2.5">
                {(activeModule === 'overview' ? stats.lowIpkLines : filteredAtrasos).slice(0, 10).map((item: any, i) => {
                  const id = activeModule === 'overview' ? item.linha : `${item.linha}-${item.partidaPlanejada}-${i}`;
                  const isSelected = activeModule === 'overview' ? selectedLine?.linha === item.linha : expandedDelayId === id;
                  
                  return (
                    <button 
                      key={id}
                      onClick={() => activeModule === 'overview' ? setSelectedLine(item) : setExpandedDelayId(isSelected ? null : id)}
                      className={`w-full p-4 rounded-2xl border text-left transition-all duration-500 group relative overflow-hidden ${isSelected ? 'bg-emerald-600 border-emerald-400 shadow-xl scale-[1.02]' : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-emerald-500/40'}`}
                    >
                      <div className="flex justify-between items-center relative z-10">
                        <div className="min-w-0 flex-1 pr-4">
                          <p className="text-[12px] font-black text-white uppercase truncate mb-1.5 tracking-tight group-hover:text-emerald-50">
                            {activeModule === 'overview' ? `LINHA ${item.linha}` : `LINHA ${item.linha} • ${item.partidaPlanejada}`}
                          </p>
                          <div className="flex items-center gap-5 text-white/40 text-[9px] font-black group-hover:text-white/60">
                             <div className="flex items-center gap-2">
                               <TrendingDown className="w-3.5 h-3.5" />
                               {activeModule === 'overview' ? `IPK: ${item.ipkMedio.toFixed(2)}` : `ATRASO MÉDIO: ${item.valorMedio.toFixed(0)} MIN`}
                             </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={`text-[9px] font-black px-3 py-1 rounded-full border shadow-sm transition-colors ${isSelected ? 'bg-white/20 text-white border-white/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 group-hover:bg-emerald-500/20'}`}>
                            {activeModule === 'overview' ? `${item.totalPassageiros.toLocaleString()} PAX` : `${item.contagemFiltro} OCORR.`}
                          </span>
                          <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform duration-500 ${isSelected ? 'rotate-180 text-white' : ''}`} />
                        </div>
                      </div>
                      
                      {isSelected && activeModule === 'otif' && item.detalhes && (
                        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-white/10 pt-4 animate-in slide-in-from-top-3 duration-500">
                           {item.detalhes.map((d: any, idx: number) => (
                             <div key={idx} className="flex justify-between text-[10px] font-black text-white/90 bg-black/40 p-2.5 rounded-xl border border-white/5 shadow-inner">
                               <span className="text-slate-500 uppercase flex items-center gap-2"><Calendar className="w-3 h-3" /> {d.data}</span>
                               <span className={d.valor === 999 ? 'text-rose-400' : 'text-amber-400'}>{d.valor === 999 ? 'SUPRIMIDA' : `+${d.valor} MIN`}</span>
                             </div>
                           ))}
                        </div>
                      )}
                    </button>
                  );
                })}
             </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 h-[40%] min-h-[180px] flex flex-col shadow-sm group hover:shadow-xl transition-all duration-500 relative overflow-hidden">
             <h3 className="text-[11px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-3 mb-6">
                {activeModule === 'overview' ? <><Calendar className="w-5 h-5 text-emerald-500" /> Tendência de Eficiência: L-{selectedLine?.linha}</> : <><AlertTriangle className="w-5 h-5 text-rose-500" /> Ranking de Atraso Acumulado (Minutos)</>}
             </h3>
             <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  {activeModule === 'overview' ? (
                    <LineChart data={selectedLine?.evolucao} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                       <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                       <XAxis dataKey="data" fontSize={10} fontWeight="900" axisLine={false} tickLine={false} />
                       <Tooltip content={({active, payload}) => active && payload ? (
                         <div className="bg-slate-900 text-white p-3 rounded-2xl text-[11px] font-black border border-white/10 shadow-2xl ring-4 ring-emerald-500/5">
                           <p className="text-emerald-400 mb-1">{payload[0].payload.data}</p>
                           <p>{payload[0].value.toFixed(2)} IPK</p>
                         </div>
                       ) : null} />
                       <Line 
                         type="monotone" 
                         dataKey="ipk" 
                         stroke="#10b981" 
                         strokeWidth={5} 
                         dot={{ r: 6, fill: '#fff', stroke: '#10b981', strokeWidth: 3 }} 
                         activeDot={{ r: 9, stroke: '#fff', strokeWidth: 3, fill: '#059669' }} 
                       >
                         <LabelList dataKey="ipk" position="top" offset={15} fontSize={10} fontWeight="900" fill="#059669" formatter={(v: number) => v.toFixed(2)} />
                       </Line>
                    </LineChart>
                  ) : (
                    <BarChart data={ofensoresData} layout="vertical" margin={{ left: 0, right: 40, top: 0, bottom: 0 }}>
                       <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                       <XAxis type="number" hide />
                       <YAxis dataKey="linha" type="category" fontSize={11} fontWeight="900" width={50} axisLine={false} tickLine={false} />
                       <Tooltip cursor={{fill: 'rgba(244, 63, 94, 0.05)'}} />
                       <Bar dataKey="minutos" fill="#f43f5e" radius={[0, 8, 8, 0]} barSize={16}>
                          <LabelList dataKey="minutos" position="right" offset={10} fontSize={10} fontWeight="900" fill="#e11d48" formatter={(v: number) => `${v}m`} />
                       </Bar>
                    </BarChart>
                  )}
                </ResponsiveContainer>
             </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden mt-4 group">
        <button onClick={() => setIsAiExpanded(!isAiExpanded)} className="w-full flex items-center justify-between p-6 hover:bg-white/5 transition-all duration-500">
          <div className="flex items-center gap-5">
             <div className="p-3 bg-emerald-500/20 rounded-2xl group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500"><Lightbulb className="w-6 h-6 text-emerald-400" /></div>
             <div className="text-left">
                <h3 className="text-[14px] font-black text-emerald-400 uppercase leading-none tracking-tight">IA Planner Gemini Pro</h3>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-2 flex items-center gap-2">
                   <Info className="w-4 h-4" /> Diagnóstico de Malha e Evasão de Clientes
                </p>
             </div>
          </div>
          <div className="flex items-center gap-5">
             {loadingAI && <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent animate-spin rounded-full" />}
             <ChevronDown className={`w-6 h-6 text-slate-500 transition-transform duration-700 ${isAiExpanded ? 'rotate-180 text-emerald-400' : ''}`} />
          </div>
        </button>
        {isAiExpanded && (
          <div className="p-8 border-t border-white/5 bg-slate-900/50 animate-in fade-in slide-in-from-top-6 duration-700">
            <div className="text-slate-300 leading-relaxed text-[13px] font-medium whitespace-pre-wrap max-h-[400px] overflow-y-auto custom-scrollbar selection:bg-emerald-500/40">
              {recommendations}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
