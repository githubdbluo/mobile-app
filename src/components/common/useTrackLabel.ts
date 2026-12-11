import { useEffect, useState } from 'react'
import { getLocalTrackLabel } from '@/utils/localTrackLabel'
import { resolveLocalTrackLabel } from '@/core/music/localTrackLabels'

export const useTrackLabel = (track: LX.Music.MusicInfo) => {
  const [resolved, setResolved] = useState<{ track: LX.Music.MusicInfo, name: string, singer: string }>()
  useEffect(() => {
    if (track.source !== 'local') return
    let active = true
    void resolveLocalTrackLabel(track).then(label => {
      if (active && (label.name !== track.name || label.singer !== track.singer)) setResolved({ track, ...label })
    })
    return () => { active = false }
  }, [track])
  if (resolved?.track === track) return resolved
  return track.source === 'local' ? getLocalTrackLabel(track.name, track.singer) : track
}
