# backend/Dockerfile
FROM python:3.11-slim

# No generar .pyc y loguear sin buffer
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Instalar dependencias
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar el código del backend
COPY . .

# Puerto donde expone Django
EXPOSE 8000

# Comando de arranque:
# 1) aplicar migraciones
# 2) levantar el servidor
CMD ["sh", "-c", "python manage.py migrate && python manage.py runserver 0.0.0.0:8000"]
