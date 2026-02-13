
export interface RecurringEvent {
  trajeto: string;
  partidaPlanejada: string;
  contagem: number;
  valorMedio: number;
  datas: string[];
  detalhes: { data: string, valor: number, passageiros: number }[];
}

export interface ProcessedData {
  data: string;
  trajeto: string;
  linha: string;
  faixaHoraria: string;
  partidaPlanejada: string;
  partidaReal: string;
  atrasoMinutos: number;
  passageiros: number;
  kmExecutado: number;
  sentido: 'Ida' | 'Volta' | 'Desconhecido';
  ipk: number;
  hasValidIpk: boolean;
}

export interface SuppressedData {
  linha: string;
  data: string;
  partidaPlanejada: string;
  faixaHoraria: string;
  observacao: string;
}

export interface DemandLossImpact {
  linha: string;
  clientesAfetados: number;
  clientesPerdidosEstimados: number;
  frequenciaAtrasos: number;
  viagensSuprimidas: number;
  minutosAtrasoAcumulados: number;
}

export interface LinePerformance {
  linha: string;
  ipkMedio: number;
  totalPassageiros: number;
  totalKm: number;
  evolucao: { data: string, ipk: number }[];
}

export interface DashboardStats {
  ipkGeral: number;
  totalPassageiros: number;
  totalKm: number;
  heatmap: { faixaHoraria: string, totalPassageiros: number, ipkMedio: number }[];
  lowIpkLines: LinePerformance[];
  otifScore: number;
  otifScore5min: number;
  otifScore3min: number;
  viagensAtrasadasIda: ProcessedData[];
  viagensRecorrentesAtraso: RecurringEvent[];
  impactoEvasao: {
    totalClientesAfetados: number,
    totalClientesPerdidos: number,
    totalClientesSuprimidos: number,
    perdaPorLinha: DemandLossImpact[],
    perdaPorFaixa: { faixa: string, clientesPerdidos: number }[]
  };
  raw: ProcessedData[];
  suppressedRaw: SuppressedData[];
}
