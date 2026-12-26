import { memo, useEffect, useMemo, useState } from 'react';
import { getPhotosForAlbum, GROUP_PHOTOS, PHOTO_ASSETS } from '../game/songData';
import type { GameMode, PhotoAsset, SongTrack, UserSettings } from '../game/types';

interface StageBackgroundProps {
  song: SongTrack;
  mode: GameMode;
  sectionId: string;
  sectionMode: 'group' | 'cards';
  cardStep: number;
  fever: boolean;
  settings: UserSettings;
  stageMotionRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * 120fps-friendly album-matched stage backdrop.
 * Renders only the active song's album backdrop layer pool (2–4 GPU textures) so transitions
 * stay silky smooth while strictly matching each song's real Hearts2Hearts album/era!
 */
export const StageBackground = memo(function StageBackground({
  song,
  mode,
  sectionId,
  sectionMode,
  cardStep,
  fever,
  settings,
  stageMotionRef,
}: StageBackgroundProps) {
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [titleSlideIdx, setTitleSlideIdx] = useState(0);

  const albumPool = useMemo(() => getPhotosForAlbum(song.album), [song.album]);

  // Reset title slide when switching to a song from a different album so cover shows first
  useEffect(() => {
    setTitleSlideIdx(0);
  }, [song.album]);

  // Rotate landscape group photos from the active album smoothly on menu screens
  useEffect(() => {
    if (mode !== 'TITLE_MENU' || !settings.slideshowEnabled) return;
    if (albumPool.groups.length <= 1) return;
    const id = window.setInterval(() => {
      setTitleSlideIdx((i) => (i + 1) % albumPool.groups.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [albumPool.groups.length, mode, settings.slideshowEnabled]);

  // Preload only the active album's backdrop/cards to avoid decoding 41 full-res photos mid-game
  useEffect(() => {
    for (const p of albumPool.all) {
      const img = new Image();
      img.decoding = 'async';
      img.src = p.src;
    }
  }, [albumPool.all]);

  const markFailed = (id: string) => {
    setFailedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const { activeGroup, cardA, cardB, showSideCards, renderBackdropList, isPortraitOnlyManual } =
    useMemo(() => {
      const manual = PHOTO_ASSETS.find((p) => p.id === settings.selectedPhotoId) ?? GROUP_PHOTOS[0];
      const inPlay = mode === 'PLAYING' || mode === 'PAUSED' || mode === 'COUNTDOWN';
      const groups = albumPool.groups;
      const cards = albumPool.cards;

      if (!settings.slideshowEnabled) {
        const portraitManual = manual.orientation === 'portrait';
        const cardPool = manual.album === song.album ? cards : getPhotosForAlbum(manual.album).cards;
        const idx = Math.max(
          0,
          cardPool.findIndex((p) => p.id === manual.id)
        );
        return {
          activeGroup: portraitManual ? groups[0] : manual,
          cardA: cardPool[idx % cardPool.length],
          cardB: cardPool[(idx + 1) % cardPool.length],
          showSideCards: inPlay,
          renderBackdropList: portraitManual ? [] : [manual],
          isPortraitOnlyManual: portraitManual,
        };
      }

      if (mode === 'TITLE_MENU' || mode === 'LOADING') {
        const idx = titleSlideIdx % groups.length;
        return {
          activeGroup: groups[idx],
          cardA: cards[0],
          cardB: cards[1 % cards.length],
          showSideCards: false,
          renderBackdropList: groups,
          isPortraitOnlyManual: false,
        };
      }

      if (mode === 'ROUND_SUMMARY') {
        const endGroup = groups[groups.length - 1];
        return {
          activeGroup: endGroup,
          cardA: cards[cards.length - 1],
          cardB: cards[Math.max(0, cards.length - 2)],
          showSideCards: false,
          renderBackdropList: groups,
          isPortraitOnlyManual: false,
        };
      }

      const secMap: Record<string, { group: number; pair: number }> = {
        intro: { group: 0, pair: 0 },
        drop: { group: 1, pair: 0 },
        verse1: { group: 0, pair: 1 },
        pre1: { group: 1, pair: 2 },
        build1: { group: 2, pair: 3 },
        chorus1: { group: 0, pair: 4 },
        verse2: { group: 1, pair: 5 },
        pre2: { group: 2, pair: 6 },
        build2: { group: 2, pair: 7 },
        chorus2: { group: 1, pair: 0 },
        chorus3: { group: 0, pair: 2 },
        bridge: { group: 0, pair: 1 },
        final: { group: 2, pair: 3 },
        outro: { group: 2, pair: 0 },
      };

      const mapped = secMap[sectionId] ?? { group: 0, pair: 0 };
      const groupIdx =
        sectionMode === 'group'
          ? mapped.group % groups.length
          : (mapped.group + cardStep) % groups.length;

      const cardIdxA = (mapped.pair * 2 + cardStep * 2) % cards.length;
      const cardIdxB = (cardIdxA + 1) % cards.length;

      return {
        activeGroup: groups[groupIdx],
        cardA: cards[cardIdxA],
        cardB: cards[cardIdxB],
        showSideCards: inPlay,
        renderBackdropList: groups,
        isPortraitOnlyManual: false,
      };
    }, [
      albumPool.cards,
      albumPool.groups,
      cardStep,
      mode,
      sectionId,
      sectionMode,
      settings.selectedPhotoId,
      settings.slideshowEnabled,
      song.album,
      titleSlideIdx,
    ]);

  const scrimAlpha =
    mode === 'TITLE_MENU' || mode === 'ROUND_SUMMARY'
      ? Math.min(0.68, settings.bgDimOpacity * 0.85)
      : settings.bgDimOpacity;

  return (
    <div
      ref={stageMotionRef}
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[#061024] select-none"
      style={
        {
          '--beat-scale': '1',
          '--beat-glow': '0.28',
          contain: 'strict',
        } as React.CSSProperties
      }
    >
      {/* Dreamy sapphire holographic fallback gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 22% 18%, rgba(56, 189, 248, 0.28), transparent 46%), radial-gradient(circle at 80% 24%, rgba(165, 180, 252, 0.24), transparent 48%), linear-gradient(180deg, #071329 0%, #061024 62%, #040b18 100%)',
        }}
      />

      {/* Beat-reactive full-bleed GPU-accelerated stage wrapper (zero React re-renders) */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: settings.reducedEffects ? 'none' : 'scale(var(--beat-scale, 1)) translateZ(0)',
        }}
      >
        {renderBackdropList.map((photo) => {
          if (failedIds.has(photo.id)) return null;
          const isActive = !isPortraitOnlyManual && activeGroup.id === photo.id;
          return (
            <img
              key={photo.id}
              src={photo.src}
              alt={photo.subtitle}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => markFailed(photo.id)}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
                photo.cropBorder ? 'object-center scale-[1.12]' : 'object-[center_20%]'
              }`}
              style={{
                opacity: isActive ? 0.94 : 0,
              }}
            />
          );
        })}

        {isPortraitOnlyManual && cardA && !failedIds.has(cardA.id) && (
          <>
            <img
              src={cardA.src}
              alt={cardA.title}
              referrerPolicy="no-referrer"
              onError={() => markFailed(cardA.id)}
              className="absolute inset-0 h-full w-full object-cover object-[center_22%] opacity-65"
            />
            {(mode === 'TITLE_MENU' || mode === 'ROUND_SUMMARY') && (
              <div className="absolute inset-0 flex items-center justify-center p-8">
                <div className="h-[76vh] max-h-[660px] aspect-[3/4] overflow-hidden rounded-2xl border border-sky-200/40 shadow-[0_0_50px_rgba(56,189,248,0.35)]">
                  <img
                    src={cardA.src}
                    alt={cardA.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Measured scrim for crisp 3D trapezoid highway contrast */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, rgba(5, 13, 30, ${Math.min(0.82, scrimAlpha + 0.08)}) 0%, rgba(7, 19, 44, ${scrimAlpha * 0.78}) 42%, rgba(4, 10, 22, ${Math.min(0.92, scrimAlpha + 0.24)}) 100%)`,
        }}
      />

      {/* Beat-reactive spotlight layer driven purely by CSS custom property */}
      <div
        className="absolute inset-0 will-change-[opacity]"
        style={{
          opacity: 'var(--beat-glow, 0.28)',
          background: fever
            ? 'radial-gradient(ellipse 62% 45% at 50% 95%, rgba(56, 189, 248, 0.45), transparent 70%), radial-gradient(ellipse 40% 50% at 15% 15%, rgba(244, 114, 182, 0.28), transparent 65%), radial-gradient(ellipse 40% 50% at 85% 15%, rgba(165, 180, 252, 0.36), transparent 65%)'
            : 'radial-gradient(ellipse 58% 42% at 50% 95%, rgba(56, 189, 248, 0.32), transparent 70%), radial-gradient(ellipse 36% 45% at 18% 12%, rgba(125, 211, 252, 0.22), transparent 65%), radial-gradient(ellipse 36% 45% at 82% 12%, rgba(165, 180, 252, 0.22), transparent 65%)',
        }}
      />

      {/* Right-Side Stacked Album-Matched Concept Card Badges (wide screens only) */}
      {showSideCards && cardA && cardB && (
        <div className="hidden xl:flex absolute right-5 2xl:right-8 top-1/2 -translate-y-1/2 flex-col items-end gap-3 transition-opacity duration-500">
          <FloatingMemberCard
            photo={cardA}
            featured
            failed={failedIds.has(cardA.id)}
            onError={() => markFailed(cardA.id)}
          />
          {cardB.id !== cardA.id && (
            <FloatingMemberCard
              photo={cardB}
              failed={failedIds.has(cardB.id)}
              onError={() => markFailed(cardB.id)}
            />
          )}
        </div>
      )}
    </div>
  );
});

function FloatingMemberCard({
  photo,
  featured = false,
  failed,
  onError,
}: {
  photo: PhotoAsset;
  featured?: boolean;
  failed: boolean;
  onError: () => void;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-sky-200/45 bg-[#091834] shadow-[0_14px_34px_rgba(3,8,22,0.7),0_0_18px_rgba(56,189,248,0.28)] transition-opacity duration-700 ${
        featured
          ? 'w-[104px] 2xl:w-[122px] aspect-[3/4]'
          : 'w-[88px] 2xl:w-[104px] aspect-[3/4] opacity-90'
      }`}
    >
      {!failed && (
        <img
          key={photo.id}
          src={photo.src}
          alt={photo.title}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={onError}
          className={`h-full w-full object-cover ${
            photo.cropBorder ? 'object-center scale-[1.14]' : 'object-top'
          }`}
        />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#040d1e]/95 via-[#040d1e]/45 to-transparent px-2 pt-6 pb-1.5">
        <p className="text-[9px] font-bold tracking-wide text-sky-200 truncate">
          {photo.subtitle}
        </p>
        <p className="text-[10px] font-semibold text-white truncate">{photo.title}</p>
      </div>
    </div>
  );
}
