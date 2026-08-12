/// Payload de request para gerar mensagens de presente.
///
/// Espelha o exemplo em `docs/contracts/api-contracts.md`: `{occasion, relationship}`.
class MessageGenerationRequest {
  const MessageGenerationRequest({
    required this.occasion,
    required this.relationship,
  });

  final String occasion;
  final String relationship;

  Map<String, dynamic> toJson() => {
        'occasion': occasion,
        'relationship': relationship,
      };
}
