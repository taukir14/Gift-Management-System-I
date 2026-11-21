from rest_framework import serializers

from .models import (
    GiftDistribution,
    GiftItem,
    GiftKit,
    KitItem,
    Prize,
    Recipient,
)


class GiftItemSerializer(serializers.ModelSerializer):
    remaining_quantity = serializers.IntegerField(read_only=True)
    low_stock_alert = serializers.BooleanField(source='is_low_stock', read_only=True)

    class Meta:
        model = GiftItem
        fields = [
            'id',
            'item_name',
            'variant',
            'total_quantity',
            'distributed_quantity',
            'remaining_quantity',
            'low_stock_alert',
        ]
        read_only_fields = ['distributed_quantity']

    def validate(self, attrs):
        total = attrs.get(
            'total_quantity',
            getattr(self.instance, 'total_quantity', 0),
        )
        distributed = getattr(self.instance, 'distributed_quantity', 0)
        if total < distributed:
            raise serializers.ValidationError({
                'total_quantity': (
                    f'Total quantity ({total}) cannot be less than already '
                    f'distributed quantity ({distributed}).'
                )
            })
        return attrs


class KitItemSerializer(serializers.ModelSerializer):
    gift_item_detail = GiftItemSerializer(source='gift_item', read_only=True)

    class Meta:
        model = KitItem
        fields = [
            'id',
            'kit',
            'gift_item',
            'gift_item_detail',
            'quantity_per_kit',
        ]


class GiftKitSerializer(serializers.ModelSerializer):
    items = KitItemSerializer(many=True, read_only=True)

    class Meta:
        model = GiftKit
        fields = [
            'id',
            'kit_name',
            'target_role',
            'items',
        ]


class RecipientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Recipient
        fields = [
            'id',
            'qr_code_hash',
            'full_name',
            'role',
            'segment_name',
            'team_name',
            'tshirt_size',
            'phone',
        ]


class GiftDistributionSerializer(serializers.ModelSerializer):
    recipient_name = serializers.CharField(source='recipient.full_name', read_only=True)
    gift_item_name = serializers.CharField(source='gift_item.item_name', read_only=True)
    gift_item_variant = serializers.CharField(source='gift_item.variant', read_only=True)
    distributed_by_username = serializers.CharField(
        source='distributed_by.username',
        read_only=True,
        default=None,
    )

    class Meta:
        model = GiftDistribution
        fields = [
            'id',
            'recipient',
            'recipient_name',
            'gift_item',
            'gift_item_name',
            'gift_item_variant',
            'distributed_by',
            'distributed_by_username',
            'status',
            'distributed_at',
        ]


class HandoverSubmitSerializer(serializers.Serializer):
    recipient_id = serializers.IntegerField()
    delivered_item_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        default=list,
    )
    pending_item_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        default=list,
    )

    def validate(self, attrs):
        delivered = set(attrs.get('delivered_item_ids', []))
        pending = set(attrs.get('pending_item_ids', []))
        if not delivered and not pending:
            raise serializers.ValidationError(
                'Provide at least one item in delivered_item_ids or pending_item_ids.'
            )
        overlap = delivered.intersection(pending)
        if overlap:
            raise serializers.ValidationError(
                f'Items {sorted(overlap)} cannot be both DELIVERED and PENDING.'
            )
        return attrs


class PrizeSerializer(serializers.ModelSerializer):
    received_by_name = serializers.CharField(
        source='received_by_recipient.full_name',
        read_only=True,
        default=None,
    )
    handed_over_by_username = serializers.CharField(
        source='handed_over_by.username',
        read_only=True,
        default=None,
    )

    class Meta:
        model = Prize
        fields = [
            'id',
            'segment_name',
            'position',
            'prize_money',
            'crest_included',
            'winner_team_or_name',
            'received_by_recipient',
            'received_by_name',
            'payment_method',
            'transaction_or_receipt_no',
            'is_handed_over',
            'handed_over_by',
            'handed_over_by_username',
            'handed_over_at',
        ]
        read_only_fields = ['handed_over_by', 'handed_over_at']


class PrizeHandoverSerializer(serializers.Serializer):
    received_by_recipient_id = serializers.IntegerField(required=False, allow_null=True)
    payment_method = serializers.ChoiceField(choices=Prize.PaymentMethod.choices)
    transaction_or_receipt_no = serializers.CharField(
        max_length=120,
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    def validate(self, attrs):
        method = attrs['payment_method']
        receipt = (attrs.get('transaction_or_receipt_no') or '').strip()
        if method in {
            Prize.PaymentMethod.BANK_TRANSFER,
            Prize.PaymentMethod.BKASH,
            Prize.PaymentMethod.CHEQUE,
        } and not receipt:
            raise serializers.ValidationError({
                'transaction_or_receipt_no': (
                    f'Transaction or receipt reference is required for {method}.'
                )
            })
        return attrs
