import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:provider/provider.dart';

import '../models/fest_models.dart';
import '../providers/fest_provider.dart';

class VolunteerScannerScreen extends StatefulWidget {
  const VolunteerScannerScreen({super.key});

  @override
  State<VolunteerScannerScreen> createState() => _VolunteerScannerScreenState();
}

class _VolunteerScannerScreenState extends State<VolunteerScannerScreen> {
  final MobileScannerController _scannerController = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  bool _isProcessingScan = false;

  @override
  void dispose() {
    _scannerController.dispose();
    super.dispose();
  }

  Future<void> _handleBarcode(BarcodeCapture capture) async {
    if (_isProcessingScan) return;
    final code = capture.barcodes.firstOrNull?.rawValue;
    if (code == null || code.trim().isEmpty) return;

    setState(() => _isProcessingScan = true);
    await _scannerController.stop();

    final provider = context.read<FestProvider>();
    final result = await provider.scanQr(code);

    if (!mounted) return;
    if (result == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(provider.errorMessage ?? 'Invalid QR code.'),
          backgroundColor: Colors.red.shade700,
        ),
      );
      await _scannerController.start();
      setState(() => _isProcessingScan = false);
      return;
    }

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => _HandoverBottomSheet(scanResult: result),
    );

    await _scannerController.start();
    if (mounted) {
      setState(() => _isProcessingScan = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Volunteer QR Verification'),
        actions: [
          IconButton(
            icon: const Icon(Icons.flash_on),
            onPressed: _scannerController.toggleTorch,
          ),
        ],
      ),
      body: Stack(
        children: [
          MobileScanner(
            controller: _scannerController,
            onDetect: _handleBarcode,
          ),
          Align(
            alignment: Alignment.bottomCenter,
            child: Container(
              width: double.infinity,
              color: Colors.black87,
              padding: const EdgeInsets.all(16),
              child: const Text(
                'Align recipient pass QR code inside the frame to verify kit eligibility.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HandoverBottomSheet extends StatefulWidget {
  final RecipientScanResult scanResult;

  const _HandoverBottomSheet({required this.scanResult});

  @override
  State<_HandoverBottomSheet> createState() => _HandoverBottomSheetState();
}

class _HandoverBottomSheetState extends State<_HandoverBottomSheet> {
  late final Map<int, bool> _deliverSelections;
  late final Map<int, bool> _pendingSelections;

  @override
  void initState() {
    super.initState();
    _deliverSelections = {};
    _pendingSelections = {};
    for (final item in widget.scanResult.items) {
      if (!item.isAlreadyDelivered) {
        _deliverSelections[item.giftItemId] = !item.isOutOfStock;
        _pendingSelections[item.giftItemId] = item.isOutOfStock;
      }
    }
  }

  Future<void> _submit() async {
    final deliveredIds = _deliverSelections.entries
        .where((e) => e.value)
        .map((e) => e.key)
        .toList();
    final pendingIds = _pendingSelections.entries
        .where((e) => e.value)
        .map((e) => e.key)
        .toList();

    final provider = context.read<FestProvider>();
    final ok = await provider.submitHandover(
      recipientId: widget.scanResult.recipient.id,
      deliveredItemIds: deliveredIds,
      pendingItemIds: pendingIds,
    );

    if (!mounted) return;
    if (ok) {
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Gift handover recorded successfully.')),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(provider.errorMessage ?? 'Handover failed.'),
          backgroundColor: Colors.red.shade700,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final recipient = widget.scanResult.recipient;

    return Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      recipient.fullName,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    Text(
                      '${recipient.role}${recipient.segmentName != null ? " · ${recipient.segmentName}" : ""}',
                      style: TextStyle(color: Colors.grey.shade700),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.teal.shade50,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: Colors.teal.shade300),
                ),
                child: Text(
                  'T-Shirt: ${recipient.tshirtSize}',
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    color: Colors.teal.shade900,
                  ),
                ),
              ),
            ],
          ),
          if (widget.scanResult.allDelivered) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: const Row(
                children: [
                  Icon(Icons.block, color: Colors.red),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Duplicate Warning: All kit items have already been delivered to this recipient.',
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          ...widget.scanResult.items.map((item) {
            final delivered = item.isAlreadyDelivered;
            return ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(
                '${item.itemName}${item.variant != null ? " (${item.variant})" : ""}',
              ),
              subtitle: Text(
                delivered
                    ? 'Already delivered (${item.distributedBy ?? "volunteer"})'
                    : item.isOutOfStock
                        ? 'Out of stock — mark as Pending'
                        : 'In stock: ${item.remainingQuantity} remaining',
              ),
              trailing: delivered
                  ? const Icon(Icons.check_circle, color: Colors.green)
                  : Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Checkbox(
                          value: _deliverSelections[item.giftItemId] ?? false,
                          onChanged: item.isOutOfStock
                              ? null
                              : (val) {
                                  setState(() {
                                    _deliverSelections[item.giftItemId] =
                                        val ?? false;
                                    if (val == true) {
                                      _pendingSelections[item.giftItemId] = false;
                                    }
                                  });
                                },
                        ),
                        const Text('Deliver'),
                        Checkbox(
                          value: _pendingSelections[item.giftItemId] ?? false,
                          onChanged: (val) {
                            setState(() {
                              _pendingSelections[item.giftItemId] = val ?? false;
                              if (val == true) {
                                _deliverSelections[item.giftItemId] = false;
                              }
                            });
                          },
                        ),
                        const Text('Pending'),
                      ],
                    ),
            );
          }),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: widget.scanResult.allDelivered ? null : _submit,
              child: const Text('Confirm Handover'),
            ),
          ),
        ],
      ),
    );
  }
}
