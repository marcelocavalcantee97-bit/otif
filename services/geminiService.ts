
import { GoogleGenAI } from "@google/genai";
import { DashboardStats } from "../types";

export const getOperationalRecommendations = async (stats: DashboardStats): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Atue como um Engenheiro de Planejamento de Transportes Senior. 
    Analise os dados de produtividade, pontualidade e EVASÃO DE DEMANDA.
    
    DADOS ATUAIS:
    - IPK Geral: ${stats.ipkGeral.toFixed(2)}
    - Clientes Impactados por Atraso (>10min): ${stats.impactoEvasao.totalClientesAfetados}
    - Projeção de Clientes Perdidos (Evasão): ${stats.impactoEvasao.totalClientesPerdidos}
    - Impacto Financeiro (Tarifa R$ 5,00): R$ ${(stats.impactoEvasao.totalClientesPerdidos * 5).toFixed(2)}
    - OTIF (Pontualidade): ${stats.otifScore.toFixed(1)}%
    
    LINHAS COM MAIOR EVASÃO:
    ${stats.impactoEvasao.perdaPorLinha.slice(0, 3).map(l => `- Linha ${l.linha}: ${l.clientesPerdidosEstimados} clientes perdidos`).join('\n')}

    Estruture sua resposta com:
    1. Diagnóstico de Eficiência vs Confiança: Como o IPK está sendo afetado pela falta de pontualidade?
    2. Análise da Evasão: Explique o risco financeiro e social de perder ${Math.round(stats.impactoEvasao.totalClientesPerdidos)} clientes por ineficiência, considerando a tarifa de R$ 5,00.
    3. Recomendações Prioritárias: Quais linhas precisam de intervenção imediata para estancar a perda de clientes e receita?
    
    Mantenha tom técnico e profissional. Utilize sempre o termo "Clientes" em vez de passageiros ou pax. Responda em Português.
  `;

  try {
    // Fixed: Using gemini-3-pro-preview for complex reasoning and operational data analysis.
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
    });
    return response.text || "Não foi possível gerar recomendações.";
  } catch (error) {
    return "Erro ao processar recomendações operacionais.";
  }
};
