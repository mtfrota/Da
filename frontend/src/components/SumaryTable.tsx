// Arquivo: src/components/SummaryTable.tsx

import { useMemo } from 'react';

interface TableProps {
  title: string;
  jsonData: string;
}

type TableRow = {
  [key: string]: string | number;
};

// --- NOVA FUNÇÃO: O TRADUTOR ---
// Esta função pega um cabeçalho técnico (ex: 'faturamento_bruto_sum')
// e o transforma em algo legível (ex: 'Soma de Faturamento Bruto')
const translateHeader = (header: string): string => {
  const parts = header.split('_');
  const operation = parts[parts.length - 1]; // Pega a última parte (sum, mean, count)
  
  let translatedOperation = '';
  switch (operation) {
    case 'sum':
      translatedOperation = 'Total';
      break;
    case 'mean':
      translatedOperation = 'Média';
      break;
    case 'count':
      translatedOperation = 'Nº de Registros';
      break;
    default:
      // Se não for uma operação, é a coluna de categoria (ex: 'periodo_dia')
      return header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  // Pega o nome da coluna original (tudo, menos a última parte)
  const columnName = parts.slice(0, -1).join(' ');
  const formattedColumnName = columnName.replace(/\b\w/g, l => l.toUpperCase());

  return `${translatedOperation} ${formattedColumnName}`;
};


export function SummaryTable({ title, jsonData }: TableProps) {
  const tableData: TableRow[] = useMemo(() => JSON.parse(jsonData), [jsonData]);

  if (!tableData || tableData.length === 0) {
    return null;
  }

  const headers = Object.keys(tableData[0]);

  return (
    <div style={{ marginTop: '40px' }}>
      <h3>{title}</h3>
      <table border={1} style={{ borderCollapse: 'collapse', width: '100%', textAlign: 'left' }}>
        <thead>
          <tr>
            {headers.map(header => (
              <th key={header} style={{ padding: '8px' }}>
                {/* Usamos nossa nova função tradutora aqui! */}
                {translateHeader(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableData.map((row: any, rowIndex: number) => (
            <tr key={rowIndex}>
              {headers.map(header => (
                <td key={`${rowIndex}-${header}`} style={{ padding: '8px' }}>
                  {typeof row[header] === 'number' ? (row[header] as number).toFixed(2) : row[header]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}