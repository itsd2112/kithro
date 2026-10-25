import { BadRequestException } from '@nestjs/common';
import { ageInYears, type ConnectionPreference, type ProfileInput } from '@aaspaas/contracts';

export function normalizeProfilePreference(
  input: ProfileInput,
  current: {
    birthDate: string | null;
    connectionPreference: ConnectionPreference | null;
    discoverable?: boolean;
    connectionPurpose?: string;
  },
): ProfileInput {
  const birthDate = input.birthDate === undefined ? current.birthDate : input.birthDate;
  const age = ageInYears(birthDate);
  const discoverable = input.discoverable ?? current.discoverable ?? false;
  const connectionPurpose = input.connectionPurpose ?? current.connectionPurpose ?? '';
  if (input.discoverable && (age === null || age < 18))
    throw new BadRequestException('People discovery is available only to adults (18+).');
  if (discoverable && age !== null && age >= 18 && connectionPurpose.length < 10)
    throw new BadRequestException(
      'Add a short purpose (10–160 characters) before enabling people discovery.',
    );
  if (age === null || age < 18) {
    if (input.connectionPreference != null) {
      throw new BadRequestException(
        'Connection preferences are available only to adults (18+) with a date of birth on their profile.',
      );
    }
    return { ...input, connectionPreference: null, discoverable: false, connectionPurpose };
  }
  return {
    ...input,
    discoverable,
    connectionPurpose,
    connectionPreference:
      input.connectionPreference === undefined
        ? current.connectionPreference
        : input.connectionPreference,
  };
}
