FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
# shell form so $PORT (injected by most hosts) is honoured at runtime
CMD gunicorn app:app --bind 0.0.0.0:${PORT} --workers 2 --timeout 60
