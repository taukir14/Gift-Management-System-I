import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'providers/fest_provider.dart';
import 'screens/admin_dashboard_screen.dart';
import 'screens/prize_management_screen.dart';
import 'screens/volunteer_scanner_screen.dart';
import 'services/api_service.dart';

void main() {
  const apiBaseUrl = String.fromEnvironment(
    'FEST_API_URL',
    defaultValue: 'https://fest-api.baust.edu.bd',
  );
  final apiService = FestApiService(baseUrl: apiBaseUrl);

  runApp(
    ChangeNotifierProvider(
      create: (_) => FestProvider(apiService),
      child: const BaustFestApp(),
    ),
  );
}

class BaustFestApp extends StatefulWidget {
  const BaustFestApp({super.key});

  @override
  State<BaustFestApp> createState() => _BaustFestAppState();
}

class _BaustFestAppState extends State<BaustFestApp> {
  int _tabIndex = 0;

  static const _screens = [
    AdminDashboardScreen(),
    VolunteerScannerScreen(),
    PrizeManagementScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'BAUST CSE Fest Gifts',
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF0F766E),
        useMaterial3: true,
      ),
      home: Scaffold(
        body: _screens[_tabIndex],
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tabIndex,
          onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.analytics_outlined),
              label: 'Dashboard',
            ),
            NavigationDestination(
              icon: Icon(Icons.qr_code_scanner),
              label: 'Scan QR',
            ),
            NavigationDestination(
              icon: Icon(Icons.emoji_events_outlined),
              label: 'Prizes',
            ),
          ],
        ),
      ),
    );
  }
}
