import { useRef } from 'react'

import Btn from './Btn'
import PlayListModal, { type PlayListModalType } from '@/screens/PlayDetail/components/PlayListModal'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useI18n } from '@/lang'

export default () => {
  const modalRef = useRef<PlayListModalType>(null)
  const t = useI18n()
  const openComments = () => {
    const componentId = commonState.componentIds.playDetail
    if (componentId) navigations.pushCommentScreen(componentId)
  }

  return (
    <>
      <Btn icon="menu" onPress={() => { modalRef.current?.setVisible(true) }} />
      <Btn icon="comment" accessibilityLabel={t('comment_button')} onPress={openComments} />
      <PlayListModal ref={modalRef} />
    </>
  )
}
