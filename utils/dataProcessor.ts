
import { dsvFormat } from 'd3-dsv';
import { ProcessedData, DashboardStats, RecurringEvent, DemandLossImpact, SuppressedData, LinePerformance } from '../types';

const normalize = (s: string) => s ? s.trim().replace(/['"]/g, '').toUpperCase() : '';

const timeToMinutes = (timeStr: string): number | null => {
  if (!timeStr || timeStr === '--:--' || timeStr === '-' || timeStr === '') return null;
  const match = timeStr.match(/(\d{1,2})[:h](\d{2})/i);
  if (!match) return null;
  return parseInt(match[1]) * 60 + parseInt(match[2]);
};

const getFaixaFromTime = (timeStr: string): string => {
  const match = timeStr.match(/(\d{1,2})[:h]/i);
  return match ? `${match[1].padStart(2, '0')}:00` : '00:00';
};

const extractFromTrajeto = (trajeto: string) => {
  if (!trajeto.startsWith('PRG_')) return { extractedLinha: null, extractedSentido: null };
  const parts = trajeto.split('_');
  if (parts.length < 3) return { extractedLinha: null, extractedSentido: null };
  const line = parts[1];
  const lastPart = parts[parts.length - 1].toUpperCase();
  let sentido: 'Ida' | 'Volta' | 'Desconhecido' = 'Desconhecido';
  if (lastPart.includes('IDA')) sentido = 'Ida';
  else if (lastPart.includes('VOLTA')) sentido = 'Volta';
  return { extractedLinha: line, extractedSentido: sentido };
};

export const parseCSV = (csvString: string): ProcessedData[] => {
  const cleanCsv = csvString.replace(/^\uFEFF/, '').trim();
  const delimiter = cleanCsv.split('\n')[0].includes(';') ? ';' : ',';
  const parser = dsvFormat(delimiter);
  const rows = parser.parse(cleanCsv);

  if (rows.length === 0) return [];

  const headers = rows.columns;
  const findHeader = (possibleNames: string[]) => 
    headers.find(h => possibleNames.some(p => normalize(h) === normalize(p)));

  const hData = findHeader(['DATA']);
  const hLinha = findHeader(['LINHA']);
  const hTrajeto = findHeader(['TRAJETO', 'DESC. TRAJETO', 'NOME TRAJETO']);
  const hSentido = findHeader(['SENTIDO']);
  const hPartidaPl = findHeader(['PARTIDA PLANEJADA', 'PARTIDA PL', 'HORA PL']);
  const hPartidaRe = findHeader(['PARTIDA REAL', 'HORA REALIZADA', 'PARTIDA RE', 'HORA RE']);
  const hPassageiro = findHeader(['PASSAGEIRO', 'PASSAGEIROS', 'PAX', 'CLIENTES', 'USUÁRIO']);
  const hKmExecut = findHeader(['KM EXECUTADO', 'KM EXECUT', 'KM']);
  const hStatusDesc = findHeader(['DESC. STATUS DA VIAGEM', 'STATUS']);

  return rows.map((row) => {
    const parseNum = (val: any) => {
      if (val === undefined || val === null) return 0;
      let s = String(val).trim();
      if (!s || s === '-') return 0;
      s = s.replace(/\./g, '').replace(',', '.');
      const num = parseFloat(s);
      return isNaN(num) ? 0 : num;
    };

    const statusViagem = normalize(String(row[hStatusDesc || ''] || ''));
    const isPlanned = statusViagem.includes('PLAN') || statusViagem.includes('REALIZ') || statusViagem !== '';
    const isRealizada = statusViagem === 'PLAN E REALIZ.' || statusViagem === 'EXTRA' || statusViagem === '1';
    
    const passageiros = parseNum(row[hPassageiro]);
    const km = parseNum(row[hKmExecut]);
    const trajetoStr = String(row[hTrajeto || ''] || '').trim();
    const { extractedLinha, extractedSentido } = extractFromTrajeto(trajetoStr);
    const linha = (row[hLinha || ''] ? String(row[hLinha || '']).trim() : extractedLinha) || 'N/D';
    
    let sentido: 'Ida' | 'Volta' | 'Desconhecido' = extractedSentido || 'Desconhecido';
    if (normalize(String(row[hSentido || ''])) === 'IDA') sentido = 'Ida';
    else if (normalize(String(row[hSentido || ''])) === 'VOLTA') sentido = 'Volta';

    const partidaPlanejada = String(row[hPartidaPl || ''] || '--:--').trim();
    const partidaReal = String(row[hPartidaRe || ''] || '--:--').trim();
    const planMin = timeToMinutes(partidaPlanejada);
    const realMin = timeToMinutes(partidaReal);
    
    let atrasoMinutos = 999; 
    if (planMin !== null && realMin !== null) {
        atrasoMinutos = realMin - planMin;
    }

    return {
      data: String(row[hData || ''] || 'Data N/D').trim(),
      trajeto: trajetoStr,
      linha,
      faixaHoraria: getFaixaFromTime(partidaPlanejada),
      partidaPlanejada,
      partidaReal,
      atrasoMinutos,
      passageiros,
      kmExecutado: km,
      sentido,
      ipk: 0, 
      hasValidIpk: isRealizada && km > 0 && isPlanned
    };
  }).filter(d => d.linha !== 'OUTROS' && d.partidaPlanejada !== '--:--');
};

export const parseSuppressedCSV = (csvString: string): SuppressedData[] => {
  const cleanCsv = csvString.replace(/^\uFEFF/, '').trim();
  const delimiter = cleanCsv.split('\n')[0].includes(';') ? ';' : ',';
  const parser = dsvFormat(delimiter);
  const rows = parser.parse(cleanCsv);

  if (rows.length === 0) return [];

  const headers = rows.columns;
  const findHeader = (possibleNames: string[]) => 
    headers.find(h => possibleNames.some(p => normalize(h) === normalize(p)));

  const hData = findHeader(['DATA']);
  const hLinha = findHeader(['LINHA']);
  const hPartidaPl = findHeader(['PARTIDA PLANEJADA', 'PARTIDA PL', 'HORA PL']);
  const hObs = findHeader(['OBSERVACAO', 'OBSERVAÇÃO', 'DESCRIÇÃO', 'MOTIVO']);

  return rows.map((row) => {
    const partidaPlanejada = String(row[hPartidaPl || ''] || '--:--').trim();
    return {
      linha: String(row[hLinha || ''] || 'N/D').trim(),
      data: String(row[hData || ''] || 'Data N/D').trim(),
      partidaPlanejada,
      faixaHoraria: getFaixaFromTime(partidaPlanejada),
      observacao: String(row[hObs || ''] || '').trim(),
    };
  }).filter(d => d.partidaPlanejada !== '--:--');
};

const sortDatesChronological = (a: string, b: string) => {
  const parse = (s: string) => {
    const parts = s.split('/');
    if (parts.length === 3) return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime();
    return new Date(s).getTime();
  };
  return parse(a) - parse(b);
};

export const calculateStats = (data: ProcessedData[], suprimidas: SuppressedData[] = []): DashboardStats => {
  const EXCLUDED_LINES_OTIF = ['204', '222'];
  
  const validIpkData = data.filter(d => d.hasValidIpk);
  const totalPassageiros = validIpkData.reduce((sum, d) => sum + d.passageiros, 0);
  const totalKm = validIpkData.reduce((sum, d) => sum + d.kmExecutado, 0);
  const ipkGeral = totalKm > 0 ? totalPassageiros / totalKm : 0;

  const linesMap = new Map<string, LinePerformance>();
  validIpkData.forEach(d => {
    if (!linesMap.has(d.linha)) {
      linesMap.set(d.linha, { linha: d.linha, ipkMedio: 0, totalPassageiros: 0, totalKm: 0, evolucao: [] });
    }
    const l = linesMap.get(d.linha)!;
    l.totalPassageiros += d.passageiros;
    l.totalKm += d.kmExecutado;
  });

  const lowIpkLines = Array.from(linesMap.values()).map(l => {
    l.ipkMedio = l.totalKm > 0 ? l.totalPassageiros / l.totalKm : 0;
    const evolMap = new Map<string, { p: number, k: number }>();
    validIpkData.filter(d => d.linha === l.linha).forEach(d => {
      const curr = evolMap.get(d.data) || { p: 0, k: 0 };
      evolMap.set(d.data, { p: curr.p + d.passageiros, k: curr.k + d.kmExecutado });
    });
    l.evolucao = Array.from(evolMap.entries()).map(([data, v]) => ({ 
      data, ipk: v.k > 0 ? v.p / v.k : 0 
    })).sort((a,b) => sortDatesChronological(a.data, b.data));
    return l;
  }).sort((a,b) => a.ipkMedio - b.ipkMedio);

  // OTIF CORRIGIDO (Adiantamentos desconsiderados como falha -> Sucesso se atraso <= tol)
  const idaPlanned = data.filter(d => d.sentido === 'Ida');
  const idaPlannedClean = idaPlanned.filter(d => !EXCLUDED_LINES_OTIF.includes(d.linha));
  const totalIda = idaPlannedClean.length || 1;
  
  const otif3 = (idaPlannedClean.filter(d => d.partidaReal !== '--:--' && d.atrasoMinutos <= 3).length / totalIda) * 100;
  const otif5 = (idaPlannedClean.filter(d => d.partidaReal !== '--:--' && d.atrasoMinutos <= 5).length / totalIda) * 100;
  const otif10 = (idaPlannedClean.filter(d => d.partidaReal !== '--:--' && d.atrasoMinutos <= 10).length / totalIda) * 100;

  const heatmapMap = new Map<string, { p: number, k: number }>();
  validIpkData.forEach(d => {
    const hour = d.faixaHoraria;
    const curr = heatmapMap.get(hour) || { p: 0, k: 0 };
    heatmapMap.set(hour, { p: curr.p + d.passageiros, k: curr.k + d.kmExecutado });
  });

  const heatmap = Array.from(heatmapMap.entries()).map(([faixaHoraria, v]) => ({
    faixaHoraria,
    totalPassageiros: v.p,
    ipkMedio: v.k > 0 ? v.p / v.k : 0
  })).sort((a,b) => a.faixaHoraria.localeCompare(b.faixaHoraria));

  const recurrenceAtraso = new Map<string, any>();
  idaPlannedClean.forEach(d => {
    // Para análise de recorrência, focamos apenas em atrasos (> 3)
    const delay = d.atrasoMinutos === 999 ? 30 : d.atrasoMinutos;
    if (delay > 3) {
        const key = `${d.linha}|${d.partidaPlanejada}`;
        const curr = recurrenceAtraso.get(key) || { trajeto: d.trajeto, linha: d.linha, partidaPlanejada: d.partidaPlanejada, contagem: 0, totalDelay: 0, detalhes: [] };
        curr.contagem++;
        curr.totalDelay += delay;
        curr.detalhes.push({ data: d.data, valor: delay, passageiros: d.passageiros });
        recurrenceAtraso.set(key, curr);
    }
  });

  // Ordenar detalhes de recorrência cronologicamente
  const finalRecurrences = Array.from(recurrenceAtraso.values()).map(v => {
    v.detalhes.sort((a: any, b: any) => sortDatesChronological(a.data, b.data));
    return { ...v, valorMedio: v.totalDelay / v.contagem };
  }).sort((a,b) => b.contagem - a.contagem);

  const lossByLine = new Map<string, any>();
  idaPlannedClean.filter(d => d.atrasoMinutos > 10 || d.atrasoMinutos === 999).forEach(d => {
    const curr = lossByLine.get(d.linha) || { linha: d.linha, minutosAtrasoAcumulados: 0, clientesAfetados: 0, clientesPerdidosEstimados: 0, frequenciaAtrasos: 0, viagensSuprimidas: 0 };
    curr.minutosAtrasoAcumulados += (d.atrasoMinutos === 999 ? 30 : d.atrasoMinutos);
    curr.clientesAfetados += d.passageiros;
    curr.frequenciaAtrasos++;
    if (d.atrasoMinutos === 999) curr.viagensSuprimidas++;
    curr.clientesPerdidosEstimados += Math.round(d.passageiros * 0.15);
    lossByLine.set(d.linha, curr);
  });

  const totalClientesPerdidos = Array.from(lossByLine.values()).reduce((sum, curr) => sum + curr.clientesPerdidosEstimados, 0);

  return {
    ipkGeral, totalPassageiros, totalKm, heatmap, lowIpkLines,
    otifScore: otif10, otifScore5min: otif5, otifScore3min: otif3,
    viagensAtrasadasIda: idaPlannedClean,
    viagensRecorrentesAtraso: finalRecurrences,
    impactoEvasao: {
      totalClientesAfetados: idaPlannedClean.filter(d => d.atrasoMinutos > 10).reduce((a,b) => a + b.passageiros, 0),
      totalClientesPerdidos: totalClientesPerdidos, 
      totalClientesSuprimidos: suprimidas.length,
      perdaPorLinha: Array.from(lossByLine.values()).sort((a,b) => b.clientesPerdidosEstimados - a.clientesPerdidosEstimados),
      perdaPorFaixa: []
    },
    raw: data, suppressedRaw: suprimidas
  };
};
