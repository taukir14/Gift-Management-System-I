import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../providers/fest_provider.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<FestProvider>().loadAdminOverview();
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<FestProvider>();
    final stats = provider.dashboardStats;

    return Scaffold(
      appBar: AppBar(
        title: const Text('BAUST CSE Fest — Admin Console'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: provider.loadAdminOverview,
          ),
        ],
      ),
      body: provider.isLoading && stats == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: provider.loadAdminOverview,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (provider.errorMessage != null)
                    Container(
                      padding: const EdgeInsets.all(12),
                      margin: const EdgeInsets.only(bottom: 12),
                      decoration: BoxDecoration(
                        color: Colors.red.shade50,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.red.shade200),
                      ),
                      child: Text(
                        provider.errorMessage!,
                        style: TextStyle(color: Colors.red.shade800),
                      ),
                    ),
                  if (stats != null) ...[
                    Row(
                      children: [
                        Expanded(
                          child: _MetricCard(
                            label: 'Distributed',
                            value: '${stats.totalDistributed}',
                            sublabel: 'of ${stats.totalStock} total',
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: _MetricCard(
                            label: 'Prizes Awarded',
                            value: '${stats.handedOverPrizes}/${stats.totalPrizes}',
                            sublabel: '${stats.lowStockCount} low-stock alerts',
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    if (stats.lowStockItems.isNotEmpty) ...[
                      Text(
                        'Low Stock Warnings (< 10 Remaining)',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              color: Colors.amber.shade900,
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                      const SizedBox(height: 8),
                      ...stats.lowStockItems.map(
                        (item) => Card(
                          color: Colors.amber.shade50,
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            side: BorderSide(color: Colors.amber.shade300),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: ListTile(
                            leading: Icon(Icons.warning_amber_rounded,
                                color: Colors.amber.shade800),
                            title: Text(
                              '${item.itemName}${item.variant != null ? " (${item.variant})" : ""}',
                            ),
                            trailing: Text(
                              '${item.remainingQuantity} left',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: Colors.red.shade700,
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                    ],
                    Text(
                      'Inventory Progress',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                    ),
                    const SizedBox(height: 8),
                    ...provider.giftItems.map((item) {
                      final ratio = item.totalQuantity > 0
                          ? item.distributedQuantity / item.totalQuantity
                          : 0.0;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  '${item.itemName}${item.variant != null ? " · ${item.variant}" : ""}',
                                  style: const TextStyle(fontWeight: FontWeight.w500),
                                ),
                                Text(
                                  '${item.distributedQuantity}/${item.totalQuantity} (${item.remainingQuantity} left)',
                                  style: TextStyle(
                                    color: item.lowStockAlert
                                        ? Colors.red.shade700
                                        : Colors.grey.shade700,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            LinearProgressIndicator(
                              value: ratio.clamp(0.0, 1.0),
                              minHeight: 8,
                              borderRadius: BorderRadius.circular(4),
                              color: item.lowStockAlert
                                  ? Colors.amber.shade700
                                  : Colors.teal.shade700,
                              backgroundColor: Colors.grey.shade200,
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ],
              ),
            ),
    );
  }
}

class _MetricCard extends StatelessWidget {
  final String label;
  final String value;
  final String sublabel;

  const _MetricCard({
    required this.label,
    required this.value,
    required this.sublabel,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.grey.shade300),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
          const SizedBox(height: 4),
          Text(value,
              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
          const SizedBox(height: 2),
          Text(sublabel,
              style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
        ],
      ),
    );
  }
}
