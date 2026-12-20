import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Create the owner's superuser from ADMIN_USERNAME / ADMIN_PASSWORD, if both are set."

    def handle(self, *args, **options):
        username = os.getenv('ADMIN_USERNAME', '').strip()
        password = os.getenv('ADMIN_PASSWORD', '')
        if not username or not password:
            self.stdout.write('ADMIN_USERNAME/ADMIN_PASSWORD not set; skipping superuser creation.')
            return

        User = get_user_model()
        if User.objects.filter(username=username).exists():
            self.stdout.write(f'Superuser "{username}" already exists.')
            return

        User.objects.create_superuser(
            username=username,
            email=os.getenv('ADMIN_EMAIL', ''),
            password=password,
        )
        self.stdout.write(self.style.SUCCESS(f'Superuser "{username}" created.'))
