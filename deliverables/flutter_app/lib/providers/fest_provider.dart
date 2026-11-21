import 'package:flutter/foundation.dart';

import '../models/fest_models.dart';
import '../services/api_service.dart';

class FestProvider extends ChangeNotifier {
  final FestApiService api;

  FestProvider(this.api);

  bool isLoading = false;
  String? errorMessage;

  DashboardStats? dashboardStats;
  List<GiftItem> giftItems = [];
  List<PrizeModel> prizes = [];
  RecipientScanResult? currentScan;

  Future<void> loadAdminOverview() async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final results = await Future.wait([
        api.fetchDashboardStats(),
        api.fetchGiftItems(),
        api.fetchPrizes(),
      ]);
      dashboardStats = results[0] as DashboardStats;
      giftItems = results[1] as List<GiftItem>;
      prizes = results[2] as List<PrizeModel>;
    } catch (e) {
      errorMessage = e.toString();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<RecipientScanResult?> scanQr(String qrHash) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      currentScan = await api.scanRecipientQr(qrHash.trim());
      return currentScan;
    } catch (e) {
      errorMessage = e.toString();
      return null;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> submitHandover({
    required int recipientId,
    required List<int> deliveredItemIds,
    required List<int> pendingItemIds,
  }) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      await api.submitHandover(
        recipientId: recipientId,
        deliveredItemIds: deliveredItemIds,
        pendingItemIds: pendingItemIds,
      );
      if (currentScan != null) {
        currentScan = await api.scanRecipientQr(currentScan!.recipient.qrCodeHash);
      }
      return true;
    } catch (e) {
      errorMessage = e.toString();
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> recordPrizeHandover({
    required int prizeId,
    required String paymentMethod,
    String? receiptNo,
    int? receivedByRecipientId,
  }) async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    try {
      final updated = await api.handoverPrize(
        prizeId: prizeId,
        paymentMethod: paymentMethod,
        receiptNo: receiptNo,
        receivedByRecipientId: receivedByRecipientId,
      );
      prizes = prizes.map((p) => p.id == prizeId ? updated : p).toList();
      return true;
    } catch (e) {
      errorMessage = e.toString();
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }
}
