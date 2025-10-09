import os
from celery import Celery

# Define o módulo de configurações do Django que o Celery vai usar
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

# Cria a instância da nossa aplicação Celery
app = Celery('config')

# Carrega todas as variáveis de configuração relacionadas ao Celery do nosso settings.py
app.config_from_object('django.conf:settings', namespace='CELERY')

# Pede ao Celery para descobrir e carregar automaticamente as tarefas
# (ele vai procurar por arquivos tasks.py em nossos apps)
app.autodiscover_tasks()