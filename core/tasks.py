from celery import shared_task
import pandas as pd
import io

def _analyze_and_clean_columns(df):
    column_details = []
    df_processed = df.copy()
    for col_name in df_processed.columns:
        col_data = df_processed[col_name]
        temp_numeric_col = col_data
        if pd.api.types.is_object_dtype(temp_numeric_col):
            try:
                cleaned_str = temp_numeric_col.str.replace('R\$', '', regex=True).str.strip().str.replace(',', '.', regex=True)
                temp_numeric_col = pd.to_numeric(cleaned_str, errors='coerce')
            except AttributeError:
                pass
        tipo_simplificado = 'Texto'
        unit = None
        if pd.api.types.is_numeric_dtype(temp_numeric_col) and not temp_numeric_col.isnull().all():
            tipo_simplificado = 'Número'
            df_processed[col_name] = temp_numeric_col
            lower_col_name = col_name.lower()
            if 'km' in lower_col_name and 'kml' not in lower_col_name: unit = 'km'
            elif 'kg' in lower_col_name: unit = 'kg'
            elif 'kml' in lower_col_name: unit = 'km/l'
            elif 'min' in lower_col_name: unit = 'min'
        elif pd.api.types.is_object_dtype(col_data):
            try:
                temp_date_col = pd.to_datetime(col_data, errors='coerce', dayfirst=True)
                if not temp_date_col.isnull().all():
                    tipo_simplificado = 'Data'
                    df_processed[col_name] = temp_date_col
            except (ValueError, TypeError):
                pass
        column_details.append({ 'name': col_name, 'type': tipo_simplificado, 'unit': unit })
    return df_processed, column_details

def _recommend_charts(column_details):
    recommended_charts = []
    categorical_cols = [c['name'] for c in column_details if c['type'] == 'Texto']
    numerical_cols = [c['name'] for c in column_details if c['type'] == 'Número']
    date_cols = [c['name'] for c in column_details if c['type'] == 'Data']
    if date_cols and numerical_cols:
        date_col = date_cols[0]
        for num_col in numerical_cols:
            recommended_charts.append({'chart_type': 'line', 'x_axis': date_col, 'y_axis': num_col, 'title': f'Evolução de {num_col.replace("_", " ").title()} por Data'})
    if categorical_cols and numerical_cols:
        text_cols_for_bar = [c for c in categorical_cols if c not in date_cols]
        if text_cols_for_bar:
            cat_col = text_cols_for_bar[0]
            for num_col in numerical_cols:
                recommended_charts.append({'chart_type': 'bar', 'x_axis': cat_col, 'y_axis': num_col, 'title': f'Total de {num_col.replace("_", " ").title()} por {cat_col.replace("_", " ").title()}'})
    return recommended_charts

def _generate_summary_tables(df, column_details):
    summary_tables = []
    categorical_cols = [c['name'] for c in column_details if c['type'] == 'Texto']
    numerical_cols = [c['name'] for c in column_details if c['type'] == 'Número']
    if categorical_cols and numerical_cols:
        main_category = categorical_cols[0]
        aggregations = ['sum', 'mean', 'count', 'min', 'max', 'std']
        summary_df = df.groupby(main_category)[numerical_cols].agg(aggregations).reset_index()
        summary_df.columns = ['_'.join(col).strip() if isinstance(col, tuple) and col[1] else col[0] for col in summary_df.columns.values]
        summary_tables.append({'title': f'Resumo Comparativo por {main_category.replace("_", " ").title()}', 'table_data': summary_df.to_json(orient='records')})
    return summary_tables


# --- A "ORDEM DE SERVIÇO" QUE USA AS FERRAMENTAS ---
@shared_task
def process_csv_analysis(file_content_string):
    print("--- TAREFA CELERY INICIADA: Processando arquivo... ---")
    df = pd.read_csv(io.StringIO(file_content_string), index_col=False)

    df_cleaned, column_details = _analyze_and_clean_columns(df)
    recommended_charts = _recommend_charts(column_details)
    summary_tables = _generate_summary_tables(df_cleaned, column_details)

    # Preparamos o pacote de dados final
    preview_data = df_cleaned.head().to_json(orient='split', date_format='iso')
    response_data = {
        'message': 'Análise autônoma concluída!',
        'column_details': column_details,
        'preview_data': preview_data,
        'recommended_charts': recommended_charts,
        'summary_tables': summary_tables
    }
    
    print("--- TAREFA CELERY CONCLUÍDA ---")
    # Em vez de só printar, agora retornamos o dicionário completo!
    return response_data