import { BadRequestException } from '@nestjs/common';
import {
  ageInYears,
  specificInterestsForCategories,
  type ConnectionPreference,
  type ProfileInput,
} from '@aaspaas/contracts';

export function normalizeProfilePreference(
  input: ProfileInput,
  current: {
    birthDate: string | null;
    specificInterests?: string[];
    connectionPreference: ConnectionPreference | null;
    discoverable?: boolean;
    connectionPurpose?: string;
  },
): ProfileInput {
  const specificInterests = specificInterestsForCategories(
    input.specificInterests ?? current.specificInterests ?? [],
    input.interests,
  );
  if (input.specificInterests && specificInterests.length !== input.specificInterests.length)
    throw new BadRequestException('Choose specific interests from your selected categories.');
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
    return {
      ...input,
      specificInterests,
      connectionPreference: null,
      discoverable: false,
      connectionPurpose,
    };
  }
  return {
    ...input,
    specificInterests,
    discoverable,
    connectionPurpose,
    connectionPreference:
      input.connectionPreference === undefined
        ? current.connectionPreference
        : input.connectionPreference,
  };
}
