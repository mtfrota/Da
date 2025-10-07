import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import './App.css';
import { DataChart } from './components/DataChart';
import { SummaryTable } from './components/SumaryTable'; 

// --- Nossas "Plantas" (Interfaces) ---
interface RecommendedChart {
  chart_type: 'bar' | 'line';
  x_axis: string;
  y_axis: string;
  title: string;
}

interface PreviewData {
  columns: string[];
  data: (string | number)[][];
}

// <<< IMPLANTE 1: Nova "planta" para os dados da tabela de resumo >>>
interface SummaryTableData {
  title: string;
  table_data: string;
}

function capitalizeFirstLetter(string: string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

function App() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [recommendedCharts, setRecommendedCharts] = useState<RecommendedChart[]>([]);
  
  // <<< IMPLANTE 2: Novo "depósito" (estado) para as tabelas de resumo >>>
  const [summaryTables, setSummaryTables] = useState<SummaryTableData[]>([]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPreviewData(null);
    setRecommendedCharts([]);
    setSummaryTables([]); // Limpamos as tabelas antigas também
    if (event.target.files) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile) { return alert("Por favor, selecione um arquivo primeiro."); }
    
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/upload-csv/', {
        method: 'POST', body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        alert('Análise autônoma concluída!');
        
        setPreviewData(JSON.parse(result.preview_data));
        setRecommendedCharts(result.recommended_charts);
        
        // <<< IMPLANTE 3: Guardamos os dados da tabela no nosso novo depósito >>>
        setSummaryTables(result.summary_tables);

      } else { alert('Ocorreu um erro ao analisar o arquivo.'); }
    } catch (error) { alert('Erro de conexão.'); }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>DataView</h1>
      <p>Faça o upload de um arquivo .csv e a inteligência artificial fará o resto.</p>
      
      <form onSubmit={handleUpload}>
        <input type="file" accept=".csv" onChange={handleFileChange} />
        <button type="submit">Analisar e Visualizar</button>
      </form>

      {/* <<< IMPLANTE 4: Novo bloco para renderizar as tabelas de resumo >>> */}
      {summaryTables.length > 0 && (
        <div style={{ marginTop: '30px' }}>
          {summaryTables.map((table, index) => (
            <SummaryTable key={index} title={table.title} jsonData={table.table_data} />
          ))}
        </div>
      )}

      {/* --- O PELOTÃO DE EXECUÇÃO (Gráficos) --- */}
      {recommendedCharts.length > 0 && previewData && (
        <div style={{ marginTop: '30px' }}>
          {recommendedCharts.map((chartInfo, index) => {
            const xIndex = previewData.columns.indexOf(chartInfo.x_axis);
            const yIndex = previewData.columns.indexOf(chartInfo.y_axis);
            const labels = previewData.data.map(row => String(row[xIndex]));
            const data = previewData.data.map(row => Number(row[yIndex]));
            const chartData = {
              labels,
              datasets: [{
                label: capitalizeFirstLetter(chartInfo.y_axis.replace("_", " ")),
                data,
                backgroundColor: 'rgba(53, 162, 235, 0.5)',
              }],
            };
            return (
              <div key={index} style={{ marginTop: '20px', maxWidth: '800px' }}>
                <DataChart chartData={chartData} title={chartInfo.title} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default App;