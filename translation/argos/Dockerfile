FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/argos-data ARGOS_DEVICE_TYPE=cpu ARGOS_CHUNK_TYPE=MINISBD
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
COPY install-models.sh .
RUN chmod +x install-models.sh
EXPOSE 5001
CMD ["./install-models.sh"]
