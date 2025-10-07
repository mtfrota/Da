import { Bar } from 'react-chartjs-2';
import type { ChartData } from 'chart.js';
import { 
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
);

interface ChartProps {
    chartData: ChartData<'bar'>;
    title: string;
};

export function DataChart({ chartData, title }: ChartProps) {
    const options ={
        responsive: true,
        plugins: {
            legend: {
                position: 'top' as const,
            },
            title: {
                display: true,
                text: title,
            },
        },
    };

    return <Bar options={options} data={chartData} />
}