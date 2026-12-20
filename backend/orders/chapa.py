import logging
import uuid

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class Chapa:
    """Thin client for the Chapa payment gateway (https://developer.chapa.co)."""

    INITIALIZE_URL = "https://api.chapa.co/v1/transaction/initialize"
    VERIFY_URL = "https://api.chapa.co/v1/transaction/verify/"
    TIMEOUT_SECONDS = 10

    @staticmethod
    def is_configured():
        return bool(getattr(settings, 'CHAPA_SECRET_KEY', ''))

    @staticmethod
    def _headers():
        return {
            'Authorization': f'Bearer {settings.CHAPA_SECRET_KEY}',
            'Content-Type': 'application/json',
        }

    @classmethod
    def initialize_payment(cls, order):
        """Start a hosted checkout and return its URL, or None if it can't be started."""
        if not cls.is_configured():
            logger.info("Chapa is not configured; order %s stays pay-at-counter.", order.id)
            return None

        if not order.transaction_reference:
            order.transaction_reference = f"order-{order.id}-{uuid.uuid4().hex[:8]}"
            order.save(update_fields=['transaction_reference'])

        payload = {
            'amount': str(order.total_price),
            'currency': 'ETB',
            'first_name': 'Customer',
            'last_name': f'Table {order.table_number}',
            'tx_ref': order.transaction_reference,
            'callback_url': settings.CHAPA_CALLBACK_URL,
            'return_url': f"{settings.CHAPA_RETURN_URL}?reference={order.transaction_reference}",
            'customization[title]': 'Hope Lounge Order',
            'customization[description]': f'Payment for Order #{order.id}',
        }

        try:
            response = requests.post(
                cls.INITIALIZE_URL, json=payload, headers=cls._headers(), timeout=cls.TIMEOUT_SECONDS
            )
            data = response.json()
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Chapa initialize failed for order %s: %s", order.id, exc)
            return None

        if data.get('status') == 'success':
            return data.get('data', {}).get('checkout_url')
        logger.warning("Chapa rejected order %s: %s", order.id, data.get('message'))
        return None

    @classmethod
    def verify_payment(cls, tx_ref):
        """Return True only when Chapa reports the transaction itself as paid."""
        if not cls.is_configured() or not tx_ref:
            return False
        try:
            response = requests.get(
                f"{cls.VERIFY_URL}{tx_ref}", headers=cls._headers(), timeout=cls.TIMEOUT_SECONDS
            )
            data = response.json()
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Chapa verify failed for %s: %s", tx_ref, exc)
            return False
        # The outer "status" only says the API call worked; the payment state is in data.status.
        return data.get('status') == 'success' and data.get('data', {}).get('status') == 'success'
