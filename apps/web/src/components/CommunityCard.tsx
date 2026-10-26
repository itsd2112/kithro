import { useTranslation } from '../i18n';
import { MapPin, Users, ChevronRight } from 'lucide-react';
import type { Interest } from '@aaspaas/contracts';
import { GroupImage } from './GroupImage';
type CardGroup = {
  id: string;
  name: string;
  description: string;
  interest: Interest;
  locality: string;
  members: number;
  membership?: 'owner' | 'member' | null;
};
export function CommunityCard({
  group,
  sample = false,
  onOpen,
}: {
  group: CardGroup;
  sample?: boolean;
  onOpen: (button: HTMLButtonElement) => void;
}) {
  const { t } = useTranslation();

  return (
    <article className="group-card">
      <GroupImage group={group} />
      <div className="group-content">
        <span className="group-interest">
          {group.interest === 'Study' ? t('Study & exams') : t(group.interest)}
        </span>
        <h3>{group.name}</h3>
        <p>{group.description}</p>
        <div className="group-meta">
          <span>
            <Users size={13} aria-hidden="true" />
            {group.members} {group.members === 1 ? t('member') : t('members')}
          </span>
          <span>
            <MapPin size={13} aria-hidden="true" />
            {group.locality}
          </span>
        </div>
        <div className="group-bottom">
          <span className="sample-label">
            {sample
              ? t('Sample community')
              : group.membership === 'owner'
                ? t('Created by you')
                : group.membership === 'member'
                  ? t('Joined')
                  : ''}
          </span>
          <button
            className="secondary-button"
            id={`view-${group.id}`}
            aria-label={t('View group: {name}', { name: group.name })}
            onClick={(event) => onOpen(event.currentTarget)}
          >
            {t('View group')}
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
