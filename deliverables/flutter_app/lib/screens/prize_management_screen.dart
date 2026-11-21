import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/fest_models.dart';
import '../providers/fest_provider.dart';

class PrizeManagementScreen extends StatelessWidget {
  const PrizeManagementScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<FestProvider>();

    return Scaffold(
      appBar: AppBar(title: const Text('Prize & Award Handover')),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: provider.prizes.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (context, index) {
          final prize = provider.prizes[index];
          return Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.grey.shade300),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${prize.segmentName} · ${prize.position}',
                        style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        prize.winnerTeamOrName,
                        style: const TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'BDT ${prize.prizeMoney.toStringAsFixed(0)}${prize.crestIncluded ? " + Crest" : ""}',
                        style: const TextStyle(fontWeight: FontWeight.w500),
                      ),
                    ],
                  ),
                ),
                if (prize.isHandedOver)
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      const Text(
                        'Handed Over',
                        style: TextStyle(
                          color: Colors.green,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        '${prize.paymentMethod}${prize.transactionOrReceiptNo != null ? " · ${prize.transactionOrReceiptNo}" : ""}',
                        style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
                      ),
                    ],
                  )
                else
                  FilledButton(
                    onPressed: () => _openHandoverModal(context, prize),
                    child: const Text('Record Handover'),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _openHandoverModal(BuildContext context, PrizeModel prize) {
    String selectedMethod = 'CASH';
    final receiptCtrl = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: Text('Handover: ${prize.winnerTeamOrName}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                value: selectedMethod,
                decoration: const InputDecoration(labelText: 'Payment Method'),
                items: const [
                  DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                  DropdownMenuItem(value: 'BKASH', child: Text('bKash')),
                  DropdownMenuItem(
                    value: 'BANK_TRANSFER',
                    child: Text('Bank Transfer'),
                  ),
                  DropdownMenuItem(value: 'CHEQUE', child: Text('Cheque')),
                ],
                onChanged: (v) => setState(() => selectedMethod = v ?? 'CASH'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: receiptCtrl,
                decoration: const InputDecoration(
                  labelText: 'Receipt / Transaction No.',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () async {
                final ok = await context.read<FestProvider>().recordPrizeHandover(
                      prizeId: prize.id,
                      paymentMethod: selectedMethod,
                      receiptNo: receiptCtrl.text.trim(),
                    );
                if (ctx.mounted && ok) Navigator.pop(ctx);
              },
              child: const Text('Confirm'),
            ),
          ],
        ),
      ),
    );
  }
}
