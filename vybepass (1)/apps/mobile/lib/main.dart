import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: VybePassApp()));
}

final _router = GoRouter(
  initialLocation: '/discover',
  routes: [
    GoRoute(
      path: '/discover',
      builder: (context, state) => const VybePassShell(initialIndex: 0),
    ),
    GoRoute(
      path: '/passes',
      builder: (context, state) => const VybePassShell(initialIndex: 1),
    ),
    GoRoute(
      path: '/scanner',
      builder: (context, state) => const VybePassShell(initialIndex: 2),
    ),
    GoRoute(
      path: '/profile',
      builder: (context, state) => const VybePassShell(initialIndex: 3),
    ),
  ],
);

class VybePassApp extends StatelessWidget {
  const VybePassApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'VYBEPASS',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0B0715),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF7C3AED),
          secondary: Color(0xFFA78BFA),
          surface: Color(0xFF191329),
        ),
        useMaterial3: true,
      ),
      routerConfig: _router,
    );
  }
}

class VybePassShell extends StatefulWidget {
  const VybePassShell({super.key, required this.initialIndex});
  final int initialIndex;

  @override
  State<VybePassShell> createState() => _VybePassShellState();
}

class _VybePassShellState extends State<VybePassShell> {
  late int _currentIndex = widget.initialIndex;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: const Color(0xFF0B0715),
        title: const Text('VYBEPASS', style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.2)),
      ),
      body: Center(
        child: Text(
          ['Discover Events', 'Digital VYBEPASS Wallet', 'Authorized QR Gate Scanner', 'Student & Attendee Profile'][_currentIndex],
          style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w600),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        backgroundColor: const Color(0xFF170B2E),
        selectedIndex: _currentIndex,
        onDestinationSelected: (index) => setState(() => _currentIndex = index),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.explore_outlined), label: 'Discover'),
          NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), label: 'Passes'),
          NavigationDestination(icon: Icon(Icons.qr_code_scanner), label: 'Scanner'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
        ],
      ),
    );
  }
}
