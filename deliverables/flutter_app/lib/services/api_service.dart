import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/fest_models.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, [this.statusCode]);

  @override
  String toString() => message;
}

class FestApiService {
  final Dio _dio;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  static const _accessTokenKey = 'jwt_access_token';
  static const _refreshTokenKey = 'jwt_refresh_token';

  FestApiService({required String baseUrl})
      : _dio = Dio(
          BaseOptions(
            baseUrl: baseUrl,
            connectTimeout: const Duration(seconds: 10),
            receiveTimeout: const Duration(seconds: 15),
            headers: {'Content-Type': 'application/json'},
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.read(key: _accessTokenKey);
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (error, handler) async {
          if (error.response?.statusCode == 401 &&
              !error.requestOptions.path.contains('/auth/token/')) {
            final refreshed = await _refreshAccessToken();
            if (refreshed) {
              final token = await _storage.read(key: _accessTokenKey);
              error.requestOptions.headers['Authorization'] = 'Bearer $token';
              final retryResponse = await _dio.fetch(error.requestOptions);
              return handler.resolve(retryResponse);
            }
          }
          return handler.next(error);
        },
      ),
    );
  }

  Future<bool> _refreshAccessToken() async {
    try {
      final refreshToken = await _storage.read(key: _refreshTokenKey);
      if (refreshToken == null) return false;
      final res = await _dio.post(
        '/api/auth/token/refresh/',
        data: {'refresh': refreshToken},
      );
      await _storage.write(
        key: _accessTokenKey,
        value: res.data['access'] as String,
      );
      return true;
    } catch (_) {
      await logout();
      return false;
    }
  }

  Future<void> login(String username, String password) async {
    try {
      final res = await _dio.post(
        '/api/auth/token/',
        data: {'username': username, 'password': password},
      );
      await _storage.write(
        key: _accessTokenKey,
        value: res.data['access'] as String,
      );
      await _storage.write(
        key: _refreshTokenKey,
        value: res.data['refresh'] as String,
      );
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> logout() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
  }

  Future<RecipientScanResult> scanRecipientQr(String qrHash) async {
    try {
      final res = await _dio.get('/api/recipients/scan/$qrHash/');
      return RecipientScanResult.fromJson(res.data as Map<String, dynamic>);
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<void> submitHandover({
    required int recipientId,
    required List<int> deliveredItemIds,
    required List<int> pendingItemIds,
  }) async {
    try {
      await _dio.post(
        '/api/distributions/handover/',
        data: {
          'recipient_id': recipientId,
          'delivered_item_ids': deliveredItemIds,
          'pending_item_ids': pendingItemIds,
        },
      );
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<DashboardStats> fetchDashboardStats() async {
    try {
      final res = await _dio.get('/api/dashboard/stats/');
      return DashboardStats.fromJson(res.data as Map<String, dynamic>);
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<GiftItem>> fetchGiftItems() async {
    try {
      final res = await _dio.get('/api/items/');
      final list = res.data as List<dynamic>;
      return list
          .map((e) => GiftItem.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<List<PrizeModel>> fetchPrizes() async {
    try {
      final res = await _dio.get('/api/prizes/');
      final list = res.data as List<dynamic>;
      return list
          .map((e) => PrizeModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  Future<PrizeModel> handoverPrize({
    required int prizeId,
    required String paymentMethod,
    String? receiptNo,
    int? receivedByRecipientId,
  }) async {
    try {
      final res = await _dio.post(
        '/api/prizes/$prizeId/handover/',
        data: {
          'payment_method': paymentMethod,
          'transaction_or_receipt_no': receiptNo,
          'received_by_recipient_id': receivedByRecipientId,
        },
      );
      return PrizeModel.fromJson(res.data as Map<String, dynamic>);
    } on DioException catch (e) {
      throw _mapError(e);
    }
  }

  ApiException _mapError(DioException e) {
    final status = e.response?.statusCode;
    final data = e.response?.data;
    if (data is Map<String, dynamic> && data['detail'] != null) {
      return ApiException(data['detail'].toString(), status);
    }
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.connectionError) {
      return ApiException(
        'Network unreachable. Check server connection and retry.',
        status,
      );
    }
    return ApiException(
      e.message ?? 'Unexpected API error occurred.',
      status,
    );
  }
}
