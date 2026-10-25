import { BadRequestException } from '@nestjs/common';
import { ageInYears, type ConnectionPreference, type ProfileInput } from '@aaspaas/contracts';

export function normalizeProfilePreference(
  input: ProfileInput,
  current: { birthDate: string | null; connectionPreference: ConnectionPreference | null },
): ProfileInput {
  const birthDate = input.birthDate === undefined ? current.birthDate : input.birthDate;
  const age = ageInYears(birthDate);
  if (age === null || age < 18) {
    if (input.connectionPreference != null) {
      throw new BadRequestException(
        'Connection preferences are available only to adults (18+) with a date of birth on their profile.',
      );
    }
    return { ...input, connectionPreference: null };
  }
  return {
    ...input,
    connectionPreference:
      input.connectionPreference === undefined
        ? current.connectionPreference
        : input.connectionPreference,
  };
}
