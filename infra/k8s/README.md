# Kubernetes Deployment Path

AirSense India is designed for horizontal scaling:
1. **Stateless API (`airsense-backend`)**: Deploy behind a Kubernetes `Ingress` with a `HorizontalPodAutoscaler` scaling on CPU/request latency.
2. **Worker Pool (`airsense-worker`)**: Separate Celery worker `Deployment` + Celery Beat `Deployment` (or K8s `CronJob`s for scheduled ingestion and retraining).
3. **Managed Data Tier**: Cloud SQL / RDS PostgreSQL 16 with PostGIS enabled, plus managed Redis (Memorystore / ElastiCache).
4. **Frontend (`airsense-frontend`)**: Next.js standalone container behind CDN/Ingress.
