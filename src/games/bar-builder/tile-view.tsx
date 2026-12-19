'use client';

import { GlyphView } from '@/lesson/questions/notation/glyph-view';
import type { Terminology } from '@/engine/types';
import type { Tile } from './challenge';

/** The picture on a tile: the note or rest drawn from the music font, with a "3" over a triplet. Hidden from assistive tech (the button has the name). */
export function TileGlyph({ tile, terminology }: { tile: Pick<Tile, 'kind' | 'duration'>; terminology: Terminology }) {
  return (
    <span className="bb-tile-glyph" aria-hidden="true">
      <GlyphView glyph={{ kind: tile.kind, duration: { value: tile.duration.value, dots: tile.duration.dots } }} terminology={terminology} height={40} />
      {tile.duration.tuplet ? <span className="bb-tuplet">{tile.duration.tuplet.actual}</span> : null}
    </span>
  );
}
