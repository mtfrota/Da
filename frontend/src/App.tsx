import { useState, useEffect, useMemo } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import './App.css';
import { DataChart } from './components/DataChart';
import { SummaryTable } from './components/SummaryTable';
import { translateHeader } from './utils';

// --- Interfaces ---
interface ColumnDetail { name: string; type: 'Data' | 'Texto' | 'Número'; unit: string | null; }
interface RecommendedChart { chart_type: 'bar' | 'line'; x_axis: string; y_axis: string; title: string; }
interface PreviewData { columns: string[]; data: (string | number)[][]; }
type FilterOptions = Record<string, string[]>;
type ActiveFilters = Record<string, Record<string, boolean>>;

function capitalizeFirstLetter(string: string) { return string.charAt(0).toUpperCase() + string.slice(1); }

function App() {
  // --- Estados ---
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [columnDetails, setColumnDetails] = useState<ColumnDetail[]>([]);
  const [rawPreviewData, setRawPreviewData] = useState<PreviewData | null>(null);
  const [recommendedCharts, setRecommendedCharts] = useState<RecommendedChart[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});
  const [taskId, setTaskId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({});
  const [activeFilters, setActiveFilters] = useState<ActiveFilters>({});

  // useEffect para buscar os resultados da análise
  useEffect(() => {
    if (!taskId || !isLoading) return;
    const intervalId = setInterval(() => {
      fetch(`http://127.0.0.1:8000/api/result/${taskId}/`)
        .then(response => response.json())
        .then(data => {
          if (data.status === 'SUCCESS') {
            clearInterval(intervalId);
            setIsLoading(false);
            setError(null);
            
            const result = data.result;
            const parsedPreviewData: PreviewData = JSON.parse(result.preview_data);

            setColumnDetails(result.column_details);
            setRawPreviewData(parsedPreviewData);
            setRecommendedCharts(result.recommended_charts);

            if (result.summary_tables && result.summary_tables.length > 0) {
              try {
                const firstTableData = JSON.parse(result.summary_tables[0].table_data);
                if (firstTableData.length > 0) {
                  const allColumns = Object.keys(firstTableData[0]);
                  const initialVisibility: Record<string, boolean> = {};
                  allColumns.forEach(col => { initialVisibility[col] = true; });
                  setVisibleColumns(initialVisibility);
                }
              } catch {}
            }

            const newFilterOptions: FilterOptions = {};
            const newActiveFilters: ActiveFilters = {};
            const textColumns = result.column_details.filter((c: ColumnDetail) => c.type === 'Texto');
            textColumns.forEach((col: ColumnDetail) => {
              const colIndex = parsedPreviewData.columns.indexOf(col.name);
              if (colIndex > -1) {
                const uniqueValues = Array.from(new Set(parsedPreviewData.data.map(row => String(row[colIndex])))).sort();
                newFilterOptions[col.name] = uniqueValues;
                newActiveFilters[col.name] = {};
                uniqueValues.forEach(val => { newActiveFilters[col.name][val] = true; });
              }
            });
            setFilterOptions(newFilterOptions);
            setActiveFilters(newActiveFilters);
          } else if (data.status === 'FAILURE') {
            clearInterval(intervalId); setIsLoading(false); setError("Ocorreu um erro na análise.");
          }
        })
        .catch(() => { clearInterval(intervalId); setIsLoading(false); setError("Erro de conexão ao buscar resultado."); });
    }, 3000);
    return () => clearInterval(intervalId);
  }, [taskId, isLoading]);

  // --- Lógica de Filtragem ---
  const filteredPreviewData = useMemo(() => {
    if (!rawPreviewData) return null;
    if (Object.keys(activeFilters).length === 0) return rawPreviewData;
    const filteredData = rawPreviewData.data.filter(row => {
      return Object.entries(activeFilters).every(([columnName, valueMap]) => {
        const colIndex = rawPreviewData.columns.indexOf(columnName);
        if (colIndex === -1) return true;
        const cellValue = String(row[colIndex]);
        return valueMap[cellValue] ?? true;
      });
    });
    return { ...rawPreviewData, data: filteredData };
  }, [rawPreviewData, activeFilters]);

  // --- Lógica da Tabela de Resumo Dinâmica ---
  const dynamicSummaryData = useMemo(() => {
    if (!filteredPreviewData || !columnDetails.length || filteredPreviewData.data.length === 0) return null;
    const textCols = columnDetails.filter(c => c.type === 'Texto').map(c => c.name);
    const numCols = columnDetails.filter(c => c.type === 'Número').map(c => c.name);
    if (textCols.length === 0 || numCols.length === 0) return null;
    
    const mainCategory = textCols[0];
    const categoryIndex = filteredPreviewData.columns.indexOf(mainCategory);
    if(categoryIndex === -1) return null;

    const groupedData = filteredPreviewData.data.reduce((acc, row) => {
      const groupName = String(row[categoryIndex]);
      if (!acc[groupName]) acc[groupName] = [];
      acc[groupName].push(row);
      return acc;
    }, {} as Record<string, (string | number)[][]>);

    const summaryResult = Object.entries(groupedData).map(([groupName, rows]) => {
      const rowResult: any = { [mainCategory]: groupName };
      numCols.forEach(numCol => {
        const numColIndex = filteredPreviewData.columns.indexOf(numCol);
        if(numColIndex === -1) return;
        const values = rows.map(r => Number(r[numColIndex])).filter(n => !isNaN(n));
        if (values.length > 0) {
          const sum = values.reduce((s, v) => s + v, 0);
          const mean = sum / values.length;
          rowResult[`${numCol}_sum`] = sum;
          rowResult[`${numCol}_mean`] = mean;
          rowResult[`${numCol}_count`] = values.length;
          rowResult[`${numCol}_min`] = Math.min(...values);
          rowResult[`${numCol}_max`] = Math.max(...values);
          const std = Math.sqrt(values.map(x => Math.pow(x - mean, 2)).reduce((a, b) => a + b, 0) / (values.length));
          rowResult[`${numCol}_std`] = values.length > 1 ? std : 0;
        }
      });
      return rowResult;
    });
    return { title: `Resumo Comparativo por ${translateHeader(mainCategory)}`, table_data: JSON.stringify(summaryResult) };
  }, [filteredPreviewData, columnDetails]);

  // --- Funções de Evento (Handlers) ---
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedFile(event.target.files ? event.target.files[0] : null);
    setRawPreviewData(null); setVisibleColumns({}); setTaskId(null); setIsLoading(false); setError(null);
    setFilterOptions({}); setActiveFilters({}); setColumnDetails([]); setRecommendedCharts([]);
  };

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile) { return alert("Por favor, selecione um arquivo primeiro."); }
    handleFileChange({ target: { files: [selectedFile] } } as any);
    setIsLoading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    try {
      const response = await fetch('http://127.0.0.1:8000/api/upload-csv/', { method: 'POST', body: formData });
      if (response.ok) { const result = await response.json(); setTaskId(result.task_id); } 
      else { setIsLoading(false); setError("Erro ao enviar o arquivo para o servidor."); }
    } catch (error) { setIsLoading(false); setError("Erro de conexão com o servidor."); }
  };
  
  const handleColumnVisibilityChange = (columnName: string) => { setVisibleColumns(prev => ({ ...prev, [columnName]: !prev[columnName] })); };
  
  const handleFilterChange = (columnName: string, value: string) => {
    setActiveFilters(prev => ({ ...prev, [columnName]: { ...prev[columnName], [value]: !prev[columnName][value] }}));
  };

  const allColumnNames = useMemo(() => {
    if (dynamicSummaryData) { try { const d = JSON.parse(dynamicSummaryData.table_data); if (d.length > 0) return Object.keys(d[0]); } catch {} }
    return [];
  }, [dynamicSummaryData]);

  return (
    <div style={{ padding: '20px' }}>
      <h1>DataView Interativo</h1>
      <p>Faça o upload de um arquivo .csv e a inteligência artificial fará o resto.</p>
      
      <form onSubmit={handleUpload}>
        <input type="file" accept=".csv" onChange={handleFileChange} />
        <button type="submit" disabled={isLoading}>{isLoading ? 'Processando...' : 'Analisar e Visualizar'}</button>
      </form>

      {isLoading && <div style={{marginTop: '20px', fontWeight: 'bold'}}>Analisando dados... Por favor, aguarde.</div>}
      {error && <div style={{marginTop: '20px', color: 'red'}}>Erro: {error}</div>}
      
      {!isLoading && rawPreviewData && (
        <div>
          <div style={{ marginTop: '20px', border: '1px solid #ccc', padding: '10px' }}>
            <h4>Filtros Dinâmicos</h4>
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              {Object.entries(filterOptions).map(([columnName, values]) => (
                <div key={columnName}>
                  <strong>{translateHeader(columnName)}:</strong>
                  {values.map(value => (
                    <div key={value}>
                      <label><input type="checkbox" checked={activeFilters[columnName]?.[value] ?? false} onChange={() => handleFilterChange(columnName, value)} /> {value} </label>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {allColumnNames.length > 0 && (
            <div style={{ marginTop: '20px', border: '1px solid #ccc', padding: '10px' }}>
              <h4>Controle de Colunas da Tabela</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
                {allColumnNames.map(colName => (
                  <label key={colName}>
                    <input type="checkbox" checked={visibleColumns[colName] || false} onChange={() => handleColumnVisibilityChange(colName)} />
                    {translateHeader(colName)}
                  </label>
                ))}
              </div>
            </div>
          )}

          {dynamicSummaryData && (
            <div style={{ marginTop: '30px' }}>
              <SummaryTable title={dynamicSummaryData.title} jsonData={dynamicSummaryData.table_data} visibleColumns={visibleColumns} columnDetails={columnDetails}/>
            </div>
          )}
          
          {recommendedCharts.length > 0 && filteredPreviewData && (
            <div style={{ marginTop: '30px' }}>
              {recommendedCharts.map((chartInfo, index) => {
                const xIndex = filteredPreviewData.columns.indexOf(chartInfo.x_axis);
                const yIndex = filteredPreviewData.columns.indexOf(chartInfo.y_axis);
                if(xIndex === -1 || yIndex === -1 || filteredPreviewData.data.length === 0) return null;
                const labels = filteredPreviewData.data.map(row => String(row[xIndex]));
                const data = filteredPreviewData.data.map(row => Number(row[yIndex]));
                const chartData = {
                  labels,
                  datasets: [{ label: capitalizeFirstLetter(chartInfo.y_axis.replace("_", " ")), data, backgroundColor: 'rgba(53, 162, 235, 0.5)' }],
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
      )}
    </div>
  );
}

export default App;