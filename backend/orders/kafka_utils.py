"""
Optional Kafka integration: each new order is published to the `orders-topic`
so other services (kitchen display, analytics) can react to it.

Kafka is strictly opt-in. Without KAFKA_BOOTSTRAP_SERVERS the app skips publishing,
and a broker that is down can never block a customer's checkout.
"""
import json
import logging

from django.conf import settings

try:
    from confluent_kafka import KafkaException, Producer
except ImportError:  # the library is optional
    KafkaException = Exception
    Producer = None

logger = logging.getLogger(__name__)

ORDERS_TOPIC = 'orders-topic'
FLUSH_TIMEOUT_SECONDS = 2
_producer = None


def get_kafka_producer():
    """Return a shared producer, or None when Kafka isn't configured or available."""
    global _producer
    servers = getattr(settings, 'KAFKA_BOOTSTRAP_SERVERS', '')
    if not Producer or not servers:
        return None
    if _producer is not None:
        return _producer

    config = {
        'bootstrap.servers': servers,
        'client.id': 'hope-lounge-backend',
        'message.timeout.ms': 5000,
    }
    username = getattr(settings, 'KAFKA_SASL_USERNAME', None)
    password = getattr(settings, 'KAFKA_SASL_PASSWORD', None)
    if username and password:
        config.update({
            'security.protocol': settings.KAFKA_SECURITY_PROTOCOL,
            'sasl.mechanisms': settings.KAFKA_SASL_MECHANISM,
            'sasl.username': username,
            'sasl.password': password,
        })
    try:
        _producer = Producer(config)
    except KafkaException as exc:
        logger.warning("Kafka producer unavailable (%s); continuing without events.", exc)
        return None
    return _producer


def publish_order_event(order_data):
    producer = get_kafka_producer()
    if not producer:
        return
    try:
        producer.produce(
            ORDERS_TOPIC,
            key=str(order_data['id']),
            value=json.dumps(order_data, default=str).encode('utf-8'),
        )
        producer.flush(FLUSH_TIMEOUT_SECONDS)
    except (KafkaException, BufferError) as exc:
        logger.warning("Could not publish order %s to Kafka: %s", order_data.get('id'), exc)
