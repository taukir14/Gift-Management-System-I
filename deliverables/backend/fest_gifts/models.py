from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q


class Recipient(models.Model):
    class Role(models.TextChoices):
        PARTICIPANT = 'PARTICIPANT', 'Participant'
        JUDGE = 'JUDGE', 'Judge'
        GUEST = 'GUEST', 'Guest'
        VOLUNTEER = 'VOLUNTEER', 'Volunteer'

    class TShirtSize(models.TextChoices):
        S = 'S', 'Small (S)'
        M = 'M', 'Medium (M)'
        L = 'L', 'Large (L)'
        XL = 'XL', 'Extra Large (XL)'
        XXL = 'XXL', 'Double XL (XXL)'
        NONE = 'NONE', 'None'

    qr_code_hash = models.CharField(
        max_length=128,
        unique=True,
        db_index=True,
        help_text='SHA-256 or HMAC token embedded in participant/guest pass QR code.',
    )
    full_name = models.CharField(max_length=150)
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.PARTICIPANT,
        db_index=True,
    )
    segment_name = models.CharField(
        max_length=120,
        null=True,
        blank=True,
        help_text='e.g., IUPC, Hackathon, Project Showcasing',
    )
    team_name = models.CharField(max_length=150, null=True, blank=True)
    tshirt_size = models.CharField(
        max_length=10,
        choices=TShirtSize.choices,
        default=TShirtSize.L,
    )
    phone = models.CharField(max_length=24)

    class Meta:
        ordering = ['full_name']
        indexes = [
            models.Index(fields=['role', 'segment_name']),
        ]

    def __str__(self) -> str:
        return f'{self.full_name} ({self.role})'


class GiftItem(models.Model):
    LOW_STOCK_THRESHOLD = 10

    item_name = models.CharField(max_length=150, db_index=True)
    variant = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        help_text='e.g., S, M, L, XL, XXL, or N/A',
    )
    total_quantity = models.PositiveIntegerField()
    distributed_quantity = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['item_name', 'variant']
        constraints = [
            models.UniqueConstraint(
                fields=['item_name', 'variant'],
                name='unique_gift_item_variant',
            ),
            models.CheckConstraint(
                check=Q(distributed_quantity__lte=F('total_quantity')),
                name='chk_distributed_lte_total',
            ),
        ]

    @property
    def remaining_quantity(self) -> int:
        return max(0, self.total_quantity - self.distributed_quantity)

    @property
    def is_low_stock(self) -> bool:
        return self.remaining_quantity < self.LOW_STOCK_THRESHOLD

    def clean(self) -> None:
        if self.distributed_quantity > self.total_quantity:
            raise ValidationError(
                'distributed_quantity cannot exceed total_quantity.'
            )

    def __str__(self) -> str:
        variant_label = f' [{self.variant}]' if self.variant else ''
        return f'{self.item_name}{variant_label} ({self.remaining_quantity} left)'


class GiftKit(models.Model):
    class TargetRole(models.TextChoices):
        PARTICIPANT = 'PARTICIPANT', 'Participant'
        JUDGE = 'JUDGE', 'Judge'
        GUEST = 'GUEST', 'Guest'

    kit_name = models.CharField(max_length=150, unique=True)
    target_role = models.CharField(
        max_length=20,
        choices=TargetRole.choices,
        db_index=True,
    )

    class Meta:
        ordering = ['target_role', 'kit_name']

    def __str__(self) -> str:
        return f'{self.kit_name} -> {self.target_role}'


class KitItem(models.Model):
    kit = models.ForeignKey(
        GiftKit,
        on_delete=models.CASCADE,
        related_name='items',
    )
    gift_item = models.ForeignKey(
        GiftItem,
        on_delete=models.CASCADE,
        related_name='kit_memberships',
    )
    quantity_per_kit = models.PositiveIntegerField(default=1)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['kit', 'gift_item'],
                name='unique_item_per_kit',
            ),
        ]

    def __str__(self) -> str:
        return f'{self.kit.kit_name}: {self.quantity_per_kit}x {self.gift_item.item_name}'


class GiftDistribution(models.Model):
    class Status(models.TextChoices):
        DELIVERED = 'DELIVERED', 'Delivered'
        PENDING = 'PENDING', 'Pending'

    recipient = models.ForeignKey(
        Recipient,
        on_delete=models.CASCADE,
        related_name='distributions',
    )
    gift_item = models.ForeignKey(
        GiftItem,
        on_delete=models.CASCADE,
        related_name='distributions',
    )
    distributed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='gift_handovers',
    )
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.DELIVERED,
        db_index=True,
    )
    distributed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-distributed_at']
        constraints = [
            models.UniqueConstraint(
                fields=['recipient', 'gift_item'],
                condition=Q(status='DELIVERED'),
                name='unique_delivered_gift_per_recipient',
            ),
        ]
        indexes = [
            models.Index(fields=['recipient', 'status']),
            models.Index(fields=['distributed_by', 'status']),
        ]

    def __str__(self) -> str:
        return f'{self.recipient.full_name} - {self.gift_item} ({self.status})'


class Prize(models.Model):
    class PaymentMethod(models.TextChoices):
        CASH = 'CASH', 'Cash'
        BANK_TRANSFER = 'BANK_TRANSFER', 'Bank Transfer'
        BKASH = 'BKASH', 'bKash'
        CHEQUE = 'CHEQUE', 'Cheque'

    segment_name = models.CharField(max_length=120, db_index=True)
    position = models.CharField(max_length=80)
    prize_money = models.DecimalField(max_digits=10, decimal_places=2)
    crest_included = models.BooleanField(default=True)
    winner_team_or_name = models.CharField(max_length=180)
    received_by_recipient = models.ForeignKey(
        Recipient,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='prizes_received',
    )
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH,
    )
    transaction_or_receipt_no = models.CharField(
        max_length=120,
        null=True,
        blank=True,
    )
    is_handed_over = models.BooleanField(default=False, db_index=True)
    handed_over_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='prizes_handed_over',
    )
    handed_over_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['segment_name', '-prize_money']

    def __str__(self) -> str:
        return f'{self.segment_name} - {self.position}: {self.winner_team_or_name}'
