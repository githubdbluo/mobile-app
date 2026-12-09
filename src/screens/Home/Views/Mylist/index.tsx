import { useEffect, useState } from 'react'
import type commonState from '@/store/common/state'
import MusicList from './MusicList'
import MyList from './MyList'
import { PlaylistCountsProvider } from './PlaylistCounts'

export default () => {
  const [showPlaylists, setShowPlaylists] = useState(!global.lx.jumpMyListPosition)

  useEffect(() => {
    const showTracks = () => {
      if (showPlaylists) global.lx.jumpMyListPosition = true
      setShowPlaylists(false)
    }
    const onNavigation = (id: typeof commonState.navActiveId) => {
      if (id == 'nav_love') setShowPlaylists(!global.lx.jumpMyListPosition)
    }
    global.app_event.on('changeLoveListVisible', setShowPlaylists)
    global.app_event.on('jumpListPosition', showTracks)
    global.state_event.on('navActiveIdUpdated', onNavigation)
    return () => {
      global.app_event.off('changeLoveListVisible', setShowPlaylists)
      global.app_event.off('jumpListPosition', showTracks)
      global.state_event.off('navActiveIdUpdated', onNavigation)
    }
  }, [showPlaylists])

  return <PlaylistCountsProvider>{showPlaylists ? <MyList /> : <MusicList />}</PlaylistCountsProvider>
}
