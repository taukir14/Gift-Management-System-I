from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Count, F, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    GiftDistribution,
    GiftItem,
    GiftKit,
    KitItem,
    Prize,
    Recipient,
)
from .permissions import IsFestAdmin, IsVolunteerOrAdmin
from .serializers import (
    GiftDistributionSerializer,
    GiftItemSerializer,
    GiftKitSerializer,
    HandoverSubmitSerializer,
    KitItemSerializer,
    PrizeHandoverSerializer,
    PrizeSerializer,
    RecipientSerializer,
)

User = get_user_model()


class GiftItemViewSet(viewsets.ModelViewSet):
    queryset = GiftItem.objects.all()
    serializer_class = GiftItemSerializer
    permission_classes = [IsFestAdmin]


class GiftKitViewSet(viewsets.ModelViewSet):
    queryset = GiftKit.objects.prefetch_related('items__gift_item').all()
    serializer_class = GiftKitSerializer
    permission_classes = [IsFestAdmin]


class KitItemViewSet(viewsets.ModelViewSet):
    queryset = KitItem.objects.select_related('kit', 'gift_item').all()
    serializer_class = KitItemSerializer
    permission_classes = [IsFestAdmin]


class RecipientViewSet(viewsets.ModelViewSet):
    queryset = Recipient.objects.all()
    serializer_class = RecipientSerializer
    permission_classes = [IsFestAdmin]


