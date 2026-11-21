class Recipient {
  final int id;
  final String qrCodeHash;
  final String fullName;
  final String role;
  final String? segmentName;
  final String? teamName;
  final String tshirtSize;
  final String phone;

  const Recipient({
    required this.id,
    required this.qrCodeHash,
    required this.fullName,
    required this.role,
    this.segmentName,
    this.teamName,
    required this.tshirtSize,
    required this.phone,
  });

  factory Recipient.fromJson(Map<String, dynamic> json) => Recipient(
        id: json['id'] as int,
        qrCodeHash: json['qr_code_hash'] as String,
        fullName: json['full_name'] as String,
        role: json['role'] as String,
        segmentName: json['segment_name'] as String?,
        teamName: json['team_name'] as String?,
        tshirtSize: json['tshirt_size'] as String,
        phone: json['phone'] as String,
      );
}

class GiftItem {
  final int id;
  final String itemName;
  final String? variant;
  final int totalQuantity;
  final int distributedQuantity;
  final int remainingQuantity;
  final bool lowStockAlert;

  const GiftItem({
    required this.id,
    required this.itemName,
    this.variant,
    required this.totalQuantity,
    required this.distributedQuantity,
    required this.remainingQuantity,
    required this.lowStockAlert,
  });

  factory GiftItem.fromJson(Map<String, dynamic> json) => GiftItem(
        id: json['id'] as int,
        itemName: json['item_name'] as String,
        variant: json['variant'] as String?,
        totalQuantity: json['total_quantity'] as int,
        distributedQuantity: json['distributed_quantity'] as int,
        remainingQuantity: json['remaining_quantity'] as int,
        lowStockAlert: json['low_stock_alert'] as bool? ?? false,
      );
}

class ScannedKitItem {
  final int giftItemId;
  final String itemName;
  final String? variant;
  final int quantityPerKit;
  final int remainingQuantity;
  final bool lowStockAlert;
  final String distributionStatus; // DELIVERED | PENDING | NOT_DISTRIBUTED
  final String? distributedAt;
  final String? distributedBy;

  const ScannedKitItem({
    required this.giftItemId,
    required this.itemName,
    this.variant,
    required this.quantityPerKit,
    required this.remainingQuantity,
    required this.lowStockAlert,
    required this.distributionStatus,
    this.distributedAt,
    this.distributedBy,
  });

  bool get isAlreadyDelivered => distributionStatus == 'DELIVERED';
  bool get isOutOfStock => remainingQuantity < quantityPerKit;

  factory ScannedKitItem.fromJson(Map<String, dynamic> json) => ScannedKitItem(
        giftItemId: json['gift_item_id'] as int,
        itemName: json['item_name'] as String,
        variant: json['variant'] as String?,
        quantityPerKit: json['quantity_per_kit'] as int? ?? 1,
        remainingQuantity: json['remaining_quantity'] as int,
        lowStockAlert: json['low_stock_alert'] as bool? ?? false,
        distributionStatus: json['distribution_status'] as String,
        distributedAt: json['distributed_at'] as String?,
        distributedBy: json['distributed_by'] as String?,
      );
}

class RecipientScanResult {
  final Recipient recipient;
  final String? kitName;
  final List<ScannedKitItem> items;
  final bool allDelivered;

  const RecipientScanResult({
    required this.recipient,
    this.kitName,
    required this.items,
    required this.allDelivered,
  });

  factory RecipientScanResult.fromJson(Map<String, dynamic> json) {
    final kit = json['assigned_kit'] as Map<String, dynamic>?;
    final rawItems = json['items'] as List<dynamic>? ?? [];
    return RecipientScanResult(
      recipient: Recipient.fromJson(json['recipient'] as Map<String, dynamic>),
      kitName: kit?['kit_name'] as String?,
      items: rawItems
          .map((e) => ScannedKitItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      allDelivered: json['all_delivered'] as bool? ?? false,
    );
  }
}

class PrizeModel {
  final int id;
  final String segmentName;
  final String position;
  final double prizeMoney;
  final bool crestIncluded;
  final String winnerTeamOrName;
  final int? receivedByRecipientId;
  final String? receivedByName;
  final String paymentMethod;
  final String? transactionOrReceiptNo;
  final bool isHandedOver;
  final String? handedOverByUsername;
  final String? handedOverAt;

  const PrizeModel({
    required this.id,
    required this.segmentName,
    required this.position,
    required this.prizeMoney,
    required this.crestIncluded,
    required this.winnerTeamOrName,
    this.receivedByRecipientId,
    this.receivedByName,
    required this.paymentMethod,
    this.transactionOrReceiptNo,
    required this.isHandedOver,
    this.handedOverByUsername,
    this.handedOverAt,
  });

  factory PrizeModel.fromJson(Map<String, dynamic> json) => PrizeModel(
        id: json['id'] as int,
        segmentName: json['segment_name'] as String,
        position: json['position'] as String,
        prizeMoney: double.tryParse(json['prize_money'].toString()) ?? 0.0,
        crestIncluded: json['crest_included'] as bool? ?? true,
        winnerTeamOrName: json['winner_team_or_name'] as String,
        receivedByRecipientId: json['received_by_recipient'] as int?,
        receivedByName: json['received_by_name'] as String?,
        paymentMethod: json['payment_method'] as String? ?? 'CASH',
        transactionOrReceiptNo: json['transaction_or_receipt_no'] as String?,
        isHandedOver: json['is_handed_over'] as bool? ?? false,
        handedOverByUsername: json['handed_over_by_username'] as String?,
        handedOverAt: json['handed_over_at'] as String?,
      );
}

class DashboardStats {
  final int totalStock;
  final int totalDistributed;
  final int totalRemaining;
  final int lowStockCount;
  final List<GiftItem> lowStockItems;
  final List<Map<String, dynamic>> tshirtSizeStock;
  final int totalPrizes;
  final int handedOverPrizes;
  final List<Map<String, dynamic>> volunteerLeaderboard;

  const DashboardStats({
    required this.totalStock,
    required this.totalDistributed,
    required this.totalRemaining,
    required this.lowStockCount,
    required this.lowStockItems,
    required this.tshirtSizeStock,
    required this.totalPrizes,
    required this.handedOverPrizes,
    required this.volunteerLeaderboard,
  });

  factory DashboardStats.fromJson(Map<String, dynamic> json) {
    final inv = json['inventory'] as Map<String, dynamic>;
    final prizes = json['prizes'] as Map<String, dynamic>;
    final lowItems = (inv['low_stock_items'] as List<dynamic>? ?? [])
        .map((e) => GiftItem.fromJson(e as Map<String, dynamic>))
        .toList();

    return DashboardStats(
      totalStock: inv['total_stock'] as int? ?? 0,
      totalDistributed: inv['total_distributed'] as int? ?? 0,
      totalRemaining: inv['total_remaining'] as int? ?? 0,
      lowStockCount: inv['low_stock_count'] as int? ?? 0,
      lowStockItems: lowItems,
      tshirtSizeStock: List<Map<String, dynamic>>.from(
        json['tshirt_size_stock'] as List<dynamic>? ?? [],
      ),
      totalPrizes: prizes['total_prizes'] as int? ?? 0,
      handedOverPrizes: prizes['handed_over_count'] as int? ?? 0,
      volunteerLeaderboard: List<Map<String, dynamic>>.from(
        json['volunteer_leaderboard'] as List<dynamic>? ?? [],
      ),
    );
  }
}
