import { validateMessagesRequest, MAX_FIELD_LENGTH } from '../../src/validators/messagesValidator';

describe('validateMessagesRequest', () => {
  it('accepts a valid body and returns trimmed data', () => {
    const result = validateMessagesRequest({ occasion: '  birthday  ', relationship: ' mother ' });

    expect(result.valid).toBe(true);
    expect(result.valid && result.data).toEqual({ occasion: 'birthday', relationship: 'mother' });
  });

  it('ignores unknown extra fields when valid', () => {
    const result = validateMessagesRequest({
      occasion: 'birthday',
      relationship: 'mother',
      somethingElse: 'ignored',
    });

    expect(result.valid).toBe(true);
    expect(result.valid && result.data).toEqual({ occasion: 'birthday', relationship: 'mother' });
  });

  it('rejects a missing body', () => {
    const result = validateMessagesRequest(undefined);

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('occasion'),
        expect.stringContaining('relationship'),
      ]),
    );
  });

  it('rejects when occasion is missing', () => {
    const result = validateMessagesRequest({ relationship: 'mother' });

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('occasion')]),
    );
  });

  it('rejects when relationship is missing', () => {
    const result = validateMessagesRequest({ occasion: 'birthday' });

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('relationship')]),
    );
  });

  it('rejects non-string occasion', () => {
    const result = validateMessagesRequest({ occasion: 123, relationship: 'mother' });

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('occasion')]),
    );
  });

  it('rejects whitespace-only relationship', () => {
    const result = validateMessagesRequest({ occasion: 'birthday', relationship: '   ' });

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('relationship')]),
    );
  });

  it('accepts a realistic free-form occasion/relationship description', () => {
    const result = validateMessagesRequest({
      occasion: '50 anos de casamento dos meus pais, eles adoram viajar juntos',
      relationship: 'meus pais, que sempre me apoiaram em tudo',
    });

    expect(result.valid).toBe(true);
  });

  it(`rejects fields longer than ${MAX_FIELD_LENGTH} characters`, () => {
    const result = validateMessagesRequest({
      occasion: 'a'.repeat(MAX_FIELD_LENGTH + 1),
      relationship: 'mother',
    });

    expect(result.valid).toBe(false);
    expect(!result.valid && result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('occasion')]),
    );
  });

  it(`accepts fields exactly at the ${MAX_FIELD_LENGTH} character boundary`, () => {
    const result = validateMessagesRequest({
      occasion: 'a'.repeat(MAX_FIELD_LENGTH),
      relationship: 'mother',
    });

    expect(result.valid).toBe(true);
  });
});