class PrizeViewSet(viewsets.ModelViewSet):
    queryset = Prize.objects.select_related(
        'received_by_recipient', 'handed_over_by'
    ).all()
    serializer_class = PrizeSerializer
    permission_classes = [IsFestAdmin]

    @action(detail=True, methods=['post'], url_path='handover')
    @transaction.atomic
    def handover(self, request, pk=None):
        prize = Prize.objects.select_for_update().get(pk=pk)
        if prize.is_handed_over:
            return Response(
                {
                    'detail': (
                        f'Prize "{prize.segment_name} - {prize.position}" '
                        'was already handed over.'
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )

        serializer = PrizeHandoverSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        recipient_obj = None
        if data.get('received_by_recipient_id'):
            recipient_obj = get_object_or_404(
                Recipient, pk=data['received_by_recipient_id']
            )

        prize.received_by_recipient = recipient_obj
        prize.payment_method = data['payment_method']
        prize.transaction_or_receipt_no = data.get('transaction_or_receipt_no')
        prize.is_handed_over = True
        prize.handed_over_by = request.user
        prize.handed_over_at = timezone.now()
        prize.save()

        return Response(PrizeSerializer(prize).data, status=status.HTTP_200_OK)


class RecipientScanView(APIView):
    """
    GET /api/recipients/scan/<qr_code_hash>/
    Resolves recipient, assigned GiftKit for role, auto-matches T-shirt variant,
    and returns DELIVERED / PENDING / NOT_DISTRIBUTED status per item.
    """

    permission_classes = [IsVolunteerOrAdmin]

    def get(self, request, qr_code_hash: str):
        recipient = Recipient.objects.filter(qr_code_hash=qr_code_hash).first()
        if not recipient:
            return Response(
                {'detail': 'Invalid or unrecognized QR code hash.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        kit = (
            GiftKit.objects.prefetch_related('items__gift_item')
            .filter(target_role=recipient.role)
            .first()
        )

        distributions = GiftDistribution.objects.filter(
            recipient=recipient
        ).select_related('gift_item', 'distributed_by')
        dist_by_item_id = {d.gift_item_id: d for d in distributions}

        resolved_items = []
        if kit:
            for kit_item in kit.items.all():
                base_item = kit_item.gift_item
                resolved_item = base_item

                # Auto-match T-shirt variant to recipient's tshirt_size
                if 't-shirt' in base_item.item_name.lower() or 'tshirt' in base_item.item_name.lower():
                    if recipient.tshirt_size == Recipient.TShirtSize.NONE:
                        continue
                    matched_variant = GiftItem.objects.filter(
                        item_name__iexact=base_item.item_name,
                        variant__iexact=recipient.tshirt_size,
                    ).first()
                    if matched_variant:
                        resolved_item = matched_variant

                existing = dist_by_item_id.get(resolved_item.id)
                item_status = existing.status if existing else 'NOT_DISTRIBUTED'

                resolved_items.append({
                    'gift_item_id': resolved_item.id,
                    'item_name': resolved_item.item_name,
                    'variant': resolved_item.variant,
                    'quantity_per_kit': kit_item.quantity_per_kit,
                    'remaining_quantity': resolved_item.remaining_quantity,
                    'low_stock_alert': resolved_item.is_low_stock,
                    'distribution_status': item_status,
                    'distributed_at': existing.distributed_at if existing else None,
                    'distributed_by': (
                        existing.distributed_by.username
                        if existing and existing.distributed_by
                        else None
                    ),
                })

        all_delivered = bool(resolved_items) and all(
            item['distribution_status'] == GiftDistribution.Status.DELIVERED
            for item in resolved_items
        )

        return Response(
            {
                'recipient': RecipientSerializer(recipient).data,
                'assigned_kit': {
                    'id': kit.id,
                    'kit_name': kit.kit_name,
                    'target_role': kit.target_role,
                }
                if kit
                else None,
                'items': resolved_items,
                'all_delivered': all_delivered,
            },
            status=status.HTTP_200_OK,
        )


class GiftHandoverView(APIView):
    """
    POST /api/distributions/handover/
    Supports full kit handover & partial delivery with row-level select_for_update()
    locking + F() increments to guarantee concurrency safety and zero duplicate deliveries.
    """

    permission_classes = [IsVolunteerOrAdmin]

    @transaction.atomic
    def post(self, request):
        serializer = HandoverSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        recipient = get_object_or_404(Recipient, pk=data['recipient_id'])
        delivered_ids = list(dict.fromkeys(data['delivered_item_ids']))
        pending_ids = list(dict.fromkeys(data['pending_item_ids']))
        all_ids = sorted(set(delivered_ids + pending_ids))

        # Lock GiftItem rows in deterministic primary-key order to prevent deadlocks
        locked_items = {
            item.id: item
            for item in GiftItem.objects.select_for_update()
            .filter(id__in=all_ids)
            .order_by('id')
        }

        missing_ids = [item_id for item_id in all_ids if item_id not in locked_items]
        if missing_ids:
            return Response(
                {'detail': f'GiftItem IDs not found: {missing_ids}'},
                status=status.HTTP_404_NOT_FOUND,
            )

        # Determine required quantity per kit (defaults to 1)
        kit = GiftKit.objects.filter(target_role=recipient.role).first()
        kit_qty_map = {}
        if kit:
            for ki in KitItem.objects.filter(kit=kit).select_related('gift_item'):
                kit_qty_map[ki.gift_item_id] = ki.quantity_per_kit

        created_or_updated = []

        for item_id in delivered_ids:
            gift_item = locked_items[item_id]
            qty = kit_qty_map.get(item_id, 1)

            already_delivered = GiftDistribution.objects.filter(
                recipient=recipient,
                gift_item=gift_item,
                status=GiftDistribution.Status.DELIVERED,
            ).exists()
            if already_delivered:
                return Response(
                    {
                        'detail': (
                            f'Duplicate delivery blocked: "{gift_item.item_name}'
                            f'{f" ({gift_item.variant})" if gift_item.variant else ""}" '
                            f'was already delivered to {recipient.full_name}.'
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            if gift_item.remaining_quantity < qty:
                return Response(
                    {
                        'detail': (
                            f'Insufficient stock for "{gift_item.item_name}'
                            f'{f" ({gift_item.variant})" if gift_item.variant else ""}". '
                            f'Remaining: {gift_item.remaining_quantity}, Required: {qty}.'
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Atomic F() increment protected by select_for_update()
            GiftItem.objects.filter(pk=gift_item.pk).update(
                distributed_quantity=F('distributed_quantity') + qty
            )

            pending_record = GiftDistribution.objects.filter(
                recipient=recipient,
                gift_item=gift_item,
                status=GiftDistribution.Status.PENDING,
            ).first()

            if pending_record:
                pending_record.status = GiftDistribution.Status.DELIVERED
                pending_record.distributed_by = request.user
                pending_record.distributed_at = timezone.now()
                pending_record.save()
                created_or_updated.append(pending_record)
            else:
                try:
                    dist = GiftDistribution.objects.create(
                        recipient=recipient,
                        gift_item=gift_item,
                        distributed_by=request.user,
                        status=GiftDistribution.Status.DELIVERED,
                    )
                    created_or_updated.append(dist)
                except IntegrityError:
                    return Response(
                        {'detail': 'Duplicate delivery detected at database level.'},
                        status=status.HTTP_409_CONFLICT,
                    )

        for item_id in pending_ids:
            gift_item = locked_items[item_id]
            already_delivered = GiftDistribution.objects.filter(
                recipient=recipient,
                gift_item=gift_item,
                status=GiftDistribution.Status.DELIVERED,
            ).exists()
            if already_delivered:
                continue

            pending_record, _ = GiftDistribution.objects.get_or_create(
                recipient=recipient,
                gift_item=gift_item,
                status=GiftDistribution.Status.PENDING,
                defaults={'distributed_by': request.user},
            )
            created_or_updated.append(pending_record)

        return Response(
            {
                'message': 'Handover recorded successfully.',
                'distributions': GiftDistributionSerializer(
                    created_or_updated, many=True
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class DashboardStatsView(APIView):
    """
    GET /api/dashboard/stats/
    Real-time analytics for BAUST CSE National Fest Admins.
    """

    permission_classes = [IsFestAdmin]

    def get(self, request):
        totals = GiftItem.objects.aggregate(
            total_stock=Sum('total_quantity'),
            total_distributed=Sum('distributed_quantity'),
        )
        total_stock = totals['total_stock'] or 0
        total_distributed = totals['total_distributed'] or 0

        tshirt_items = GiftItem.objects.filter(
            Q(item_name__icontains='t-shirt') | Q(item_name__icontains='tshirt')
        ).order_by('variant')

        tshirt_breakdown = [
            {
                'id': item.id,
                'variant': item.variant or 'N/A',
                'total_quantity': item.total_quantity,
                'distributed_quantity': item.distributed_quantity,
                'remaining_quantity': item.remaining_quantity,
                'low_stock_alert': item.is_low_stock,
            }
            for item in tshirt_items
        ]

        low_stock_items = [
            GiftItemSerializer(item).data
            for item in GiftItem.objects.all()
            if item.is_low_stock
        ]

        volunteer_leaderboard = list(
            GiftDistribution.objects.filter(
                status=GiftDistribution.Status.DELIVERED,
                distributed_by__isnull=False,
            )
            .values('distributed_by__id', 'distributed_by__username')
            .annotate(delivered_count=Count('id'))
            .order_by('-delivered_count')[:10]
        )

        prizes_total = Prize.objects.count()
        prizes_handed_over = Prize.objects.filter(is_handed_over=True).count()
        prize_pool_total = Prize.objects.aggregate(total=Sum('prize_money'))['total'] or 0

        return Response(
            {
                'inventory': {
                    'total_stock': total_stock,
                    'total_distributed': total_distributed,
                    'total_remaining': max(0, total_stock - total_distributed),
                    'low_stock_count': len(low_stock_items),
                    'low_stock_items': low_stock_items,
                },
                'tshirt_size_stock': tshirt_breakdown,
                'prizes': {
                    'total_prizes': prizes_total,
                    'handed_over_count': prizes_handed_over,
                    'pending_count': prizes_total - prizes_handed_over,
                    'total_prize_money': str(prize_pool_total),
                },
                'volunteer_leaderboard': volunteer_leaderboard,
                'recipients_count': Recipient.objects.count(),
                'pending_distributions_count': GiftDistribution.objects.filter(
                    status=GiftDistribution.Status.PENDING
                ).count(),
            },
            status=status.HTTP_200_OK,
        )
