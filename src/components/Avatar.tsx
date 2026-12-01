import React from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  accentColor?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  accentColor = '#15803D',
}) => {
  const [failed, setFailed] = React.useState(false);
  const initials = (name || 'C')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_MAP[size]} rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-700`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: accentColor }}
      className={`${SIZE_MAP[size]} rounded-full inline-flex items-center justify-center font-semibold text-white shrink-0 select-none`}
    >
      {initials}
    </span>
  );
};
