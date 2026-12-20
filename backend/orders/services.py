from datetime import timedelta
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from .models import CaramboleSessionOrder, CaramboleTable


class CaramboleQueueService:
    MINIMUM_PACKAGE_MINUTES = 60
    ORDER_WINDOW_MINUTES = 10  # Requirement: 10-minute join rule

    @classmethod
    @transaction.atomic
    def create_order(cls, table, duration_minutes, customer_name):
        """
        Creates a new booking or joins the waitlist.
        Enforces the 10-minute rule and schedules the session after the last player.
        """
        now = timezone.now()
        sanitized_name = (customer_name or '').strip()
        
        if not sanitized_name:
            raise ValidationError({"customer_name": "Customer name is required for identity tracking."})

        if duration_minutes < cls.MINIMUM_PACKAGE_MINUTES:
            raise ValidationError({
                "duration_minutes": f"Minimum package duration is {cls.MINIMUM_PACKAGE_MINUTES} minutes."
            })

        # 1. Check for active session (currently playing)
        active_session = table.get_active_session(now)
        
        # 2. Enforce 10-Minute Window Rule - only when someone is actively playing
        if active_session:
            time_left = (active_session.end_time - now).total_seconds() / 60
            if time_left > cls.ORDER_WINDOW_MINUTES:
                raise ValidationError({
                    "detail": f"Table {table.code} is currently busy. You can join the queue "
                              f"in {int(time_left - cls.ORDER_WINDOW_MINUTES)} minutes "
                              f"(when {cls.ORDER_WINDOW_MINUTES} minutes remain)."
                })

        # 3. Check for ANY scheduled orders (active OR queued) to determine scheduling
        last_scheduled = table.session_orders.filter(
            status__in=['active', 'queued']
        ).order_by('-end_time').first()

        # 4. Determine start_time and status
        if last_scheduled:
            # Someone is playing or in queue - schedule after them
            start_time = last_scheduled.end_time
            status = 'queued'
        else:
            # Table is completely free - start now
            start_time = now
            status = 'active'

        # 5. Create the order
        order = CaramboleSessionOrder.objects.create(
            table=table,
            customer_name=sanitized_name,
            duration_minutes=duration_minutes,
            start_time=start_time,
            end_time=start_time + timedelta(minutes=duration_minutes),
            status=status
        )

        cls._rebuild_queue_positions(table)
        # Queue positions are written by a separate query; reload so callers see them.
        order.refresh_from_db()
        return order

    @classmethod
    @transaction.atomic
    def extend_session(cls, order, additional_minutes):
        """
        Requirement: Customers can extend time as they wish.
        This logic pushes the start/end times of everyone in the waitlist backward.
        """
        if order.status not in ['active', 'queued']:
            raise ValidationError({"detail": "Only active or queued sessions can be extended."})
        
        if additional_minutes < 1:
            raise ValidationError({"additional_minutes": "Extension must be at least 1 minute."})

        extension_delta = timedelta(minutes=additional_minutes)
        original_end_time = order.end_time

        # Update the target order
        order.duration_minutes += additional_minutes
        order.extended_minutes += additional_minutes
        order.end_time += extension_delta
        order.save(update_fields=['duration_minutes', 'extended_minutes', 'end_time', 'updated_at'])

        # SHIFT QUEUE BACK: Push everyone scheduled after this person later in time
        following_orders = order.table.session_orders.filter(
            status='queued', 
            start_time__gte=original_end_time
        ).exclude(pk=order.pk)

        for upcoming in following_orders:
            upcoming.start_time += extension_delta
            upcoming.end_time += extension_delta
            upcoming.save(update_fields=['start_time', 'end_time', 'updated_at'])

        return order

    @classmethod
    @transaction.atomic
    def cancel_order(cls, order):
        """
        Cancels a session and pulls the queue forward
        so the table doesn't sit empty.

        Returns the session that was promoted to the table (or None).
        """
        if order.status in ('cancelled', 'completed'):
            return None

        table = order.table
        was_active = (order.status == 'active')
        was_queued = (order.status == 'queued')
        original_start = order.start_time
        original_end = order.end_time
        duration_delta = original_end - original_start

        order.status = 'cancelled'
        order.save(update_fields=['status', 'updated_at'])

        # SHIFT QUEUE FORWARD: Move upcoming sessions earlier
        # Only shift orders that start AT or AFTER the cancelled order's end time
        if was_active or was_queued:
            upcoming_orders = table.session_orders.filter(
                status='queued', 
                start_time__gte=original_start
            ).order_by('start_time')

            for upcoming in upcoming_orders:
                upcoming.start_time -= duration_delta
                upcoming.end_time -= duration_delta
                upcoming.save(update_fields=['start_time', 'end_time', 'updated_at'])

        # If we cancelled the active player, activate the next person in line
        promoted = cls._activate_next_in_queue(table) if was_active else None

        cls._rebuild_queue_positions(table)
        if promoted:
            promoted.refresh_from_db()
        return promoted

    @classmethod
    @transaction.atomic
    def complete_active_session(cls, table):
        """
        Staff ends the current game early (or on time). The next customer in line
        is promoted immediately and marked as notified. Returns that customer or None.
        """
        now = timezone.now()
        active = table.get_active_session(now)
        if active:
            active.status = 'completed'
            active.end_time = now
            active.save(update_fields=['status', 'end_time', 'updated_at'])

        promoted = cls._activate_next_in_queue(table)
        cls._rebuild_queue_positions(table)
        if promoted:
            promoted.refresh_from_db()
        return promoted

    @classmethod
    def _activate_next_in_queue(cls, table):
        """
        Activates the next queued session for a table.
        Called when active session ends or is cancelled. Returns the promoted session.
        """
        now = timezone.now()
        
        # Close any expired active sessions
        table.session_orders.filter(
            status='active', 
            end_time__lte=now
        ).update(status='completed')
        
        # Find the next queued session
        next_up = table.session_orders.filter(
            status='queued'
        ).order_by('start_time', 'created_at').first()

        if next_up:
            # Calculate how much time to give them
            # Start from NOW, not from their scheduled time (they get full duration)
            next_up.status = 'active'
            next_up.queue_position = 0
            next_up.start_time = now
            next_up.end_time = now + timedelta(minutes=next_up.duration_minutes)
            next_up.ready_notified_at = now
            next_up.save(update_fields=[
                'status', 'queue_position', 'start_time', 'end_time', 'ready_notified_at', 'updated_at'
            ])
            
            # Shift remaining queue forward
            remaining = table.session_orders.filter(
                status='queued'
            ).exclude(pk=next_up.pk).order_by('start_time')
            
            current_end = next_up.end_time
            for order in remaining:
                shift_amount = order.start_time - current_end
                if shift_amount.total_seconds() < 0:  # Overlap detected
                    order.start_time = current_end
                    order.end_time = current_end + timedelta(minutes=order.duration_minutes)
                    order.save(update_fields=['start_time', 'end_time', 'updated_at'])
                current_end = order.end_time

        return next_up

    @classmethod
    def sync_table_schedule(cls, table):
        """
        Maintenance: Closes expired sessions and activates the next person in line.
        Should be called periodically or before checking queue status.
        """
        now = timezone.now()
        
        # 1. Close active sessions that have run out of time
        expired_count = table.session_orders.filter(
            status='active', 
            end_time__lte=now
        ).update(status='completed')
        
        # 2. If we closed any sessions, activate next in queue
        if expired_count > 0:
            cls._activate_next_in_queue(table)
        else:
            # 3. Check if table is free but someone should be playing
            active_session = table.get_active_session(now)
            if not active_session:
                cls._activate_next_in_queue(table)
        
        cls._rebuild_queue_positions(table)

    @classmethod
    def _rebuild_queue_positions(cls, table):
        """Utility to keep the queue numbers (1, 2, 3...) accurate in the database."""
        queued = table.session_orders.filter(status='queued').order_by('start_time', 'created_at')
        for index, order in enumerate(queued, start=1):
            if order.queue_position != index:
                order.queue_position = index
                order.save(update_fields=['queue_position'])

    @classmethod
    def notify_if_table_ready(cls, table):
        """
        Returns the customer who has just been called up from the queue, if any.
        Syncing the schedule hands a free table to the next person in line and stamps
        ready_notified_at, so an active session with that stamp means "your table is ready".
        """
        cls.sync_table_schedule(table)
        active_session = table.get_active_session(timezone.now())
        if active_session and active_session.ready_notified_at:
            return active_session
        return None

    @classmethod
    def get_queue_position(cls, table):
        """Returns the queue length for a table."""
        return table.session_orders.filter(status='queued').count()