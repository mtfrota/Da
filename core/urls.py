from django.urls import path
from .views import UploadCsvView, GetResultView

urlpatterns = [
    path('upload-csv/', UploadCsvView.as_view(), name='upload-csv'),
    path('result/<str:task_id>/', GetResultView.as_view(), name='get-result'),
]