from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from celery.result import AsyncResult
from .tasks import process_csv_analysis

class UploadCsvView(APIView):
    def post(self, request, *args, **kwargs):
        csv_file = request.FILES.get('file')
        if not csv_file:
            return Response({"error": "Nenhum arquivo enviado"}, status=status.HTTP_400_BAD_REQUEST)
        if not csv_file.name.endswith('.csv'):
            return Response({"error": "Este não é um arquivo CSV"}, status=status.HTTP_400_BAD_REQUEST)

        file_content_string = csv_file.read().decode('utf-8')
        
        # Disparamos a tarefa e guardamos o resultado (que contém o ID)
        task = process_csv_analysis.delay(file_content_string)
        
        # Retornamos o ID da tarefa para o front-end!
        return Response({"task_id": task.id}, status=status.HTTP_202_ACCEPTED)

# --- NOSSA NOVA API DE CONSULTA ---
class GetResultView(APIView):
    def get(self, request, task_id, *args, **kwargs):
        # Usamos o ID da tarefa para perguntar ao Celery sobre o status dela
        result = AsyncResult(task_id)
        
        response_data = {
            'task_id': task_id,
            'status': result.status,
            'result': None
        }

        if result.successful():
            response_data['result'] = result.get()
            return Response(response_data, status=status.HTTP_200_OK)
        elif result.failed():
            response_data['result'] = str(result.info) # Pega a informação do erro
            return Response(response_data, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        else:
            # Se ainda não terminou, apenas retorna o status (ex: "PENDING")
            return Response(response_data, status=status.HTTP_202_ACCEPTED)