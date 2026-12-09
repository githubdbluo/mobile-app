import { useEffect, useMemo, useState } from 'react'
import Search from '../Views/Search'
import SongList from '../Views/SongList'
import Mylist from '../Views/Mylist'
import LocalMusic from '../Views/LocalMusic'
import Leaderboard from '../Views/Leaderboard'
import Download from '../Views/Download'
import Setting from '../Views/Setting'
import PlayHistory from '../Views/PlayHistory'
import CustomSource from '../Views/Setting/settings/CustomSource'
import commonState, { type InitState as CommonState } from '@/store/common/state'


const Main = () => {
  const [id, setId] = useState(commonState.navActiveId)

  useEffect(() => {
    const handleUpdate = (id: CommonState['navActiveId']) => {
      requestAnimationFrame(() => {
        setId(id)
      })
    }
    global.state_event.on('navActiveIdUpdated', handleUpdate)
    return () => {
      global.state_event.off('navActiveIdUpdated', handleUpdate)
    }
  }, [])

  const component = useMemo(() => {
    switch (id) {
      case 'nav_songlist': return <SongList />
      case 'nav_top': return <Leaderboard />
      case 'nav_love': return <Mylist />
      case 'nav_local_music': return <LocalMusic />
      case 'nav_download': return <Download />
      case 'nav_setting': return <Setting />
      case 'nav_play_history': return <PlayHistory />
      case 'nav_source': return <CustomSource />
      case 'nav_search':
      default: return <Search />
    }
  }, [id])

  return component
}


export default Main

