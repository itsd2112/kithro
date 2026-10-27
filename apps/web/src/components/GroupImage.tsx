import type { Interest } from '@aaspaas/contracts';
import {
  BookOpen,
  Dumbbell,
  Trophy,
  MessagesSquare,
  Sprout,
  Sparkles,
  PartyPopper,
} from 'lucide-react';
import studyPhoto from '../assets/communities/study.webp';
import cricketPhoto from '../assets/communities/cricket.webp';
import fitnessPhoto from '../assets/communities/fitness.webp';
const interestIcons = {
  Study: BookOpen,
  Fitness: Dumbbell,
  Sports: Trophy,
  Learning: MessagesSquare,
  Hobbies: Sprout,
  'Beauty & grooming': Sparkles,
  'Weddings & celebrations': PartyPopper,
};
const groupPhotos: Record<string, string> = {
  study: studyPhoto,
  cricket: cricketPhoto,
  fitness: fitnessPhoto,
};

export function GroupImage({ group }: { group: { id: string; interest: Interest } }) {
  const Icon = interestIcons[group.interest];
  return (
    <div className={`group-image image-${group.id}`}>
      {groupPhotos[group.id] ? (
        <img src={groupPhotos[group.id]} alt="" loading="lazy" />
      ) : (
        <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  );
}
