

export interface ColumnDetail {
  name: string;
  type: 'Data' | 'Texto' | 'Número';
  unit: string | null;
}

export const translateHeader = (header: string): string => {
  const parts = header.split('_');
  const operation = parts[parts.length - 1];
  
  let translatedOperation = '';
  switch (operation) {
    case 'sum': translatedOperation = 'Total'; break;
    case 'mean': translatedOperation = 'Média'; break;
    case 'count': translatedOperation = 'Nº de Registros'; break;
    case 'min': translatedOperation = 'Mínimo'; break;
    case 'max': translatedOperation = 'Máximo'; break;
    case 'std': translatedOperation = 'Desvio Padrão'; break;
    default:
      return header.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  const columnName = parts.slice(0, -1).join(' ');
  const formattedColumnName = columnName.replace(/\b\w/g, l => l.toUpperCase());
  return `${translatedOperation} ${formattedColumnName}`;
};

export const formatCellValue = (value: any, header: string, columnDetails: ColumnDetail[]): string => {
  if (typeof value !== 'number') {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      const date = new Date(value);
      const userTimezoneOffset = date.getTimezoneOffset() * 60000;
      return new Date(date.getTime() + userTimezoneOffset).toLocaleDateString('pt-BR');
    }
    return String(value);
  }

  let formattedValue: string;
  const lowerHeader = header.toLowerCase();

  if (lowerHeader.includes('preco') || lowerHeader.includes('custo') || lowerHeader.includes('faturamento')) {
    formattedValue = value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  } else if (lowerHeader.includes('count') || Number.isInteger(value)) {
    formattedValue = value.toString();
  } else {
    formattedValue = value.toFixed(2).replace('.', ',');
  }

  const originalColName = header.substring(0, header.lastIndexOf('_')) || header;
  const detail = columnDetails.find(col => col.name === originalColName);

  if (detail && detail.unit) {
    return `${formattedValue} ${detail.unit}`;
  }

  return formattedValue;
};