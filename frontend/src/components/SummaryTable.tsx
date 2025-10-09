import { useMemo } from 'react';
import { translateHeader, formatCellValue} from '../utils';
import type { ColumnDetail } from '../utils';

interface TableProps {
  title: string;
  jsonData: string;
  visibleColumns: Record<string, boolean>;
  columnDetails: ColumnDetail[]; 
}

// O tipo para cada linha de dados da nossa tabela
type TableRow = {
  [key: string]: string | number;
};

export function SummaryTable({ title, jsonData, visibleColumns, columnDetails }: TableProps) {
  // Processa os dados JSON apenas uma vez
  const tableData: TableRow[] = useMemo(() => {
    try {
      return JSON.parse(jsonData);
    } catch {
      return [];
    }
  }, [jsonData]);

  if (!tableData || tableData.length === 0) {
    return null;
  }

  const allHeaders = Object.keys(tableData[0]);
  
  // Filtra os cabeçalhos baseado nos checkboxes do painel de controle
  const visibleHeaders = allHeaders.filter(header => visibleColumns[header]);

  return (
    <div style={{ marginTop: '40px' }}>
      <h3>{title}</h3>
      <table border={1} style={{ borderCollapse: 'collapse', width: '100%', textAlign: 'left' }}>
        <thead>
          <tr>
            {/* Usa a lista de cabeçalhos visíveis para criar os títulos da tabela */}
            {visibleHeaders.map(header => (
              <th key={header} style={{ padding: '8px' }}>
                {translateHeader(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableData.map((row: any, rowIndex: number) => (
            <tr key={rowIndex}>
              {/* Usa a mesma lista para garantir que só as células certas apareçam */}
              {visibleHeaders.map(header => (
                <td key={`${rowIndex}-${header}`} style={{ padding: '8px' }}>
                  {/* AQUI: Usamos nossa função inteligente para formatar e adicionar unidades */}
                  {formatCellValue(row[header], header, columnDetails)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}