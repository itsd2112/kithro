import type { Interest } from '@aaspaas/contracts';

export type ExampleGroup = {
  id: string;
  name: string;
  interest: Interest;
  areas: string[];
  description: string;
  note: string;
  members: number;
};

// UI fixtures only. Never treat these as real members or seed them into production.
export const exampleGroups: ExampleGroup[] = [
  {
    id: 'study',
    name: 'Dhampur SSC Study Circle',
    interest: 'Study',
    areas: ['Dhampur'],
    description: 'Daily questions, mock tests and people preparing alongside you.',
    note: 'Small steps. Bigger goals.',
    members: 48,
  },
  {
    id: 'fitness',
    name: 'Evening Workout Partners',
    interest: 'Fitness',
    areas: ['Dhampur'],
    description: 'Find a workout partner who shares your usual time and routine.',
    note: 'Same time. New company.',
    members: 26,
  },
  {
    id: 'cricket',
    name: 'Sunday Cricket Club',
    interest: 'Sports',
    areas: ['Dhampur'],
    description: 'Arrange a match and find the missing players for your team.',
    note: 'Your team is here.',
    members: 35,
  },
  {
    id: 'english',
    name: 'Let’s Practise English',
    interest: 'Learning',
    areas: ['Dhampur', 'Sherkot'],
    description: 'Short, friendly conversations. A little more confidence each day.',
    note: 'Learn a little. Together.',
    members: 19,
  },
  {
    id: 'garden',
    name: 'Grow Together',
    interest: 'Hobbies',
    areas: ['Dhampur'],
    description: 'Ask about plants, exchange tips and share what you’re growing.',
    note: 'A little everyday.',
    members: 23,
  },
];
