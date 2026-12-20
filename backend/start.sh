#!/bin/sh
# Production entrypoint (Render and Docker).
set -e

python manage.py migrate --noinput
python manage.py create_admin

# The public demo restores its sample data every time the service starts.
if [ "$DEMO_MODE" = "True" ]; then
    python manage.py seed_demo --reset
fi

exec gunicorn config.wsgi:application \
    --bind "0.0.0.0:${PORT:-8000}" \
    --workers "${WEB_CONCURRENCY:-2}" \
    --timeout 60
