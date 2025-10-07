from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
import pandas as pd
import io

class UploadCsvView(APIView):
    def post(self, request, *args, **kwargs):
        csv_file = request.FILES.get('file')

        if not csv_file:
            return Response({"error": "Nenhum arquivo enviado"}, status=status.HTTP_400_BAD_REQUEST)

        if not csv_file.name.endswith('.csv'):
            return Response({"error": "Este não é um arquivo CSV"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            df_original = pd.read_csv(io.StringIO(csv_file.read().decode('utf-8')))
            df = df_original.copy()

            column_details = []
            for col_name in df.columns:
                col_data = df[col_name]
                tipo_simplificado = 'Texto'
                if pd.api.types.is_numeric_dtype(col_data):
                    tipo_simplificado = 'Número'
                else:
                    try:
                        temp_col = pd.to_datetime(col_data, errors='coerce', dayfirst=True)
                        if not temp_col.isnull().all():
                            tipo_simplificado = 'Data'
                            df[col_name] = temp_col
                    except (ValueError, TypeError):
                        pass
                
                column_details.append({ 'name': col_name, 'type': tipo_simplificado })

            recommended_charts = []
            categorical_cols = [c['name'] for c in column_details if c['type'] == 'Texto']
            numerical_cols = [c['name'] for c in column_details if c['type'] == 'Número']
            date_cols = [c['name'] for c in column_details if c['type'] == 'Data']

            if date_cols and numerical_cols:
                date_col = date_cols[0]
                for num_col in numerical_cols:
                    recommended_charts.append({
                        'chart_type': 'line', 'x_axis': date_col, 'y_axis': num_col,
                        'title': f'Evolução de {num_col.replace("_", " ").title()} por Data'
                    })

            if categorical_cols and numerical_cols:
                text_cols_for_bar = [c for c in categorical_cols if c not in date_cols]
                if text_cols_for_bar:
                    cat_col = text_cols_for_bar[0]
                    for num_col in numerical_cols:
                        recommended_charts.append({
                            'chart_type': 'bar', 'x_axis': cat_col, 'y_axis': num_col,
                            'title': f'Total de {num_col.replace("_", " ").title()} por {cat_col.replace("_", " ").title()}'
                        })

            summary_tables = []
            if categorical_cols and numerical_cols:
                main_category = categorical_cols[0]
                summary_df = df.groupby(main_category)[numerical_cols].agg(['sum', 'mean', 'count']).reset_index()
                summary_df.columns = ['_'.join(col).strip() if isinstance(col, tuple) and col[1] else col[0] for col in summary_df.columns.values]
                summary_tables.append({
                    'title': f'Resumo Comparativo por {main_category.replace("_", " ").title()}',
                    'table_data': summary_df.to_json(orient='records')
                })

            preview_data = df.head().to_json(orient='split', date_format='iso')
            
            response_data = {
                'message': 'Análise autônoma concluída!',
                'column_details': column_details,
                'preview_data': preview_data,
                'recommended_charts': recommended_charts,
                'summary_tables': summary_tables
            }
            
            return Response(response_data, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({"error": f"Erro ao processar o arquivo: {e}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)