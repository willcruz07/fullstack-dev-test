import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_radius.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_text_styles.dart';
import '../../../data/repositories/history_repository.dart';
import '../../../shared/widgets/empty_state_view.dart';
import '../../auth/controller/auth_controller.dart';
import '../../gift_card/screens/gift_card_screen.dart';

/// Exibe as opções de mensagem geradas pelo backend; ao tocar em uma, navega para o cartão final.
///
/// Quando há um usuário autenticado ([AuthController.isAuthenticated]), a seleção também grava
/// uma entrada em `users/{uid}/history` (ver `docs/contracts/firestore-schema.md`) — gravação
/// "fire-and-forget": não bloqueia a navegação, e uma falha nela não deve impedir o usuário de
/// ver o cartão gerado.
class MessageOptionsScreen extends StatelessWidget {
  const MessageOptionsScreen({
    super.key,
    required this.messages,
    required this.occasion,
    required this.relationship,
    required this.authController,
    required this.historyRepository,
  });

  final List<String> messages;
  final String occasion;
  final String relationship;
  final AuthController authController;
  final HistoryRepository historyRepository;

  Future<void> _saveHistoryEntry(String uid, String message) async {
    try {
      await historyRepository.addEntry(
        uid: uid,
        occasion: occasion,
        relationship: relationship,
        messageOptions: messages,
        selectedMessage: message,
      );
    } catch (_) {
      // Falha ao gravar o histórico não deve impedir o usuário de ver o cartão gerado — a tela já
      // navegou para GiftCardScreen quando este erro é conhecido.
    }
  }

  void _selectMessage(BuildContext context, String message) {
    final user = authController.currentUser;
    if (user != null) {
      unawaited(_saveHistoryEntry(user.uid, message));
    }

    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => GiftCardScreen(message: message)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Escolha uma mensagem')),
      body: SafeArea(
        child: messages.isEmpty
            ? EmptyStateView(
                title: 'Nenhuma opção foi gerada',
                description:
                    'Não recebemos nenhuma mensagem desta vez. Volte e tente gerar novamente.',
                actionLabel: 'Voltar',
                onAction: () => Navigator.of(context).pop(),
              )
            : ListView.separated(
                padding: const EdgeInsets.all(AppSpacing.screenHorizontalPadding),
                itemCount: messages.length,
                separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.s4),
                itemBuilder: (context, index) {
                  final message = messages[index];
                  return _MessageOptionCard(
                    message: message,
                    onTap: () => _selectMessage(context, message),
                  );
                },
              ),
      ),
    );
  }
}

class _MessageOptionCard extends StatelessWidget {
  const _MessageOptionCard({required this.message, required this.onTap});

  final String message;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.backgroundSecondary,
      borderRadius: BorderRadius.circular(AppRadius.large),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.large),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(AppSpacing.s5),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppRadius.large),
            border: Border.all(color: AppColors.borderSoft),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(message, style: AppTextStyles.body),
              ),
              const SizedBox(width: AppSpacing.s3),
              const Icon(Icons.chevron_right, color: AppColors.textMuted),
            ],
          ),
        ),
      ),
    );
  }
}
